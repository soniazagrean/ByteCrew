import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { ApiError } from '@google/genai';
import { LlmRequest, LlmService, LlmStreamEvent, SAFETY_SETTINGS } from './llm.service';

const mockGenerateContentStream = jest.fn();
const mockConstructor = jest.fn();

jest.mock('@google/genai', () => {
  const actual = jest.requireActual('@google/genai');
  return {
    ...actual,
    GoogleGenAI: jest.fn().mockImplementation((options: unknown) => {
      mockConstructor(options);
      return { models: { generateContentStream: mockGenerateContentStream } };
    }),
  };
});

const ENV_KEYS = ['LLM_MODE', 'LLM_MODEL', 'LLM_MAX_TOKENS', 'LLM_PROVIDER_API_KEY', 'NODE_ENV'] as const;

const request: LlmRequest = {
  system: 'system prompt',
  messages: [
    { role: 'user', content: 'What is a graph?' },
    { role: 'assistant', content: 'A set of vertices and edges.' },
    { role: 'user', content: 'And a tree?' },
  ],
};

interface FakeChunk {
  text?: string;
  candidates?: { finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
  modelVersion?: string;
}

function chunks(texts: string[], final: Partial<FakeChunk> = {}): FakeChunk[] {
  const list: FakeChunk[] = texts.map((text) => ({ text }));
  const last = list[list.length - 1] ?? {};
  list[list.length - 1 < 0 ? 0 : list.length - 1] = {
    ...last,
    candidates: [{ finishReason: 'STOP' }],
    usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 30, thoughtsTokenCount: 10 },
    modelVersion: 'gemini-3.5-flash-lite',
    ...final,
  };
  return list;
}

function streamOf(list: FakeChunk[], error?: unknown) {
  return Promise.resolve(
    (async function* () {
      yield* list;
      if (error) throw error;
    })(),
  );
}

async function collect(stream: AsyncGenerator<LlmStreamEvent>): Promise<LlmStreamEvent[]> {
  const events: LlmStreamEvent[] = [];
  for await (const event of stream) events.push(event);
  return events;
}

