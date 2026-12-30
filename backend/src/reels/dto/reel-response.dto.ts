import { ApiProperty } from '@nestjs/swagger';

export class ReelResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  authorId!: string;

  @ApiProperty({ nullable: true, type: String, description: 'Public handle of the author (email before the @)', example: 'ana.pop' })
  authorName!: string | null;

  @ApiProperty({ nullable: true, type: String })
  caption!: string | null;

  @ApiProperty({ description: 'Signed URL of the compressed MP4 video' })
  videoUrl!: string;

  @ApiProperty({ description: 'Signed URL of a poster image taken from the video' })
  thumbnailUrl!: string;

  @ApiProperty({ example: 14.5 })
  durationSeconds!: number;

  @ApiProperty({ example: 720 })
  width!: number;

  @ApiProperty({ example: 1280 })
  height!: number;

  @ApiProperty({ description: 'Size of the compressed video in bytes' })
  sizeBytes!: number;

  @ApiProperty({ description: 'Size of the uploaded file in bytes, before compression' })
  originalSizeBytes!: number;

  @ApiProperty({ example: 3 })
  commentCount!: number;

  @ApiProperty({ example: 12 })
  likeCount!: number;

  @ApiProperty({ description: 'Whether the logged-in student liked this reel' })
  likedByMe!: boolean;

  @ApiProperty()
  createdAt!: Date;
}

export class PaginatedReelsDto {
  @ApiProperty({ type: [ReelResponseDto], description: 'Reels, newest first' })
  items!: ReelResponseDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class ReelLikeResponseDto {
  @ApiProperty({ example: 12 })
  likeCount!: number;

  @ApiProperty()
  likedByMe!: boolean;
}
