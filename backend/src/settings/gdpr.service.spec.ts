import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { GdprService } from './gdpr.service';

describe('GdprService', () => {
    const userId = 'export-user';

    function fixture() {
        const profile = {
            id: userId,
            email: 'export@stud.ubbcluj.ro',
            role: 'student',
        };

        const list = () => ({
            findMany: jest.fn().mockResolvedValue([]),
        });

        const tx = {
            user: {
                findUnique: jest.fn().mockResolvedValue(profile),
            },
            userSettings: {
                findUnique: jest.fn().mockResolvedValue(null),
            },
            notificationPreference: {
                findUnique: jest.fn().mockResolvedValue(null),
            },
            notification: list(),
            expense: list(),
            monthlyBudget: list(),
            gpaSemester: list(),
            document: list(),
            documentFavorite: list(),
            documentRating: list(),
            documentReport: list(),
            chatConversation: list(),
            reel: list(),
            reelComment: list(),
            reelLike: list(),
            reelReport: list(),
            announcementBookmark: list(),
            event: list(),
            eventRsvp: list(),
        };

        const prisma = {
            $transaction: jest.fn(
                (callback: (client: typeof tx) => Promise<unknown>) =>
                    callback(tx),
            ),
        };

        return {
            tx,
            service: new GdprService(prisma as unknown as PrismaService),
        };
    }

    it('exports the current profile without credentials', async () => {
        const { service, tx } = fixture();

        const result = await service.exportMyData(userId);

        expect(result.version).toBe(1);
        expect(result.profile.id).toBe(userId);
        expect(result.profile).not.toHaveProperty('passwordHash');
        expect(result).not.toHaveProperty('refreshTokens');

        const query = tx.user.findUnique.mock.calls[0][0];

        expect(query.where).toEqual({ id: userId });
        expect(query.select).not.toHaveProperty('passwordHash');
    });

    it('scopes every personal data query to the authenticated user', async () => {
        const { service, tx } = fixture();

        await service.exportMyData(userId);

        const userScoped = [
            tx.userSettings.findUnique,
            tx.notificationPreference.findUnique,
            tx.notification.findMany,
            tx.expense.findMany,
            tx.monthlyBudget.findMany,
            tx.gpaSemester.findMany,
            tx.documentFavorite.findMany,
            tx.documentRating.findMany,
            tx.chatConversation.findMany,
            tx.reelLike.findMany,
            tx.announcementBookmark.findMany,
            tx.eventRsvp.findMany,
        ];

        for (const query of userScoped) {
            expect(query).toHaveBeenCalledWith(
                expect.objectContaining({ where: { userId } }),
            );
        }

        expect(tx.document.findMany).toHaveBeenCalledWith({
            where: { uploaderId: userId },
        });

        expect(tx.reel.findMany).toHaveBeenCalledWith({
            where: { authorId: userId },
        });

        expect(tx.reelComment.findMany).toHaveBeenCalledWith({
            where: { authorId: userId },
        });

        expect(tx.documentReport.findMany).toHaveBeenCalledWith({
            where: { reporterId: userId },
        });

        expect(tx.reelReport.findMany).toHaveBeenCalledWith({
            where: { reporterId: userId },
        });

        expect(tx.event.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { submittedById: userId },
            }),
        );

        expect(tx.event.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { reviewedById: userId },
            }),
        );
    });

    it('rejects exports for an account that no longer exists', async () => {
        const { service, tx } = fixture();

        tx.user.findUnique.mockResolvedValue(null);

        await expect(service.exportMyData(userId))
            .rejects.toBeInstanceOf(UnauthorizedException);

        expect(tx.expense.findMany).not.toHaveBeenCalled();
    });
});