describe('LlmService', () => {
  const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

  beforeEach(() => {
    jest.clearAllMocks();
    for (const key of ENV_KEYS) delete process.env[key];
    process.env.LLM_PROVIDER_API_KEY = 'test-key';
  });

  afterAll(() => {
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }
  });

  describe('gemini mode (default)', () => {
    it('streams text chunks and then the final result', async () => {
      mockGenerateContentStream.mockReturnValue(streamOf(chunks(['A tree ', 'is a connected ', 'acyclic graph.'])));

      const events = await collect(new LlmService().stream(request));

      expect(events.slice(0, 3)).toEqual([
        { type: 'text', text: 'A tree ' },
        { type: 'text', text: 'is a connected ' },
        { type: 'text', text: 'acyclic graph.' },
      ]);
      expect(events[3]).toEqual({
        type: 'done',
        result: {
          text: 'A tree is a connected acyclic graph.',
          stopReason: 'end_turn',
          refused: false,
          model: 'gemini-3.5-flash-lite',
          inputTokens: 120,
          outputTokens: 40,
        },
      });
    });

    it('sends the system prompt, the conversation with Gemini roles, the token limit and the safety settings', async () => {
      mockGenerateContentStream.mockReturnValue(streamOf(chunks(['ok'])));
      const controller = new AbortController();

      await collect(new LlmService().stream({ ...request, signal: controller.signal }));

      expect(mockConstructor).toHaveBeenCalledWith({ apiKey: 'test-key' });
      expect(mockGenerateContentStream).toHaveBeenCalledWith({
        model: 'gemini-3.5-flash-lite',
        contents: [
          { role: 'user', parts: [{ text: 'What is a graph?' }] },
          { role: 'model', parts: [{ text: 'A set of vertices and edges.' }] },
          { role: 'user', parts: [{ text: 'And a tree?' }] },
        ],
        config: {
          systemInstruction: 'system prompt',
          maxOutputTokens: 8192,
          safetySettings: SAFETY_SETTINGS,
          abortSignal: controller.signal,
        },
      });
    });

    it('flags a reply cut off by the token limit', async () => {
      mockGenerateContentStream.mockReturnValue(streamOf(chunks(['Hello ', 'there'], { candidates: [{ finishReason: 'MAX_TOKENS' }] })));

      await expect(new LlmService().complete(request)).resolves.toMatchObject({
        text: 'Hello there',
        stopReason: 'max_tokens',
        refused: false,
      });
    });

    describe('marks a declined request as refused', () => {
      it.each([
        ['a blocked prompt', { promptFeedback: { blockReason: 'SAFETY' }, candidates: [] }],
        ['a reply stopped for safety', { candidates: [{ finishReason: 'SAFETY' }] }],
      ])('%s', async (_case, final) => {
        mockGenerateContentStream.mockReturnValue(streamOf(chunks(['Partial'], final)));

        await expect(new LlmService().complete(request)).resolves.toMatchObject({ refused: true, stopReason: 'refusal' });
      });

      it('an input rejected with a 400 "blocked" error', async () => {
        mockGenerateContentStream.mockRejectedValue(new ApiError({ message: 'Input blocked: safety', status: 400 }));

        await expect(new LlmService().complete(request)).resolves.toMatchObject({ refused: true, text: '' });
      });
    });

    describe('maps provider failures', () => {
      it.each([
        ['an invalid API key -> 503', new ApiError({ message: 'API key not valid. Please pass a valid API key.', status: 400 }), ServiceUnavailableException],
        ['a rejected request -> 502', new ApiError({ message: 'Request contains an invalid argument.', status: 400 }), BadGatewayException],
        ['a forbidden key -> 503', new ApiError({ message: 'denied', status: 403 }), ServiceUnavailableException],
        ['the free quota is used up -> 503', new ApiError({ message: 'RESOURCE_EXHAUSTED', status: 429 }), ServiceUnavailableException],
        ['a provider outage -> 503', new ApiError({ message: 'boom', status: 500 }), ServiceUnavailableException],
        ['an unknown model -> 502', new ApiError({ message: 'model not found', status: 404 }), BadGatewayException],
        ['a network error -> 503', new TypeError('fetch failed'), ServiceUnavailableException],
      ])('%s', async (_case, error, expected) => {
        mockGenerateContentStream.mockRejectedValue(error);

        await expect(new LlmService().complete(request)).rejects.toBeInstanceOf(expected);
      });

      it('explains that the free quota is used up', async () => {
        mockGenerateContentStream.mockRejectedValue(new ApiError({ message: 'RESOURCE_EXHAUSTED', status: 429 }));

        await expect(new LlmService().complete(request)).rejects.toThrow(/free usage limit/);
      });

      it('fails mid-stream with the mapped error', async () => {
        mockGenerateContentStream.mockReturnValue(streamOf([{ text: 'Half' }], new ApiError({ message: 'boom', status: 500 })));
        const stream = new LlmService().stream(request);

        await expect(stream.next()).resolves.toEqual({ done: false, value: { type: 'text', text: 'Half' } });
        await expect(stream.next()).rejects.toBeInstanceOf(ServiceUnavailableException);
      });

      it('reports a cancelled request', async () => {
        const controller = new AbortController();
        controller.abort();
        mockGenerateContentStream.mockRejectedValue(new Error('This operation was aborted'));

        await expect(new LlmService().complete({ ...request, signal: controller.signal })).rejects.toThrow('cancelled');
      });

      it('reports 503 without calling Gemini when no API key is configured', async () => {
        delete process.env.LLM_PROVIDER_API_KEY;

        await expect(new LlmService().complete(request)).rejects.toThrow('not configured');
        expect(mockConstructor).not.toHaveBeenCalled();
      });
    });
  });

  describe('mock mode', () => {
    beforeEach(() => {
      process.env.LLM_MODE = 'mock';
    });

    it('streams a canned reply without calling Gemini', async () => {
      const events = await collect(new LlmService().stream(request));

      const text = events.filter((event) => event.type === 'text').map((event) => (event as { text: string }).text);
      expect(text.length).toBeGreaterThan(5);
      expect(text.join('')).toContain('You asked: "And a tree?"');
      expect(text.join('')).toContain('3 message(s)');
      expect(events[events.length - 1]).toMatchObject({ type: 'done', result: { refused: false, model: 'mock' } });
      expect(mockConstructor).not.toHaveBeenCalled();
      expect(mockGenerateContentStream).not.toHaveBeenCalled();
    });

    it('refuses to start in production', () => {
      process.env.NODE_ENV = 'production';

      expect(() => new LlmService().onModuleInit()).toThrow(/not allowed/);
    });
  });

  describe('configuration', () => {
    it.each([
      ['LLM_MODE', 'openai', /LLM_MODE/],
      ['LLM_MAX_TOKENS', '-5', /LLM_MAX_TOKENS/],
      ['LLM_MAX_TOKENS', 'lots', /LLM_MAX_TOKENS/],
    ])('rejects %s=%s at startup', (key, value, message) => {
      process.env[key] = value;

      expect(() => new LlmService()).toThrow(message);
    });
  });
});
