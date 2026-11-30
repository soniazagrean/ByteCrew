import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReelReportReason, ReelReportStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { sanitizeText } from './sanitize-text';

export const REPORT_DETAILS_MAX_LENGTH = 500;

export class ReportReelDto {
  @ApiProperty({ enum: ReelReportReason, example: ReelReportReason.harassment })
  @IsEnum(ReelReportReason)
  reason!: ReelReportReason;

  @ApiPropertyOptional({
    description: 'Extra details for the moderators. Required when the reason is "other".',
    maxLength: REPORT_DETAILS_MAX_LENGTH,
  })
  @Transform(({ value }) => (typeof value === 'string' ? sanitizeText(value) : value))
  @ValidateIf((dto: ReportReelDto) => dto.reason === ReelReportReason.other || (dto.details !== undefined && dto.details !== ''))
  @IsString()
  @IsNotEmpty()
  @MaxLength(REPORT_DETAILS_MAX_LENGTH)
  details?: string;
}

export class ReelReportDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  reelId!: string;

  @ApiProperty({ enum: ReelReportReason })
  reason!: ReelReportReason;

  @ApiProperty({ nullable: true, type: String })
  details!: string | null;

  @ApiProperty({ enum: ReelReportStatus })
  status!: ReelReportStatus;

  @ApiProperty()
  createdAt!: Date;
}
