import { ApiProperty } from '@nestjs/swagger';
import { GpaResult } from '../gpa-calculation.util';

export class GpaResultDto implements GpaResult {
  @ApiProperty({ description: 'Weighted average, rounded to 2 decimals; null when no row is filled in', example: 8.47, nullable: true, type: Number })
  gpa!: number | null;

  @ApiProperty({ description: 'Credits of every counted row, passed or failed', example: 15 })
  totalCredits!: number;

  @ApiProperty({ description: 'Credits of passed rows only (grade >= 5)', example: 15 })
  earnedCredits!: number;
}
