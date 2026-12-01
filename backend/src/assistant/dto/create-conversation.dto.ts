import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { sanitizeContextValue } from '../content-safety';
import { StudentContextDto } from './student-context.dto';

export class CreateConversationDto {
  @ApiPropertyOptional({
    description: 'Conversation title. When empty, the first message is used as the title.',
    example: 'Pregatire examen Algebra',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? sanitizeContextValue(value) : value))
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ type: StudentContextDto, description: 'Academic context used for every reply' })
  @IsOptional()
  @ValidateNested()
  @Type(() => StudentContextDto)
  context?: StudentContextDto;
}
