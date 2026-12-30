import { UnauthorizedException } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { PrismaService } from '../database/prisma.service';
import { AccountDeletionService } from './account-deletion.service';
import { VideoDeletionService } from './video-deletion.service';

describe('AccountDeletionService', () => {
    const userId = 'deletion-user';
    const password = 'TestPassword123!';

    async function fixture() {
        const passwordHash = await hash(password, 4);

        const deletion = () => ({
            deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        });

        const tx = {
            user: {
                findUnique: jest.fn().mockResolvedValue({ passwordHash }),
                delete: jest.fn().mockResolvedValue({}),
            },
            reel: {
                ...deletion(),
                findMany: jest.fn().mockResolvedValue([
                    { id: 'own-reel', videoKey: 'test/video' },
                ]),
                updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            reelReport: {
                ...deletion(),
                findMany: jest.fn().mockResolvedValue([
                    { reelId: 'other-reel' },
                ]),
                count: jest.fn().mockResolvedValue(0),
            },
            documentReport: {
                ...deletion(),
                findMany: jest.fn().mockResolvedValue([
                    { documentId: 'other-document' },
                ]),
                count: jest.fn().mockResolvedValue(2),
            },
            document: {
                updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            pendingVideoDeletion: {
                createMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            chatConversation: deletion(),
            reelComment: deletion(),
            reelLike: deletion(),
            event: deletion(),
        };

        const prisma = {
            user: {
                findUnique: jest.fn().mockResolvedValue({ passwordHash }),
            },
            $transaction: jest.fn(
                (callback: (client: typeof tx) => Promise<unknown>) =>
                    callback(tx),
            ),
        };

        const videoDeletion = {
            flush: jest.fn().mockResolvedValue(undefined),
        };

        const service = new AccountDeletionService(
            prisma as unknown as PrismaService,
            videoDeletion as unknown as VideoDeletionService,
        );

        return { service, prisma, tx, videoDeletion };
    }

    it('rejects an incorrect password without deleting data', async () => {
        const { service, prisma, videoDeletion } = await fixture();

        await expect(service.deleteAccount(userId, 'wrong-password'))
            .rejects.toBeInstanceOf(UnauthorizedException);

        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(videoDeletion.flush).not.toHaveBeenCalled();
    });

    it('removes personal records and queues video cleanup', async () => {
        const { service, tx, videoDeletion } = await fixture();

        await service.deleteAccount(userId, password);

        expect(tx.pendingVideoDeletion.createMany).toHaveBeenCalledWith({
            data: [{ videoKey: 'test/video' }],
            skipDuplicates: true,
        });

        expect(tx.chatConversation.deleteMany).toHaveBeenCalledWith({
            where: { userId },
        });

        expect(tx.reelComment.deleteMany).toHaveBeenCalledWith({
            where: { authorId: userId },
        });

        expect(tx.reelLike.deleteMany).toHaveBeenCalledWith({
            where: { userId },
        });

        expect(tx.reelReport.deleteMany).toHaveBeenCalledWith({
            where: { reporterId: userId },
        });

        expect(tx.documentReport.deleteMany).toHaveBeenCalledWith({
            where: { reporterId: userId },
        });

        expect(tx.reel.deleteMany).toHaveBeenCalledWith({
            where: { authorId: userId },
        });

        expect(tx.event.deleteMany).toHaveBeenCalledWith({
            where: {
                submittedById: userId,
                status: { in: ['PENDING', 'REJECTED'] },
            },
        });

        expect(tx.user.delete).toHaveBeenCalledWith({
            where: { id: userId },
        });

        expect(videoDeletion.flush).toHaveBeenCalledTimes(1);
    });

    it('updates moderation counters without deleting shared content', async () => {
        const { service, tx } = await fixture();

        await service.deleteAccount(userId, password);

        expect(tx.reel.updateMany).toHaveBeenCalledWith({
            where: { id: 'other-reel' },
            data: { reportCount: 0, flaggedAt: null },
        });

        expect(tx.document.updateMany).toHaveBeenCalledWith({
            where: { id: 'other-document' },
            data: { reportCount: 2 },
        });
    });

    it('rejects deletion if the credentials changed', async () => {
        const { service, tx, videoDeletion } = await fixture();

        tx.user.findUnique.mockResolvedValue({
            passwordHash: 'changed-password-hash',
        });

        await expect(service.deleteAccount(userId, password))
            .rejects.toBeInstanceOf(UnauthorizedException);

        expect(tx.user.delete).not.toHaveBeenCalled();
        expect(videoDeletion.flush).not.toHaveBeenCalled();
    });
});
