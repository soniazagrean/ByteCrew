import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { MAX_MESSAGE_LENGTH, sanitizeMessage } from '../content-safety';
import { StudentContextDto } from './student-context.dto';

export class AskQuestionDto {
  @ApiProperty({
    description: 'The question for the assistant',
    example: "Can you explain Dijkstra's algorithm with a small example?",
    maxLength: MAX_MESSAGE_LENGTH,
  })
  @Transform(({ value }) => (typeof value === 'string' ? sanitizeMessage(value) : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_MESSAGE_LENGTH)
  question!: string;

  @ApiPropertyOptional({ type: StudentContextDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => StudentContextDto)
  context?: StudentContextDto;
}
