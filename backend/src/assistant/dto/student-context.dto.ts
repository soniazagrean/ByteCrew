import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { MAX_CONTEXT_VALUE_LENGTH, sanitizeContextValue } from '../content-safety';

const sanitize = ({ value }: { value: unknown }) => (typeof value === 'string' ? sanitizeContextValue(value) : value);

export class StudentContextDto {
  @ApiPropertyOptional({ description: 'Faculty of the student', example: 'Facultatea de Matematica si Informatica' })
  @IsOptional()
  @Transform(sanitize)
  @IsString()
  @MaxLength(MAX_CONTEXT_VALUE_LENGTH)
  faculty?: string;

  @ApiPropertyOptional({ description: 'Specialization of the student', example: 'Informatica' })
  @IsOptional()
  @Transform(sanitize)
  @IsString()
  @MaxLength(MAX_CONTEXT_VALUE_LENGTH)
  specialization?: string;

  @ApiPropertyOptional({ description: 'Year of study (1-6)', example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  studyYear?: number;

  @ApiPropertyOptional({ description: 'Course the question is about', example: 'Algoritmica grafelor' })
  @IsOptional()
  @Transform(sanitize)
  @IsString()
  @MaxLength(MAX_CONTEXT_VALUE_LENGTH)
  course?: string;
}
