import {
    BadRequestException,
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import {
    EventApprovalStatus,
    EventType,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EventsService } from './events.service';

describe('EventsService - submissions and approval', () => {
    const prisma = {
        event: {
            create: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            findUniqueOrThrow: jest.fn(),
            updateMany: jest.fn(),
        },
    };

    let service: EventsService;

    const createDto = () => ({
        title: 'Student Hackathon',
        type: EventType.HACKATHON,
        startsAt: new Date(Date.now() + 86400000).toISOString(),
        endsAt: new Date(Date.now() + 172800000).toISOString(),
    });

    beforeEach(() => {
        jest.resetAllMocks();

        service = new EventsService(
            prisma as unknown as PrismaService,
        );
    });

    it('creates a pending event owned by the authenticated user', async () => {
        const response = {
            id: 'event-1',
            status: EventApprovalStatus.PENDING,
        };

        prisma.event.create.mockResolvedValue(response);

        await expect(
            service.submitEvent('user-1', createDto()),
        ).resolves.toEqual(response);

        expect(prisma.event.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    submittedById: 'user-1',
                    status: EventApprovalStatus.PENDING,
                }),
            }),
        );
    });

    it('rejects events starting in the past', async () => {
        await expect(
            service.submitEvent('user-1', {
                ...createDto(),
                startsAt: '2020-01-01T10:00:00Z',
            }),
        ).rejects.toThrow(BadRequestException);

        expect(prisma.event.create).not.toHaveBeenCalled();
    });

    it('rejects an end date earlier than the start date', async () => {
        const dto = createDto();

        await expect(
            service.submitEvent('user-1', {
                ...dto,
                endsAt: dto.startsAt,
            }),
        ).rejects.toThrow(BadRequestException);

        expect(prisma.event.create).not.toHaveBeenCalled();
    });

    it('lists only submissions belonging to the current user', async () => {
        prisma.event.findMany.mockResolvedValue([]);

        await service.findMySubmissions('user-1');

        expect(prisma.event.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { submittedById: 'user-1' },
            }),
        );
    });

    it('lists pending submissions for administrators', async () => {
        prisma.event.findMany.mockResolvedValue([]);

        await service.findPendingSubmissions();

        expect(prisma.event.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    status: EventApprovalStatus.PENDING,
                },
            }),
        );
    });

    it('approves a pending event and records the reviewer', async () => {
        prisma.event.updateMany.mockResolvedValue({ count: 1 });
        prisma.event.findUniqueOrThrow.mockResolvedValue({
            id: 'event-1',
            status: EventApprovalStatus.APPROVED,
        });

        await service.reviewEvent('event-1', 'admin-1', {
            status: EventApprovalStatus.APPROVED,
        });

        expect(prisma.event.updateMany).toHaveBeenCalledWith({
            where: {
                id: 'event-1',
                status: EventApprovalStatus.PENDING,
            },
            data: {
                status: EventApprovalStatus.APPROVED,
                reviewedById: 'admin-1',
                reviewedAt: expect.any(Date),
            },
        });
    });

    it('allows administrators to reject submissions', async () => {
        prisma.event.updateMany.mockResolvedValue({ count: 1 });
        prisma.event.findUniqueOrThrow.mockResolvedValue({
            status: EventApprovalStatus.REJECTED,
        });

        await expect(
            service.reviewEvent('event-1', 'admin-1', {
                status: EventApprovalStatus.REJECTED,
            }),
        ).resolves.toEqual({
            status: EventApprovalStatus.REJECTED,
        });

        expect(prisma.event.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    status: EventApprovalStatus.REJECTED,
                }),
            }),
        );
    });

    it('rejects repeated review attempts', async () => {
        prisma.event.updateMany.mockResolvedValue({ count: 0 });
        prisma.event.findUnique.mockResolvedValue({
            id: 'event-1',
        });

        await expect(
            service.reviewEvent('event-1', 'admin-1', {
                status: EventApprovalStatus.APPROVED,
            }),
        ).rejects.toThrow(ConflictException);
    });

    it('returns 404 when reviewing a missing event', async () => {
        prisma.event.updateMany.mockResolvedValue({ count: 0 });
        prisma.event.findUnique.mockResolvedValue(null);

        await expect(
            service.reviewEvent('missing-event', 'admin-1', {
                status: EventApprovalStatus.APPROVED,
            }),
        ).rejects.toThrow(NotFoundException);
    });

    it('requires approved status when reading a public event', async () => {
        prisma.event.findUnique.mockResolvedValue(null);

        await expect(
            service.findOne('pending-event'),
        ).rejects.toThrow(NotFoundException);

        expect(prisma.event.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    id: 'pending-event',
                    status: EventApprovalStatus.APPROVED,
                },
            }),
        );
    });
});
