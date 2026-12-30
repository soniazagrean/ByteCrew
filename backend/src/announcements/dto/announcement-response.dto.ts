import { ApiProperty } from '@nestjs/swagger';

export class AnnouncementResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  url!: string;

  @ApiProperty({ example: 'FMI' })
  faculty!: string;

  @ApiProperty({ example: 'ubb-fmi-students' })
  source!: string;

  @ApiProperty({ type: String, nullable: true })
  imageUrl!: string | null;

  @ApiProperty({ example: '2026-12-02' })
  publishedAt!: string;

  @ApiProperty({ description: 'Whether the current user saved this announcement' })
  isBookmarked!: boolean;
}

export class AnnouncementPaginationDto {
  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  totalPages!: number;

  @ApiProperty()
  hasNextPage!: boolean;

  @ApiProperty()
  hasPreviousPage!: boolean;
}

export class PaginatedAnnouncementsResponseDto {
  @ApiProperty({ type: [AnnouncementResponseDto] })
  data!: AnnouncementResponseDto[];

  @ApiProperty({ type: AnnouncementPaginationDto })
  pagination!: AnnouncementPaginationDto;
}