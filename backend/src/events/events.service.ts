import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { EventApprovalStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { EventQueryDto } from './dto/event-query.dto';
import { PaginatedEventsDto } from './dto/event-response.dto';
import { ReviewEventDto } from './dto/review-event.dto';

const publicEventSelect = {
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
    createdAt: true,
    updatedAt: true,
} satisfies Prisma.EventSelect;

const adminEventSelect = {
    ...publicEventSelect,
    submittedById: true,
    reviewedById: true,
    reviewedAt: true,
} satisfies Prisma.EventSelect;

@Injectable()
export class EventsService {
    constructor(private readonly prisma: PrismaService) {}

    async findUpcoming(query: EventQueryDto): Promise<PaginatedEventsDto> {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const skip = (page - 1) * limit;

        const now = new Date();
        const requestedFrom = query.from ? new Date(query.from) : now;
        const effectiveFrom = requestedFrom > now ? requestedFrom : now;
        const toDate = query.to ? new Date(query.to) : undefined;

        if (toDate && toDate < effectiveFrom) {
            throw new BadRequestException(
                '`to` date must be on or after the start of the upcoming range',
            );
        }

        const startsAtFilter: Prisma.DateTimeFilter = {
            gte: effectiveFrom,
        };

        if (toDate) {
            startsAtFilter.lte = toDate;
        }

        const where: Prisma.EventWhereInput = {
            status: EventApprovalStatus.APPROVED,
            startsAt: startsAtFilter,
        };

        if (query.type) {
            where.type = query.type;
        }

        const search = query.search?.trim();

        if (search) {
            where.OR = [
                { title: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
                { organizer: { contains: search, mode: 'insensitive' } },
                { location: { contains: search, mode: 'insensitive' } },
            ];
        }

        const [items, total] = await Promise.all([
            this.prisma.event.findMany({
                where,
                select: publicEventSelect,
                orderBy: { startsAt: 'asc' },
                skip,
                take: limit,
            }),
            this.prisma.event.count({ where }),
        ]);

        return { items, total, page, limit };
    }

    async findOne(id: string) {
        const event = await this.prisma.event.findUnique({
            where: {
                id,
                status: EventApprovalStatus.APPROVED,
            },
            select: publicEventSelect,
        });

        if (!event) {
            throw new NotFoundException(`Event ${id} not found`);
        }

        return event;
    }

    async submitEvent(userId: string, dto: CreateEventDto) {
        const startsAt = new Date(dto.startsAt);
        const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;

        if (Number.isNaN(startsAt.getTime())) {
            throw new BadRequestException('Invalid start date');
        }

        if (startsAt <= new Date()) {
            throw new BadRequestException(
                'The event must start in the future',
            );
        }

        if (endsAt && (
            Number.isNaN(endsAt.getTime()) || endsAt <= startsAt
        )) {
            throw new BadRequestException(
                'The end date must be after the start date',
            );
        }

        return this.prisma.event.create({
            data: {
                title: dto.title.trim(),
                description: dto.description,
                type: dto.type,
                organizer: dto.organizer,
                location: dto.location,
                registrationUrl: dto.registrationUrl,
                startsAt,
                endsAt,
                submittedById: userId,
                status: EventApprovalStatus.PENDING,
            },
            select: publicEventSelect,
        });
    }

    async findMySubmissions(userId: string) {
        return this.prisma.event.findMany({
            where: { submittedById: userId },
            select: publicEventSelect,
            orderBy: { createdAt: 'desc' },
        });
    }

    async findPendingSubmissions() {
        return this.prisma.event.findMany({
            where: {
                status: EventApprovalStatus.PENDING,
            },
            select: adminEventSelect,
            orderBy: { createdAt: 'asc' },
        });
    }

    async reviewEvent(
        eventId: string,
        reviewerId: string,
        dto: ReviewEventDto,
    ) {
        const result = await this.prisma.event.updateMany({
            where: {
                id: eventId,
                status: EventApprovalStatus.PENDING,
            },
            data: {
                status: dto.status,
                reviewedById: reviewerId,
                reviewedAt: new Date(),
            },
        });

        if (result.count === 0) {
            const event = await this.prisma.event.findUnique({
                where: { id: eventId },
                select: { id: true },
            });

            if (!event) {
                throw new NotFoundException('Event not found');
            }

            throw new ConflictException(
                'This event has already been reviewed',
            );
        }

        return this.prisma.event.findUniqueOrThrow({
            where: { id: eventId },
            select: adminEventSelect,
        });
    }
}
