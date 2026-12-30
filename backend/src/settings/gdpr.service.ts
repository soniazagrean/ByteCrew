import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class GdprService {
    constructor(private readonly prisma: PrismaService) {}

    async exportMyData(userId: string) {
        return this.prisma.$transaction(async (tx) => {
            const profile = await tx.user.findUnique({
                where: { id: userId },
                select: {
                    id: true,
                    email: true,
                    role: true,
                    faculty: true,
                    studyYear: true,
                    specialization: true,
                    emailVerifiedAt: true,
                    bannedAt: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            if (!profile) {
                throw new UnauthorizedException('Account no longer exists.');
            }

            const [
                settings,
                notificationPreferences,
                notifications,
                expenses,
                monthlyBudgets,
                gpaSemesters,
                documents,
                documentFavorites,
                documentRatings,
                documentReports,
                conversations,
                reels,
                reelComments,
                reelLikes,
                reelReports,
                announcementBookmarks,
                eventSubmissions,
                eventReviews,
                eventRsvps,
            ] = await Promise.all([
                tx.userSettings.findUnique({
                    where: { userId },
                }),
                tx.notificationPreference.findUnique({
                    where: { userId },
                }),
                tx.notification.findMany({
                    where: { userId },
                    orderBy: { createdAt: 'asc' },
                }),
                tx.expense.findMany({
                    where: { userId },
                    orderBy: { date: 'asc' },
                }),
                tx.monthlyBudget.findMany({
                    where: { userId },
                    orderBy: [{ year: 'asc' }, { month: 'asc' }],
                }),
                tx.gpaSemester.findMany({
                    where: { userId },
                    orderBy: [{ studyYear: 'asc' }, { semester: 'asc' }],
                }),
                tx.document.findMany({
                    where: { uploaderId: userId },
                }),
                tx.documentFavorite.findMany({
                    where: { userId },
                }),
                tx.documentRating.findMany({
                    where: { userId },
                }),
                tx.documentReport.findMany({
                    where: { reporterId: userId },
                }),
                tx.chatConversation.findMany({
                    where: { userId },
                    include: {
                        messages: {
                            orderBy: { createdAt: 'asc' },
                        },
                    },
                }),
                tx.reel.findMany({
                    where: { authorId: userId },
                }),
                tx.reelComment.findMany({
                    where: { authorId: userId },
                }),
                tx.reelLike.findMany({
                    where: { userId },
                }),
                tx.reelReport.findMany({
                    where: { reporterId: userId },
                }),
                tx.announcementBookmark.findMany({
                    where: { userId },
                }),
                tx.event.findMany({
                    where: { submittedById: userId },
                    select: {
                        id: true,
                        title: true,
                        description: true,
                        type: true,
                        organizer: true,
                        location: true,
                        registrationUrl: true,
                        startsAt: true,
                        endsAt: true,
                        status: true,
                        reviewedAt: true,
                        createdAt: true,
                        updatedAt: true,
                    },
                }),
                tx.event.findMany({
                    where: { reviewedById: userId },
                    select: {
                        id: true,
                        status: true,
                        reviewedAt: true,
                    },
                }),
                tx.eventRsvp.findMany({
                    where: { userId },
                }),
            ]);

            return {
                version: 1,
                exportedAt: new Date().toISOString(),
                profile,
                settings,
                notificationPreferences,
                notifications,
                expenses,
                monthlyBudgets,
                gpaSemesters,
                documents,
                documentFavorites,
                documentRatings,
                documentReports,
                conversations,
                reels,
                reelComments,
                reelLikes,
                reelReports,
                announcementBookmarks,
                eventSubmissions,
                eventReviews,
                eventRsvps,
            };
        }, {
            isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        });
    }
}
