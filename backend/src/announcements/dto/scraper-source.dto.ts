import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ScraperRunStatus } from '@prisma/client';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ScraperSelectorsDto {
  @ApiProperty({ example: '.post-wrap .post' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  container!: string;

  @ApiProperty({ example: 'h2.title a' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ example: '.postmeta-primary .meta_date' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  date!: string;

  @ApiProperty({ example: '.entry' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  description!: string;

  @ApiProperty({ example: '.thumbnail_container img' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  image!: string;

  @ApiProperty({ example: '.alignleft a' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nextPage!: string;
}

export class CreateScraperSourceDto {
  @ApiProperty({ example: 'Anunțuri studenți FMI' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'FMI' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  faculty!: string;

  @ApiProperty({ example: 'https://www.cs.ubbcluj.ro/anunturi/anunturi-studenti/' })
  @Transform(trim)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(500)
  url!: string;

  @ApiPropertyOptional({ default: 3, minimum: 1, maximum: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxPages?: number;

  @ApiProperty({ type: ScraperSelectorsDto })
  @ValidateNested()
  @Type(() => ScraperSelectorsDto)
  selectors!: ScraperSelectorsDto;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

export class UpdateScraperSourceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  faculty?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(500)
  url?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxPages?: number;

  @ApiPropertyOptional({ type: ScraperSelectorsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ScraperSelectorsDto)
  selectors?: ScraperSelectorsDto;
}

export class ScraperSourceResponseDto {
  @ApiProperty({ example: 'ubb-fmi-students' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  faculty!: string;

  @ApiProperty()
  url!: string;

  @ApiProperty()
  maxPages!: number;

  @ApiProperty({ type: ScraperSelectorsDto })
  selectors!: ScraperSelectorsDto;

  @ApiProperty()
  enabled!: boolean;

  @ApiProperty({ description: 'A scrape of this source is in progress right now' })
  isRunning!: boolean;

  @ApiProperty({ type: String, nullable: true })
  lastRunAt!: string | null;

  @ApiProperty({ enum: ScraperRunStatus, nullable: true })
  lastRunStatus!: ScraperRunStatus | null;

  @ApiProperty({ type: String, nullable: true })
  lastRunError!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  lastRunFound!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  lastRunCreated!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  lastRunUpdated!: number | null;

  @ApiProperty()
  createdAt!: string;
}
