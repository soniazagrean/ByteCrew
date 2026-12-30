import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReceiptOcrResponseDto {
  @ApiPropertyOptional({ nullable: true, type: Number, example: 45.9 })
  totalAmount!: number | null;

  @ApiPropertyOptional({ nullable: true, type: String, example: '2026-12-30' })
  date!: string | null;

  @ApiProperty({ example: 'KAUFLAND ROMANIA\nTOTAL 45,90 LEI\nDATA: 30.12.2026' })
  rawText!: string;
}
