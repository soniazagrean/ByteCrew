import {
  BadGatewayException,
  HttpException,
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiError,
  Content,
  FinishReason,
  GenerateContentResponse,
  GoogleGenAI,
  HarmBlockThreshold,
  HarmCategory,
  SafetySetting,
} from '@google/genai';

export type LlmMode = 'gemini' | 'mock';

export interface LlmTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmRequest {
  system: string;
  messages: LlmTurn[];
  signal?: AbortSignal;
}

export interface LlmResult {
  text: string;
  stopReason: string | null;
  refused: boolean;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export type LlmStreamEvent = { type: 'text'; text: string } | { type: 'done'; result: LlmResult };

const LLM_MODES: readonly LlmMode[] = ['gemini', 'mock'];
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_MAX_TOKENS = 8192;
const MOCK_MODEL = 'mock';
const MOCK_CHUNK_DELAY_MS = 30;

const REFUSAL_FINISH_REASONS: ReadonlySet<string> = new Set([
  FinishReason.SAFETY,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.BLOCKLIST,
  FinishReason.SPII,
]);

const BLOCKED_INPUT_MESSAGE = /blocked|prohibited|safety/i;
const INVALID_KEY_MESSAGE = /api key/i;

export const SAFETY_SETTINGS: SafetySetting[] = [
  HarmCategory.HARM_CATEGORY_HARASSMENT,
  HarmCategory.HARM_CATEGORY_HATE_SPEECH,
  HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
  HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
].map((category) => ({ category, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH }));

@Injectable()
export class LlmService implements OnModuleInit {
  private readonly logger = new Logger(LlmService.name);
  private readonly mode: LlmMode = resolveMode(process.env.LLM_MODE);
  private readonly model = process.env.LLM_MODEL?.trim() || DEFAULT_MODEL;
  private readonly maxTokens = resolveMaxTokens(process.env.LLM_MAX_TOKENS);
  private client?: GoogleGenAI;

  onModuleInit(): void {
    if (this.mode === 'mock') {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('LLM_MODE=mock is not allowed when NODE_ENV=production');
      }
      this.logger.warn('LLM_MODE=mock: the assistant returns canned replies. Use this for local development only.');
      return;
    }
    if (!apiKey()) {
      this.logger.warn('LLM_PROVIDER_API_KEY is not set: assistant requests will fail until it is configured.');
    }
  }

  async complete(request: LlmRequest): Promise<LlmResult> {
    let text = '';
    for await (const event of this.stream(request)) {
      if (event.type === 'text') {
        text += event.text;
      } else {
        return { ...event.result, text: event.result.text || text };
      }
    }
    throw new BadGatewayException('The assistant returned an incomplete response.');
  }

  stream(request: LlmRequest): AsyncGenerator<LlmStreamEvent> {
    return this.mode === 'mock' ? this.streamMock(request) : this.streamGemini(request);
  }

  private async *streamGemini(request: LlmRequest): AsyncGenerator<LlmStreamEvent> {
    let text = '';
    let last: GenerateContentResponse | undefined;
    try {
      const stream = await this.getClient().models.generateContentStream({
        model: this.model,
        contents: request.messages.map(toContent),
        config: {
          systemInstruction: request.system,
          maxOutputTokens: this.maxTokens,
          safetySettings: SAFETY_SETTINGS,
          abortSignal: request.signal,
        },
      });

      for await (const chunk of stream) {
        last = chunk;
        const delta = chunk.text;
        if (delta) {
          text += delta;
          yield { type: 'text', text: delta };
        }
      }
    } catch (error) {
      if (isBlockedInput(error)) {
        this.logger.warn('Gemini blocked the request input');
        yield { type: 'done', result: this.result('', 'refusal', last) };
        return;
      }
      throw this.toHttpException(error, request.signal);
    }

    const blockReason = last?.promptFeedback?.blockReason;
    const finishReason = last?.candidates?.[0]?.finishReason;
    if (blockReason || (finishReason && REFUSAL_FINISH_REASONS.has(finishReason))) {
      this.logger.warn(`Gemini declined a request (${blockReason ?? finishReason})`);
      yield { type: 'done', result: this.result(text, 'refusal', last) };
      return;
    }
    yield { type: 'done', result: this.result(text, toStopReason(finishReason), last) };
  }

