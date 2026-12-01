import { ApiProperty } from '@nestjs/swagger';
import { GpaResultDto } from './gpa-result.dto';

export class SavedGpaEntryDto {
  @ApiProperty({ nullable: true, type: String, example: 'Algebră' })
  course!: string | null;

  @ApiProperty({ example: 9 })
  grade!: number;

  @ApiProperty({ example: 5 })
  ects!: number;
}

export class GpaSemesterDto extends GpaResultDto {
  @ApiProperty({ example: 2 })
  studyYear!: number;

  @ApiProperty({ example: 1 })
  semester!: number;

  @ApiProperty({ type: [SavedGpaEntryDto] })
  entries!: SavedGpaEntryDto[];

  @ApiProperty()
  updatedAt!: Date;
}

export class GpaYearSummaryDto extends GpaResultDto {
  @ApiProperty({ example: 2 })
  studyYear!: number;

  @ApiProperty({ type: [Number], example: [1, 2] })
  semesters!: number[];
}

export class GpaOverviewDto {
  @ApiProperty({ type: [GpaSemesterDto] })
  semesters!: GpaSemesterDto[];

  @ApiProperty({ type: [GpaYearSummaryDto] })
  years!: GpaYearSummaryDto[];

  @ApiProperty({ type: GpaResultDto })
  overall!: GpaResultDto;
}
