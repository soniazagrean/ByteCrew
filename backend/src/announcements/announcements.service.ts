import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AnnouncementQueryDto } from './dto/announcement-query.dto';
import { PaginatedAnnouncementsResponseDto } from './dto/announcement-response.dto';
import {
  ANNOUNCEMENT_PUBLIC_FIELDS,
  buildPagination,
  toAnnouncementResponse,
} from './announcement-fields';

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async findAll(
    query: AnnouncementQueryDto,
    userId?: string,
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
            select: userId
              ? {
                  ...ANNOUNCEMENT_PUBLIC_FIELDS,
                  bookmarks: {
                    where: { userId },
                    select: { userId: true },
                    take: 1,
                  },
                }
              : ANNOUNCEMENT_PUBLIC_FIELDS,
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

    return {
      data: announcements.map((announcement) => {
        const { bookmarks, ...fields } = announcement as typeof announcement & {
          bookmarks?: { userId: string }[];
        };
        return toAnnouncementResponse(fields, (bookmarks?.length ?? 0) > 0);
      }),
      pagination: buildPagination(page, limit, total),
    };
  }
}