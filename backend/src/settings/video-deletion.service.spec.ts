import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';
import { VideoDeletionService } from './video-deletion.service';

describe('VideoDeletionService', () => {
    const videoKey = 'test/video';

    function fixture() {
        const prisma = {
            pendingVideoDeletion: {
                findMany: jest.fn().mockResolvedValue([{ videoKey }]),
                deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
                updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            reel: {
                count: jest.fn().mockResolvedValue(0),
            },
        };

        const storage = {
            deleteVideo: jest.fn().mockResolvedValue(undefined),
        };

        const service = new VideoDeletionService(
            prisma as unknown as PrismaService,
            storage as unknown as StorageService,
        );

        return { service, prisma, storage };
    }

    it('removes successfully processed videos from the queue', async () => {
        const { service, prisma, storage } = fixture();

        await service.flush();

        expect(storage.deleteVideo).toHaveBeenCalledWith(videoKey);

        expect(prisma.pendingVideoDeletion.deleteMany).toHaveBeenCalledWith({
            where: { videoKey },
        });
    });

    it('keeps failed deletions queued for retry', async () => {
        const { service, prisma, storage } = fixture();

        storage.deleteVideo.mockRejectedValue(new Error('Cloud unavailable'));

        await service.flush();

        expect(prisma.pendingVideoDeletion.deleteMany).not.toHaveBeenCalled();

        expect(prisma.pendingVideoDeletion.updateMany).toHaveBeenCalledWith({
            where: { videoKey },
            data: { lastAttemptAt: expect.any(Date) },
        });
    });

    it('does not delete videos still referenced by another reel', async () => {
        const { service, prisma, storage } = fixture();

        prisma.reel.count.mockResolvedValue(1);

        await service.flush();

        expect(storage.deleteVideo).not.toHaveBeenCalled();
    });
});
