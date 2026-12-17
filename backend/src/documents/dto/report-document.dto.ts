import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentReportReason } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReportDocumentDto {
  @ApiProperty({ enum: DocumentReportReason, example: DocumentReportReason.wrong_course })
  @IsEnum(DocumentReportReason)
  reason!: DocumentReportReason;

  @ApiPropertyOptional({ maxLength: 500, example: 'Acest curs este de la semestrul 2, nu 1.' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(500)
  details?: string;
}