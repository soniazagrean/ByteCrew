import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNumber,
  Min,
  Max,
} from 'class-validator';

export class SetBudgetCeilingDto {
  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;

  @ApiProperty({ example: 2026 })
  @IsInt()
  @Min(1900)
  @Max(9999)
  year!: number;

  @ApiProperty({ example: 1500 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  limitAmount!: number;
}