import { Injectable, NotFoundException } from '@nestjs/common';
import { ChatConversation, ChatMessage, ChatMessageStatus, ChatRole } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { LlmTurn } from '../integrations/llm/llm.service';
import { ChatMessageDto, PaginatedChatMessagesDto } from './dto/chat-message.dto';
import { ConversationDto, PaginatedConversationsDto } from './dto/conversation.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { PageQueryDto } from './dto/page-query.dto';

export const HISTORY_MAX_MESSAGES = 20;
export const HISTORY_MAX_CHARACTERS = 60_000;
const TITLE_MAX_LENGTH = 60;

export interface AssistantMessageInput {
  content: string;
  status: ChatMessageStatus;
  inputTokens?: number;
  outputTokens?: number;
}

export function toConversationDto(conversation: ChatConversation): ConversationDto {
  return {
    id: conversation.id,
    title: conversation.title,
    context: {
      faculty: conversation.faculty,
      specialization: conversation.specialization,
      studyYear: conversation.studyYear,
      course: conversation.course,
    },
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

export function toChatMessageDto(message: ChatMessage): ChatMessageDto {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    status: message.status,
    createdAt: message.createdAt,
  };
}

@Injectable()
export class ChatHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async createConversation(userId: string, dto: CreateConversationDto): Promise<ChatConversation> {
    return this.prisma.chatConversation.create({
      data: {
        userId,
        title: dto.title || null,
        faculty: dto.context?.faculty || null,
        specialization: dto.context?.specialization || null,
        studyYear: dto.context?.studyYear ?? null,
        course: dto.context?.course || null,
      },
    });
  }

  async listConversations(userId: string, query: PageQueryDto): Promise<PaginatedConversationsDto> {
    const limit = query.limit ?? 20;
    const rows = await this.prisma.chatConversation.findMany({
      where: { userId },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(query.cursor && { cursor: { id: query.cursor }, skip: 1 }),
    });
    const items = rows.slice(0, limit);
    return {
      items: items.map(toConversationDto),
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async getConversation(userId: string, conversationId: string): Promise<ChatConversation> {
    const conversation = await this.prisma.chatConversation.findFirst({ where: { id: conversationId, userId } });
    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }
    return conversation;
  }

  async deleteConversation(userId: string, conversationId: string): Promise<void> {
    const { count } = await this.prisma.chatConversation.deleteMany({ where: { id: conversationId, userId } });
    if (count === 0) {
      throw new NotFoundException('Conversation not found.');
    }
  }

  async listMessages(userId: string, conversationId: string, query: PageQueryDto): Promise<PaginatedChatMessagesDto> {
    await this.getConversation(userId, conversationId);
    const limit = query.limit ?? 20;
    const rows = await this.prisma.chatMessage.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(query.cursor && { cursor: { id: query.cursor }, skip: 1 }),
    });
    const oldestFirst = rows.slice(0, limit).reverse();
    return {
      items: oldestFirst.map(toChatMessageDto),
      nextCursor: rows.length > limit ? oldestFirst[0].id : null,
    };
  }

  async addUserMessage(conversation: ChatConversation, content: string): Promise<ChatMessage> {
    const [message] = await this.prisma.$transaction([
      this.prisma.chatMessage.create({
        data: { conversationId: conversation.id, role: ChatRole.user, content },
      }),
      this.prisma.chatConversation.update({
        where: { id: conversation.id },
        data: conversation.title ? { updatedAt: new Date() } : { title: makeTitle(content) },
      }),
    ]);
    return message;
  }

  async addAssistantMessage(conversationId: string, input: AssistantMessageInput): Promise<ChatMessage> {
    const [message] = await this.prisma.$transaction([
      this.prisma.chatMessage.create({
        data: {
          conversationId,
          role: ChatRole.assistant,
          content: input.content,
          status: input.status,
          inputTokens: input.inputTokens ?? null,
          outputTokens: input.outputTokens ?? null,
        },
      }),
      this.prisma.chatConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
    ]);
    return message;
  }

  async getModelHistory(conversationId: string): Promise<LlmTurn[]> {
    const recent = await this.prisma.chatMessage.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: HISTORY_MAX_MESSAGES,
    });

    const turns: LlmTurn[] = [];
    let characters = 0;
    for (const message of recent) {
      if (!message.content) continue;
      characters += message.content.length;
      if (characters > HISTORY_MAX_CHARACTERS && turns.length > 0) break;
      turns.unshift({ role: message.role, content: message.content });
    }
    while (turns.length > 0 && turns[0].role !== ChatRole.user) {
      turns.shift();
    }
    return turns;
  }
}

function makeTitle(content: string): string {
  const singleLine = content.replace(/\s+/g, ' ').trim();
  return singleLine.length <= TITLE_MAX_LENGTH
    ? singleLine
    : `${singleLine.slice(0, TITLE_MAX_LENGTH - 1).trimEnd()}…`;
}
