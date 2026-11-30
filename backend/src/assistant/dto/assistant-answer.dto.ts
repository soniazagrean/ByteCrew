import { ApiProperty } from '@nestjs/swagger';

export class AssistantAnswerDto {
  @ApiProperty({ description: 'The assistant reply (Markdown)' })
  answer!: string;

  @ApiProperty({ description: 'True when the request was declined by the content safety rules' })
  refused!: boolean;

  @ApiProperty({ description: 'True when the reply was cut off because it reached the length limit' })
  truncated!: boolean;
}
