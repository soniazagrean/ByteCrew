import {
    Injectable,
    Logger,
    OnModuleDestroy,
    OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import {
    ScraperEngineService,
    SourceRunResult,
} from './scraper-engine.service';

export const SCRAPER_JOB_NAME = 'announcements-scraper';

@Injectable()
export class ScraperScheduler implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(ScraperScheduler.name);
    private isRunning = false;

    private readonly enabled: boolean;
    private readonly cronExpression: string;
    private readonly maxRetries: number;
    private readonly retryBaseDelayMs: number;

    constructor(
        private readonly scraperEngine: ScraperEngineService,
        private readonly schedulerRegistry: SchedulerRegistry,
        private readonly configService: ConfigService,
    ) {
        this.enabled =
            this.configService.get<string>('SCRAPER_ENABLED', 'true') !== 'false';
        this.cronExpression = this.configService.get<string>(
            'SCRAPER_CRON_EXPRESSION',
            '0 */30 * * * *', // every 30 minutes
        );
        this.maxRetries = Number(
            this.configService.get<number>('SCRAPER_MAX_RETRIES', 3),
        );
        this.retryBaseDelayMs = Number(
            this.configService.get<number>('SCRAPER_RETRY_BASE_DELAY_MS', 2000),
        );
    }

    onModuleInit(): void {
        if (!this.enabled) {
            this.logger.log('Announcement scraper scheduler is disabled via config.');
            return;
        }

        const job = new CronJob(this.cronExpression, () => {
            void this.handleScheduledScrape();
        });

        this.schedulerRegistry.addCronJob(SCRAPER_JOB_NAME, job);
        job.start();

        this.logger.log(
            `Scheduled announcement scraper (${SCRAPER_JOB_NAME}) with cron "${this.cronExpression}"`,
        );
    }

    onModuleDestroy(): void {
        if (this.schedulerRegistry.doesExist('cron', SCRAPER_JOB_NAME)) {
            const job = this.schedulerRegistry.getCronJob(SCRAPER_JOB_NAME);
            job.stop();
            this.schedulerRegistry.deleteCronJob(SCRAPER_JOB_NAME);
        }
    }

    async handleScheduledScrape(): Promise<void> {
        if (this.isRunning) {
            this.logger.warn(
                'Skipping scheduled scrape: previous run is still in progress.',
            );
            return;
        }

        this.isRunning = true;
        const startedAt = Date.now();
        this.logger.log('Starting scheduled announcement scrape...');

        try {
            const results = await this.executeWithRetry();
            const durationMs = Date.now() - startedAt;
            this.logRunSummary(results, durationMs);
        } catch (error) {
            const durationMs = Date.now() - startedAt;
            const err = error instanceof Error ? error : new Error(String(error));
            this.logger.error(
                `Scheduled announcement scrape failed after ${this.maxRetries} attempts (${durationMs}ms): ${err.message}`,
                err.stack,
            );
        } finally {
            this.isRunning = false;
        }
    }

    private async executeWithRetry(): Promise<SourceRunResult[]> {
        let lastError: unknown;

        for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
            try {
                return await this.scraperEngine.scrapeAll();
            } catch (error) {
                lastError = error;
                const message =
                    error instanceof Error ? error.message : String(error);

                if (attempt < this.maxRetries) {
                    const delayMs = this.computeBackoffMs(attempt);
                    this.logger.warn(
                        `Scrape attempt ${attempt}/${this.maxRetries} failed: ${message}. Retrying in ${delayMs}ms...`,
                    );
                    await this.sleep(delayMs);
                }
            }
        }

        throw lastError;
    }

    private logRunSummary(results: SourceRunResult[], durationMs: number): void {
        const failed = results.filter((r) => r.status === 'failed');
        const created = results.reduce((sum, r) => sum + r.created, 0);
        const updated = results.reduce((sum, r) => sum + r.updated, 0);

        for (const failure of failed) {
            this.logger.error(
                `Source "${failure.source}" failed during scheduled scrape: ${failure.error ?? 'Unknown error'}`,
            );
        }

        this.logger.log(
            `Scheduled scrape completed in ${durationMs}ms: ${results.length - failed.length}/${results.length} sources succeeded, ${created} created, ${updated} updated.`,
        );
    }

    private computeBackoffMs(attempt: number): number {
        const exponential = this.retryBaseDelayMs * Math.pow(2, attempt - 1);
        const jitter = Math.floor(Math.random() * exponential * 0.25);
        return exponential + jitter;
    }

    protected sleep(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}