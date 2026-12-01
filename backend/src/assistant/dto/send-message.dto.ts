import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { MAX_MESSAGE_LENGTH, sanitizeMessage } from '../content-safety';

export class SendMessageDto {
  @ApiProperty({
    description: 'The student message',
    example: 'Explain the difference between BFS and DFS.',
    maxLength: MAX_MESSAGE_LENGTH,
  })
  @Transform(({ value }) => (typeof value === 'string' ? sanitizeMessage(value) : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_MESSAGE_LENGTH)
  content!: string;
}
