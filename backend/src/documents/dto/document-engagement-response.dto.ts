import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentReportReason, DocumentReportStatus } from '@prisma/client';

export class FavoriteStatusDto {
  @ApiProperty()
  documentId!: string;

  @ApiProperty()
  favorited!: boolean;
}

export class RatingSummaryDto {
  @ApiProperty()
  documentId!: string;

  @ApiPropertyOptional({ nullable: true, type: Number, example: 4.5 })
  averageScore!: number | null;

  @ApiProperty({ example: 12 })
  ratingsCount!: number;

  @ApiPropertyOptional({ nullable: true, type: Number, example: 5 })
  userScore!: number | null;
}

export class DocumentReportResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  documentId!: string;

  @ApiProperty({ enum: DocumentReportReason })
  reason!: DocumentReportReason;

  @ApiPropertyOptional({ nullable: true, type: String })
  details!: string | null;

  @ApiProperty({ enum: DocumentReportStatus })
  status!: DocumentReportStatus;

  @ApiProperty()
  createdAt!: Date;
}