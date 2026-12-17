import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import {
    ScraperEngineService,
    SourceRunResult,
} from './scraper-engine.service';
import { SCRAPER_JOB_NAME, ScraperScheduler } from './scraper.scheduler';

class TestableScraperScheduler extends ScraperScheduler {
    public sleepCalls: number[] = [];

    protected override async sleep(ms: number): Promise<void> {
        this.sleepCalls.push(ms);
    }
}

const makeResult = (
    overrides: Partial<SourceRunResult> = {},
): SourceRunResult => ({
    source: 'ubb-fmi',
    pagesFetched: 1,
    found: 5,
    created: 2,
    updated: 1,
    unchanged: 2,
    skipped: 0,
    status: 'success',
    error: null,
    ...overrides,
});

describe('ScraperScheduler', () => {
    let scraperEngine: jest.Mocked<Pick<ScraperEngineService, 'scrapeAll'>>;
    let schedulerRegistry: jest.Mocked<
        Pick<
            SchedulerRegistry,
            'addCronJob' | 'doesExist' | 'getCronJob' | 'deleteCronJob'
        >
    >;
    let configValues: Record<string, unknown>;
    let configService: ConfigService;

    const createScheduler = () =>
        new TestableScraperScheduler(
            scraperEngine as unknown as ScraperEngineService,
            schedulerRegistry as unknown as SchedulerRegistry,
            configService,
        );

    beforeEach(() => {
        scraperEngine = {
            scrapeAll: jest.fn().mockResolvedValue([makeResult()]),
        };
        schedulerRegistry = {
            addCronJob: jest.fn(),
            doesExist: jest.fn().mockReturnValue(false),
            getCronJob: jest.fn(),
            deleteCronJob: jest.fn(),
        };
        configValues = {
            SCRAPER_ENABLED: 'true',
            SCRAPER_CRON_EXPRESSION: '0 */30 * * * *',
            SCRAPER_MAX_RETRIES: 3,
            SCRAPER_RETRY_BASE_DELAY_MS: 100,
        };
        configService = {
            get: jest.fn((key: string, defaultValue?: unknown) =>
                key in configValues ? configValues[key] : defaultValue,
            ),
        } as unknown as ConfigService;
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('registers and starts the cron job on init when enabled', () => {
        const scheduler = createScheduler();
        scheduler.onModuleInit();

        expect(schedulerRegistry.addCronJob).toHaveBeenCalledWith(
            SCRAPER_JOB_NAME,
            expect.anything(),
        );
    });

    it('does not register the cron job when SCRAPER_ENABLED is false', () => {
        configValues.SCRAPER_ENABLED = 'false';
        const scheduler = createScheduler();
        scheduler.onModuleInit();

        expect(schedulerRegistry.addCronJob).not.toHaveBeenCalled();
    });

    it('stops and deletes the cron job on destroy if registered', () => {
        const mockJob = { stop: jest.fn() };
        schedulerRegistry.doesExist.mockReturnValue(true);
        schedulerRegistry.getCronJob.mockReturnValue(mockJob as never);

        const scheduler = createScheduler();
        scheduler.onModuleDestroy();

        expect(mockJob.stop).toHaveBeenCalledTimes(1);
        expect(schedulerRegistry.deleteCronJob).toHaveBeenCalledWith(
            SCRAPER_JOB_NAME,
        );
    });

    it('succeeds on the first attempt without retrying', async () => {
        const scheduler = createScheduler();
        await scheduler.handleScheduledScrape();

        expect(scraperEngine.scrapeAll).toHaveBeenCalledTimes(1);
        expect(scheduler.sleepCalls).toHaveLength(0);
    });

    it('logs an error for individual failed sources in the run result', async () => {
        const errorSpy = jest
            .spyOn(Logger.prototype, 'error')
            .mockImplementation(() => undefined);

        scraperEngine.scrapeAll.mockResolvedValue([
            makeResult({ source: 'ubb-fmi', status: 'success' }),
            makeResult({
                source: 'ubb-fsega',
                status: 'failed',
                error: 'HTTP 503',
                created: 0,
                updated: 0,
            }),
        ]);

        const scheduler = createScheduler();
        await scheduler.handleScheduledScrape();

        expect(errorSpy).toHaveBeenCalledWith(
            expect.stringContaining('ubb-fsega'),
        );
        expect(errorSpy).toHaveBeenCalledWith(
            expect.stringContaining('HTTP 503'),
        );
    });

    it('retries with backoff and succeeds on a later attempt', async () => {
        scraperEngine.scrapeAll
            .mockRejectedValueOnce(new Error('Database timeout'))
            .mockResolvedValueOnce([makeResult()]);

        const scheduler = createScheduler();
        await scheduler.handleScheduledScrape();

        expect(scraperEngine.scrapeAll).toHaveBeenCalledTimes(2);
        expect(scheduler.sleepCalls).toHaveLength(1);
        expect(scheduler.sleepCalls[0]).toBeGreaterThanOrEqual(100);
    });

    it('logs an error and does not throw when all retries are exhausted', async () => {
        const errorSpy = jest
            .spyOn(Logger.prototype, 'error')
            .mockImplementation(() => undefined);

        scraperEngine.scrapeAll.mockRejectedValue(new Error('DB unreachable'));
        const scheduler = createScheduler();

        await expect(scheduler.handleScheduledScrape()).resolves.toBeUndefined();
        expect(scraperEngine.scrapeAll).toHaveBeenCalledTimes(3);
        expect(scheduler.sleepCalls).toHaveLength(2);
        expect(errorSpy).toHaveBeenCalledWith(
            expect.stringContaining('DB unreachable'),
            expect.any(String),
        );
    });

    it('skips overlapping runs while a scrape is already in progress', async () => {
        let resolveRun!: (value: SourceRunResult[]) => void;
        scraperEngine.scrapeAll.mockImplementation(
            () =>
                new Promise<SourceRunResult[]>((resolve) => {
                    resolveRun = resolve;
                }),
        );

        const scheduler = createScheduler();
        const firstRun = scheduler.handleScheduledScrape();
        await scheduler.handleScheduledScrape();

        expect(scraperEngine.scrapeAll).toHaveBeenCalledTimes(1);
        resolveRun([makeResult()]);
        await firstRun;
    });
});