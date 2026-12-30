import {
    Injectable,
    Logger,
    OnModuleInit,
    OnModuleDestroy,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class VideoDeletionService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(VideoDeletionService.name);
    private timer?: ReturnType<typeof setInterval>;
    private running = false;

    constructor(
        private readonly prisma: PrismaService,
        private readonly storage: StorageService,
    ) {}

    onModuleInit(): void {
        this.timer = setInterval(() => {
            void this.flush();
        }, 60_000);

        this.timer.unref();
    }

    onModuleDestroy(): void {
        if (this.timer) {
            clearInterval(this.timer);
        }
    }

    async flush(): Promise<void> {
        if (this.running) return;

        this.running = true;

        try {
            const pending = await this.prisma.pendingVideoDeletion.findMany({
                orderBy: [
                    {
                        lastAttemptAt: {
                            sort: 'asc',
                            nulls: 'first',
                        },
                    },
                    { createdAt: 'asc' },
                ],
                take: 25,
            });

            for (const asset of pending) {
                try {
                    const references = await this.prisma.reel.count({
                        where: { videoKey: asset.videoKey },
                    });

                    if (references === 0) {
                        await this.storage.deleteVideo(asset.videoKey);
                    }

                    await this.prisma.pendingVideoDeletion.deleteMany({
                        where: { videoKey: asset.videoKey },
                    });
                } catch {
                    await this.prisma.pendingVideoDeletion.updateMany({
                        where: { videoKey: asset.videoKey },
                        data: { lastAttemptAt: new Date() },
                    });

                    this.logger.warn(
                        'Video cleanup failed. A retry will be attempted.',
                    );
                }
            }
        } catch {
            this.logger.error('Unable to process pending video deletions.');
        } finally {
            this.running = false;
        }
    }
}
