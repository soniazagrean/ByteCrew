import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    EventApprovalStatus,
    RsvpStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class RsvpService {
    constructor(private readonly prisma: PrismaService) {}

    private async requireApprovedEvent(eventId: string) {
        const event = await this.prisma.event.findUnique({
            where: {
                id: eventId,
                status: EventApprovalStatus.APPROVED,
            },
            select: {
                id: true,
                startsAt: true,
            },
        });

        if (!event) {
            throw new NotFoundException('Event not found');
        }

        return event;
    }

    async setRsvp(
        eventId: string,
        userId: string,
        status: RsvpStatus,
    ) {
        const event = await this.requireApprovedEvent(eventId);

        if (event.startsAt <= new Date()) {
            throw new BadRequestException(
                'Cannot RSVP to an event that has already started',
            );
        }

        return this.prisma.eventRsvp.upsert({
            where: {
                eventId_userId: {
                    eventId,
                    userId,
                },
            },
            create: {
                eventId,
                userId,
                status,
            },
            update: { status },
        });
    }

    async getSummary(eventId: string, userId: string) {
        await this.requireApprovedEvent(eventId);

        const [groups, ownRsvp] = await Promise.all([
            this.prisma.eventRsvp.groupBy({
                by: ['status'],
                where: { eventId },
                _count: { _all: true },
            }),
            this.prisma.eventRsvp.findUnique({
                where: {
                    eventId_userId: {
                        eventId,
                        userId,
                    },
                },
                select: { status: true },
            }),
        ]);

        const counts: Record<RsvpStatus, number> = {
            GOING: 0,
            INTERESTED: 0,
            NOT_GOING: 0,
        };

        for (const group of groups) {
            counts[group.status] = group._count._all;
        }

        return {
            eventId,
            counts,
            myStatus: ownRsvp?.status ?? null,
        };
    }

    async removeRsvp(eventId: string, userId: string) {
        await this.requireApprovedEvent(eventId);

        await this.prisma.eventRsvp.deleteMany({
            where: {
                eventId,
                userId,
            },
        });
    }
}
