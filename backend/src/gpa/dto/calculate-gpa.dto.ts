import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAX_GRADE, MIN_GRADE } from '../gpa-calculation.util';

export const MAX_GPA_ROWS = 100;
export const MAX_COURSE_NAME_LENGTH = 150;

export class GpaEntryDto {
  @ApiPropertyOptional({ description: 'Course name, kept when saving and exporting', example: 'Algebră', nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_COURSE_NAME_LENGTH)
  course?: string | null;

  @ApiPropertyOptional({
    description: 'Grade from 1 to 10 (below 5 counts as 0). Leave empty together with ects for an empty row.',
    example: 9,
    nullable: true,
    type: Number,
  })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(MIN_GRADE)
  @Max(MAX_GRADE)
  grade?: number | null;

  @ApiPropertyOptional({ description: 'ECTS credits, greater than 0', example: 5, nullable: true, type: Number })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsPositive()
  ects?: number | null;
}

export class CalculateGpaDto {
  @ApiProperty({ type: [GpaEntryDto], maxItems: MAX_GPA_ROWS })
  @IsArray()
  @ArrayMaxSize(MAX_GPA_ROWS)
  @ValidateNested({ each: true })
  @Type(() => GpaEntryDto)
  entries!: GpaEntryDto[];
}
