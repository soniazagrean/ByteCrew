import { Injectable } from '@nestjs/common';
import { LlmResult, LlmService } from '../integrations/llm/llm.service';
import { REFUSAL_REPLY } from './content-safety';
import { AskQuestionDto } from './dto/ask-question.dto';
import { AssistantAnswerDto } from './dto/assistant-answer.dto';
import { AssistantRateLimiter } from './rate-limiter.service';
import { buildSystemPrompt } from './system-prompt';

@Injectable()
export class AssistantService {
  constructor(
    private readonly llm: LlmService,
    private readonly rateLimiter: AssistantRateLimiter,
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

  recordUsage(userId: string, result: Pick<LlmResult, 'inputTokens' | 'outputTokens'>): void {
    this.rateLimiter.recordTokens(userId, result.inputTokens + result.outputTokens);
  }
}