  private result(text: string, stopReason: string | null, last?: GenerateContentResponse): LlmResult {
    const usage = last?.usageMetadata;
    return {
      text,
      stopReason,
      refused: stopReason === 'refusal',
      model: last?.modelVersion ?? this.model,
      inputTokens: usage?.promptTokenCount ?? 0,
      outputTokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
    };
  }

  private async *streamMock(request: LlmRequest): AsyncGenerator<LlmStreamEvent> {
    const lastUserTurn = [...request.messages].reverse().find((turn) => turn.role === 'user');
    const question = (lastUserTurn?.content ?? '').replace(/\s+/g, ' ').slice(0, 200);
    const reply =
      `This is a mock reply from the academic assistant (LLM_MODE=mock). ` +
      `You asked: "${question}". ` +
      `The conversation sent to the model has ${request.messages.length} message(s). ` +
      `Set LLM_MODE=gemini and LLM_PROVIDER_API_KEY to get real answers.`;

    const chunks = reply.match(/\S+\s*/g) ?? [reply];
    for (const chunk of chunks) {
      if (request.signal?.aborted) {
        throw new ServiceUnavailableException('The request was cancelled.');
      }
      await delay(MOCK_CHUNK_DELAY_MS);
      yield { type: 'text', text: chunk };
    }

    const promptChars = request.system.length + request.messages.reduce((sum, turn) => sum + turn.content.length, 0);
    yield {
      type: 'done',
      result: {
        text: reply,
        stopReason: 'end_turn',
        refused: false,
        model: MOCK_MODEL,
        inputTokens: Math.ceil(promptChars / 4),
        outputTokens: Math.ceil(reply.length / 4),
      },
    };
  }

  private getClient(): GoogleGenAI {
    const key = apiKey();
    if (!key) {
      throw new ServiceUnavailableException('The assistant is not configured yet. Please try again later.');
    }
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: key });
    }
    return this.client;
  }

  private toHttpException(error: unknown, signal?: AbortSignal): HttpException {
    if (error instanceof HttpException) {
      return error;
    }
    if (signal?.aborted) {
      return new ServiceUnavailableException('The request was cancelled.');
    }
    if (error instanceof ApiError) {
      if (error.status === 401 || error.status === 403 || (error.status === 400 && INVALID_KEY_MESSAGE.test(error.message))) {
        this.logger.error(`Gemini rejected the API key (${error.status})`);
        return new ServiceUnavailableException('The assistant is not configured correctly. Please try again later.');
      }
      if (error.status === 429) {
        this.logger.warn(`Gemini quota exceeded: ${error.message}`);
        return new ServiceUnavailableException(
          'The assistant has reached its free usage limit for now. Please try again in a few minutes.',
        );
      }
      if (error.status === 400 || error.status === 404) {
        this.logger.error(`Gemini rejected the request (${error.status}): ${error.message}`);
        return new BadGatewayException('The assistant could not process this request.');
      }
      this.logger.error(`Gemini error (${error.status}): ${error.message}`);
      return new ServiceUnavailableException('The assistant is temporarily unavailable. Please try again in a moment.');
    }
    this.logger.error(`LLM call failed: ${error instanceof Error ? error.message : String(error)}`);
    return new ServiceUnavailableException('The assistant is temporarily unavailable. Please try again in a moment.');
  }
}

function toContent(turn: LlmTurn): Content {
  return { role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: turn.content }] };
}

function toStopReason(finishReason: FinishReason | undefined): string | null {
  if (!finishReason) return null;
  if (finishReason === FinishReason.STOP) return 'end_turn';
  if (finishReason === FinishReason.MAX_TOKENS) return 'max_tokens';
  return finishReason.toLowerCase();
}

function isBlockedInput(error: unknown): boolean {
  return error instanceof ApiError && error.status === 400 && BLOCKED_INPUT_MESSAGE.test(error.message);
}

function apiKey(): string | undefined {
  return process.env.LLM_PROVIDER_API_KEY?.trim() || undefined;
}

function resolveMode(raw: string | undefined): LlmMode {
  const mode = (raw || 'gemini').trim().toLowerCase();
  if (!LLM_MODES.includes(mode as LlmMode)) {
    throw new Error(`LLM_MODE must be one of ${LLM_MODES.join(', ')}, got "${raw}"`);
  }
  return mode as LlmMode;
}

function resolveMaxTokens(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') {
    return DEFAULT_MAX_TOKENS;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`LLM_MAX_TOKENS must be a positive integer, got "${raw}"`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
