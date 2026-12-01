import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, Max, Min } from 'class-validator';

export const MAX_STUDY_YEAR = 6;

export class StudyYearParamsDto {
  @ApiProperty({ minimum: 1, maximum: MAX_STUDY_YEAR, example: 2 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_STUDY_YEAR)
  year!: number;
}

export class SemesterParamsDto extends StudyYearParamsDto {
  @ApiProperty({ minimum: 1, maximum: 2, example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2)
  semester!: number;
}

export enum ExportFormat {
  CSV = 'csv',
  PDF = 'pdf',
}

export class ExportQueryDto {
  @ApiProperty({ enum: ExportFormat })
  @IsEnum(ExportFormat)
  format!: ExportFormat;
}
