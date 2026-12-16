import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { sanitizeText } from './sanitize-text';

export const COMMENT_MAX_LENGTH = 500;

export class CreateCommentDto {
  @ApiProperty({ description: 'Comment text', example: 'Great shot of the campus!', maxLength: COMMENT_MAX_LENGTH })
  @Transform(({ value }) => (typeof value === 'string' ? sanitizeText(value) : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(COMMENT_MAX_LENGTH)
  body!: string;
}

export class ListCommentsDto {
  @ApiPropertyOptional({ description: 'The nextCursor value returned by the previous page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ description: 'Comments per page (max 50)', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}

export class CommentDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  reelId!: string;

  @ApiProperty()
  authorId!: string;

  @ApiProperty({ nullable: true, type: String, description: 'Public handle of the author (email before the @)', example: 'ion.pop' })
  authorName!: string | null;

  @ApiProperty()
  body!: string;

  @ApiProperty()
  createdAt!: Date;
}

export class PaginatedCommentsDto {
  @ApiProperty({ type: [CommentDto], description: 'Comments, newest first' })
  items!: CommentDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}
