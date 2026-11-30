import { ApiProperty } from '@nestjs/swagger';

export class ConversationContextDto {
  @ApiProperty({ nullable: true, type: String })
  faculty!: string | null;

  @ApiProperty({ nullable: true, type: String })
  specialization!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  studyYear!: number | null;

  @ApiProperty({ nullable: true, type: String })
  course!: string | null;
}

export class ConversationDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ nullable: true, type: String })
  title!: string | null;

  @ApiProperty({ type: ConversationContextDto })
  context!: ConversationContextDto;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class PaginatedConversationsDto {
  @ApiProperty({ type: [ConversationDto], description: 'Conversations, most recently active first' })
  items!: ConversationDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}
