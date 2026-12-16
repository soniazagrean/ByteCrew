import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import {
  ANNOUNCEMENT_PUBLIC_FIELDS,
  buildPagination,
  toAnnouncementResponse,
} from './announcement-fields';
import { PaginatedAnnouncementsResponseDto } from './dto/announcement-response.dto';
import { BookmarkQueryDto, BookmarkStatusDto } from './dto/bookmark.dto';

@Injectable()
export class AnnouncementBookmarksService {
  constructor(private readonly prisma: PrismaService) {}

  async add(userId: string, announcementId: string): Promise<BookmarkStatusDto> {
    const announcement = await this.prisma.announcement.findUnique({
      where: { id: announcementId },
      select: { id: true },
    });
    if (!announcement) {
      throw new NotFoundException('Announcement not found.');
    }

    await this.prisma.announcementBookmark.upsert({
      where: {
        userId_announcementId: { userId, announcementId },
      },
      create: { userId, announcementId },
      update: {},
    });

    return { announcementId, bookmarked: true };
  }

  async remove(userId: string, announcementId: string): Promise<BookmarkStatusDto> {
    await this.prisma.announcementBookmark.deleteMany({
      where: { userId, announcementId },
    });

    return { announcementId, bookmarked: false };
  }

  async list(userId: string, query: BookmarkQueryDto): Promise<PaginatedAnnouncementsResponseDto> {
    const { page = 1, limit = 10 } = query;

    const [bookmarks, total] = await this.prisma.$transaction([
      this.prisma.announcementBookmark.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { announcementId: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          announcement: { select: ANNOUNCEMENT_PUBLIC_FIELDS },
        },
      }),
      this.prisma.announcementBookmark.count({ where: { userId } }),
    ]);

    return {
      data: bookmarks.map(({ announcement }) => toAnnouncementResponse(announcement, true)),
      pagination: buildPagination(page, limit, total),
    };
  }
}
