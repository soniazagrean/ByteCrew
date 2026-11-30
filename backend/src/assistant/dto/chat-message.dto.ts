import { ApiProperty } from '@nestjs/swagger';
import { ChatMessageStatus, ChatRole } from '@prisma/client';

export class ChatMessageDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: ChatRole })
  role!: ChatRole;

  @ApiProperty({ description: 'Message text (Markdown for assistant replies)' })
  content!: string;

  @ApiProperty({
    enum: ChatMessageStatus,
    description: 'incomplete: the reply was interrupted or cut off; refused: declined by the content safety rules',
  })
  status!: ChatMessageStatus;

  @ApiProperty()
  createdAt!: Date;
}

export class PaginatedChatMessagesDto {
  @ApiProperty({ type: [ChatMessageDto], description: 'Messages in chronological order' })
  items!: ChatMessageDto[];

  @ApiProperty({ nullable: true, type: String, description: 'Cursor for older messages, null on the first message' })
  nextCursor!: string | null;
}
