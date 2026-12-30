import {
    BadRequestException,
    NotFoundException,
} from '@nestjs/common';
import {
    EventApprovalStatus,
    RsvpStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { RsvpService } from './rsvp.service';

describe('RsvpService', () => {
    const prisma = {
        event: {
            findUnique: jest.fn(),
        },
        eventRsvp: {
            upsert: jest.fn(),
            groupBy: jest.fn(),
            findUnique: jest.fn(),
            deleteMany: jest.fn(),
        },
    };

    let service: RsvpService;

    beforeEach(() => {
        jest.resetAllMocks();

        service = new RsvpService(
            prisma as unknown as PrismaService,
        );

        prisma.event.findUnique.mockResolvedValue({
            id: 'event-1',
            startsAt: new Date(Date.now() + 86400000),
        });
    });

    it('creates or updates an RSVP using the composite key', async () => {
        prisma.eventRsvp.upsert.mockResolvedValue({
            status: RsvpStatus.GOING,
        });

        await service.setRsvp(
            'event-1',
            'user-1',
            RsvpStatus.GOING,
        );

        expect(prisma.eventRsvp.upsert).toHaveBeenCalledWith({
            where: {
                eventId_userId: {
                    eventId: 'event-1',
                    userId: 'user-1',
                },
            },
            create: {
                eventId: 'event-1',
                userId: 'user-1',
                status: RsvpStatus.GOING,
            },
            update: {
                status: RsvpStatus.GOING,
            },
        });
    });

    it('allows a user to change their RSVP status', async () => {
        prisma.eventRsvp.upsert.mockResolvedValue({
            status: RsvpStatus.INTERESTED,
        });

        await service.setRsvp(
            'event-1',
            'user-1',
            RsvpStatus.INTERESTED,
        );

        expect(prisma.eventRsvp.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: {
                    status: RsvpStatus.INTERESTED,
                },
            }),
        );
    });

    it('rejects RSVPs for missing or unapproved events', async () => {
        prisma.event.findUnique.mockResolvedValue(null);

        await expect(
            service.setRsvp(
                'event-1',
                'user-1',
                RsvpStatus.GOING,
            ),
        ).rejects.toThrow(NotFoundException);

        expect(prisma.event.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    id: 'event-1',
                    status: EventApprovalStatus.APPROVED,
                },
            }),
        );

        expect(prisma.eventRsvp.upsert).not.toHaveBeenCalled();
    });

    it('rejects RSVPs after an event has started', async () => {
        prisma.event.findUnique.mockResolvedValue({
            id: 'event-1',
            startsAt: new Date('2020-01-01'),
        });

        await expect(
            service.setRsvp(
                'event-1',
                'user-1',
                RsvpStatus.GOING,
            ),
        ).rejects.toThrow(BadRequestException);
    });

    it('aggregates counts and returns the current user status', async () => {
        prisma.eventRsvp.groupBy.mockResolvedValue([
            {
                status: RsvpStatus.GOING,
                _count: { _all: 4 },
            },
            {
                status: RsvpStatus.INTERESTED,
                _count: { _all: 2 },
            },
        ]);

        prisma.eventRsvp.findUnique.mockResolvedValue({
            status: RsvpStatus.GOING,
        });

        await expect(
            service.getSummary('event-1', 'user-1'),
        ).resolves.toEqual({
            eventId: 'event-1',
            counts: {
                GOING: 4,
                INTERESTED: 2,
                NOT_GOING: 0,
            },
            myStatus: RsvpStatus.GOING,
        });
    });

    it('returns zero counts and null when no RSVPs exist', async () => {
        prisma.eventRsvp.groupBy.mockResolvedValue([]);
        prisma.eventRsvp.findUnique.mockResolvedValue(null);

        await expect(
            service.getSummary('event-1', 'user-1'),
        ).resolves.toEqual({
            eventId: 'event-1',
            counts: {
                GOING: 0,
                INTERESTED: 0,
                NOT_GOING: 0,
            },
            myStatus: null,
        });
    });

    it('removes only the authenticated user RSVP', async () => {
        prisma.eventRsvp.deleteMany.mockResolvedValue({ count: 1 });

        await service.removeRsvp('event-1', 'user-1');

        expect(prisma.eventRsvp.deleteMany).toHaveBeenCalledWith({
            where: {
                eventId: 'event-1',
                userId: 'user-1',
            },
        });
    });

    it('allows repeated deletion of an already missing RSVP', async () => {
        prisma.eventRsvp.deleteMany.mockResolvedValue({ count: 0 });

        await expect(
            service.removeRsvp('event-1', 'user-1'),
        ).resolves.toBeUndefined();
    });
});
