import {
    ConflictException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { compare } from 'bcryptjs';
import { PrismaService } from '../database/prisma.service';
import { VideoDeletionService } from './video-deletion.service';

@Injectable()
export class AccountDeletionService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly videoDeletion: VideoDeletionService,
    ) {}

    async deleteAccount(userId: string, password: string): Promise<void> {
        const account = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { passwordHash: true },
        });

        if (!account || !(await compare(password, account.passwordHash))) {
            throw new UnauthorizedException('Invalid password.');
        }

        try {
            await this.prisma.$transaction(async (tx) => {
                const current = await tx.user.findUnique({
                    where: { id: userId },
                    select: { passwordHash: true },
                });

                if (!current || current.passwordHash !== account.passwordHash) {
                    throw new UnauthorizedException('Account credentials changed.');
                }

                const [ownedReels, reelReports, documentReports] =
                    await Promise.all([
                        tx.reel.findMany({
                            where: { authorId: userId },
                            select: { id: true, videoKey: true },
                        }),
                        tx.reelReport.findMany({
                            where: { reporterId: userId },
                            select: { reelId: true },
                        }),
                        tx.documentReport.findMany({
                            where: { reporterId: userId },
                            select: { documentId: true },
                        }),
                    ]);

                const videoKeys = [...new Set(
                    ownedReels.map((reel) => reel.videoKey),
                )];

                if (videoKeys.length > 0) {
                    await tx.pendingVideoDeletion.createMany({
                        data: videoKeys.map((videoKey) => ({ videoKey })),
                        skipDuplicates: true,
                    });
                }

                // Chat messages are removed by their parent conversation.
                await tx.chatConversation.deleteMany({
                    where: { userId },
                });

                // These models currently use scalar user IDs.
                await tx.reelComment.deleteMany({
                    where: { authorId: userId },
                });

                await tx.reelLike.deleteMany({
                    where: { userId },
                });

                await tx.reelReport.deleteMany({
                    where: { reporterId: userId },
                });

                await tx.documentReport.deleteMany({
                    where: { reporterId: userId },
                });

                // Removing a reel also removes its dependent interactions.
                await tx.reel.deleteMany({
                    where: { authorId: userId },
                });

                // Preserve shared events, but remove unapproved submissions.
                await tx.event.deleteMany({
                    where: {
                        submittedById: userId,
                        status: { in: ['PENDING', 'REJECTED'] },
                    },
                });

                // Update moderation counters for surviving resources.
                const ownedReelIds = new Set(
                    ownedReels.map((reel) => reel.id),
                );

                const affectedReelIds = [...new Set(
                    reelReports.map((report) => report.reelId),
                )].filter((id) => !ownedReelIds.has(id));

                for (const reelId of affectedReelIds) {
                    const count = await tx.reelReport.count({
                        where: { reelId, status: 'open' },
                    });

                    await tx.reel.updateMany({
                        where: { id: reelId },
                        data: {
                            reportCount: count,
                            ...(count === 0 ? { flaggedAt: null } : {}),
                        },
                    });
                }

                const affectedDocumentIds = [...new Set(
                    documentReports.map((report) => report.documentId),
                )];

                for (const documentId of affectedDocumentIds) {
                    const count = await tx.documentReport.count({
                        where: { documentId, status: 'open' },
                    });

                    await tx.document.updateMany({
                        where: { id: documentId },
                        data: {
                            reportCount: count,
                            ...(count === 0 ? { flaggedAt: null } : {}),
                        },
                    });
                }

                // Relational personal records are removed by Cascade.
                // Shared documents and approved events use SetNull.
                await tx.user.delete({
                    where: { id: userId },
                });
            }, {
                isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
                timeout: 20_000,
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2034'
            ) {
                throw new ConflictException(
                    'Concurrent activity detected. Please try again.',
                );
            }

            throw error;
        }

        // Cloud cleanup happens only after the database commit.
        void this.videoDeletion.flush();
    }
}
