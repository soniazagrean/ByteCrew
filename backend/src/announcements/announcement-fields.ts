import { Prisma } from '@prisma/client';
import { AnnouncementResponseDto } from './dto/announcement-response.dto';

export const ANNOUNCEMENT_PUBLIC_FIELDS = {
  id: true,
  title: true,
  description: true,
  url: true,
  faculty: true,
  source: true,
  imageUrl: true,
  publishedAt: true,
} satisfies Prisma.AnnouncementSelect;

export type AnnouncementPublicFields = Prisma.AnnouncementGetPayload<{
  select: typeof ANNOUNCEMENT_PUBLIC_FIELDS;
}>;

export function toAnnouncementResponse(
  announcement: AnnouncementPublicFields,
  isBookmarked: boolean,
): AnnouncementResponseDto {
  return {
    id: announcement.id,
    title: announcement.title,
    description: announcement.description,
    url: announcement.url,
    faculty: announcement.faculty,
    source: announcement.source,
    imageUrl: announcement.imageUrl,
    publishedAt: announcement.publishedAt.toISOString().slice(0, 10),
    isBookmarked,
  };
}

export function buildPagination(page: number, limit: number, total: number) {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}
