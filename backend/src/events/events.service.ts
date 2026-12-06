import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { Event, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EventQueryDto } from './dto/event-query.dto';
import { PaginatedEventsDto } from './dto/event-response.dto';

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

        const startsAtFilter: Prisma.DateTimeFilter = { gte: effectiveFrom };
        if (toDate) {
            startsAtFilter.lte = toDate;
        }

        const where: Prisma.EventWhereInput = {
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
                orderBy: { startsAt: 'asc' },
                skip,
                take: limit,
            }),
            this.prisma.event.count({ where }),
        ]);

        return { items, total, page, limit };
    }

    async findOne(id: string): Promise<Event> {
        const event = await this.prisma.event.findUnique({ where: { id } });
        if (!event) {
            throw new NotFoundException(`Event ${id} not found`);
        }
        return event;
    }
}