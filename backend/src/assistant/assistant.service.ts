import { ConflictException, HttpException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ChatConversation, ChatMessageStatus } from '@prisma/client';
import { LlmResult, LlmService } from '../integrations/llm/llm.service';
import { AssistantMessageInput, ChatHistoryService, toChatMessageDto } from './chat-history.service';
import { REFUSAL_REPLY } from './content-safety';
import { AskQuestionDto } from './dto/ask-question.dto';
import { AssistantAnswerDto } from './dto/assistant-answer.dto';
import { ChatMessageDto } from './dto/chat-message.dto';
import { AssistantRateLimiter } from './rate-limiter.service';
import { buildSystemPrompt } from './system-prompt';

export type ChatStreamEvent =
  | { event: 'start'; data: { conversationId: string; userMessage: ChatMessageDto } }
  | { event: 'delta'; data: { text: string } }
  | { event: 'done'; data: { message: ChatMessageDto; truncated: boolean } }
  | { event: 'error'; data: { statusCode: number; message: string; partialMessage?: ChatMessageDto } };

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);
  private readonly activeConversations = new Set<string>();

  constructor(
    private readonly llm: LlmService,
    private readonly rateLimiter: AssistantRateLimiter,
    private readonly history: ChatHistoryService,
  ) {}

  async ask(userId: string, dto: AskQuestionDto): Promise<AssistantAnswerDto> {
    const result = await this.llm.complete({
      system: buildSystemPrompt(dto.context),
      messages: [{ role: 'user', content: dto.question }],
    });
    this.recordUsage(userId, result);

    if (result.refused) {
      return { answer: REFUSAL_REPLY, refused: true, truncated: false };
    }
    return { answer: result.text, refused: false, truncated: result.stopReason === 'max_tokens' };
  }

  async *streamReply(
    userId: string,
    conversationId: string,
    content: string,
    signal?: AbortSignal,
  ): AsyncGenerator<ChatStreamEvent> {
    const conversation = await this.history.getConversation(userId, conversationId);
    if (this.activeConversations.has(conversation.id)) {
      throw new ConflictException('The assistant is still answering the previous message in this conversation.');
    }

    this.activeConversations.add(conversation.id);
    try {
      const userMessage = await this.history.addUserMessage(conversation, content);
      const turns = await this.history.getModelHistory(conversation.id);
      yield { event: 'start', data: { conversationId: conversation.id, userMessage: toChatMessageDto(userMessage) } };

      let text = '';
      try {
        for await (const event of this.llm.stream({ system: systemPromptFor(conversation), messages: turns, signal })) {
          if (event.type === 'text') {
            text += event.text;
            yield { event: 'delta', data: { text: event.text } };
            continue;
          }
          this.recordUsage(userId, event.result);
          const saved = await this.history.addAssistantMessage(conversation.id, toAssistantMessage(event.result, text));
          yield {
            event: 'done',
            data: { message: toChatMessageDto(saved), truncated: event.result.stopReason === 'max_tokens' },
          };
        }
      } catch (error) {
        yield await this.failReply(conversation.id, text, error);
      }
    } finally {
      this.activeConversations.delete(conversation.id);
    }
  }

  recordUsage(userId: string, result: Pick<LlmResult, 'inputTokens' | 'outputTokens'>): void {
    this.rateLimiter.recordTokens(userId, result.inputTokens + result.outputTokens);
  }

  private async failReply(conversationId: string, partialText: string, error: unknown): Promise<ChatStreamEvent> {
    const httpError =
      error instanceof HttpException
        ? error
        : new ServiceUnavailableException('The assistant is temporarily unavailable. Please try again in a moment.');
    if (!(error instanceof HttpException)) {
      this.logger.error(`Assistant reply failed: ${error instanceof Error ? error.message : String(error)}`);
    }

    let partialMessage: ChatMessageDto | undefined;
    if (partialText.trim()) {
      try {
        const saved = await this.history.addAssistantMessage(conversationId, {
          content: partialText,
          status: ChatMessageStatus.incomplete,
        });
        partialMessage = toChatMessageDto(saved);
      } catch (saveError) {
        this.logger.error(
          `Could not save a partial reply: ${saveError instanceof Error ? saveError.message : String(saveError)}`,
        );
      }
    }

    return {
      event: 'error',
      data: { statusCode: httpError.getStatus(), message: httpError.message, ...(partialMessage && { partialMessage }) },
    };
  }
}

function systemPromptFor(conversation: ChatConversation): string {
  return buildSystemPrompt({
    faculty: conversation.faculty,
    specialization: conversation.specialization,
    studyYear: conversation.studyYear,
    course: conversation.course,
  });
}

function toAssistantMessage(result: LlmResult, streamedText: string): AssistantMessageInput {
  const usage = { inputTokens: result.inputTokens, outputTokens: result.outputTokens };
  if (result.refused) {
    return { content: REFUSAL_REPLY, status: ChatMessageStatus.refused, ...usage };
  }
  return {
    content: result.text || streamedText,
    status: result.stopReason === 'max_tokens' ? ChatMessageStatus.incomplete : ChatMessageStatus.complete,
    ...usage,
  };
}
