import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AnnouncementQueryDto } from './dto/announcement-query.dto';
import { PaginatedAnnouncementsResponseDto } from './dto/announcement-response.dto';

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async findAll(
    query: AnnouncementQueryDto,
  ): Promise<PaginatedAnnouncementsResponseDto> {
    const {
      page = 1,
      limit = 10,
      keyword,
      faculty,
      dateFrom,
      dateTo,
    } = query;

    if (dateFrom && dateTo && dateFrom > dateTo) {
      throw new BadRequestException(
        'dateFrom must be before or equal to dateTo.',
      );
    }

    const where: Prisma.AnnouncementWhereInput = {};

    if (keyword) {
      where.OR = [
        {
          title: {
            contains: keyword,
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: keyword,
            mode: 'insensitive',
          },
        },
      ];
    }

    if (faculty) {
      where.faculty = {
        equals: faculty,
        mode: 'insensitive',
      };
    }

    if (dateFrom || dateTo) {
      where.publishedAt = {
        ...(dateFrom
          ? { gte: new Date(dateFrom) }
          : {}),
        ...(dateTo
          ? { lte: new Date(dateTo) }
          : {}),
      };
    }

    const skip = (page - 1) * limit;

    const [announcements, total] =
      await this.prisma.$transaction(
        [
          this.prisma.announcement.findMany({
            where,
            skip,
            take: limit,
            orderBy: [
              { publishedAt: 'desc' },
              { id: 'desc' },
            ],
            select: {
              id: true,
              title: true,
              description: true,
              url: true,
              faculty: true,
              source: true,
              imageUrl: true,
              publishedAt: true,
            },
          }),

          this.prisma.announcement.count({
            where,
          }),
        ],
        {
          isolationLevel:
            Prisma.TransactionIsolationLevel.RepeatableRead,
        },
      );

    const totalPages = Math.ceil(total / limit);

    return {
      data: announcements.map((announcement) => ({
        ...announcement,
        publishedAt: announcement.publishedAt
          .toISOString()
          .slice(0, 10),
      })),

      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }
}