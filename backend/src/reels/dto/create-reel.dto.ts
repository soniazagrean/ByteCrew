import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { REEL_CAPTION_MAX_LENGTH } from '../upload/reel-upload.constants';
import { sanitizeText } from './sanitize-text';

export class CreateReelDto {
  @ApiPropertyOptional({ description: 'Caption shown over the video', maxLength: REEL_CAPTION_MAX_LENGTH })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? sanitizeText(value) : value))
  @IsString()
  @MaxLength(REEL_CAPTION_MAX_LENGTH)
  caption?: string;
}

export class CreateReelUploadDto extends CreateReelDto {
  @ApiProperty({ type: 'string', format: 'binary', description: 'MP4, MOV or WebM video' })
  video!: unknown;
}
