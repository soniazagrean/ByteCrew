import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { ChatConversation } from '@prisma/client';
import { LlmResult, LlmService, LlmStreamEvent } from '../integrations/llm/llm.service';
import { AssistantService, ChatStreamEvent } from './assistant.service';
import { ChatHistoryService } from './chat-history.service';
import { REFUSAL_REPLY } from './content-safety';
import { AssistantRateLimiter } from './rate-limiter.service';

const USER = '3f1c2a7e-9b4d-4c11-8e2f-5a6b7c8d9e01';
const CONVERSATION_ID = 'c0000000-0000-4000-8000-000000000001';

const result = (overrides: Partial<LlmResult> = {}): LlmResult => ({
  text: 'An answer',
  stopReason: 'end_turn',
  refused: false,
  model: 'gemini-3.5-flash-lite',
  inputTokens: 120,
  outputTokens: 30,
  ...overrides,
});

const conversation: ChatConversation = {
  id: CONVERSATION_ID,
  userId: USER,
  title: 'Graphs',
  faculty: 'FMI',
  specialization: 'Informatica',
  studyYear: 2,
  course: 'Algoritmica grafelor',
  createdAt: new Date(),
  updatedAt: new Date(),
};

async function* llmEvents(texts: string[], final: LlmResult | Error): AsyncGenerator<LlmStreamEvent> {
  for (const text of texts) {
    yield { type: 'text', text };
  }
  if (final instanceof Error) {
    throw final;
  }
  yield { type: 'done', result: final };
}

async function collect(stream: AsyncGenerator<ChatStreamEvent>): Promise<ChatStreamEvent[]> {
  const events: ChatStreamEvent[] = [];
  for await (const event of stream) events.push(event);
  return events;
}

describe('AssistantService', () => {
  const llm = { complete: jest.fn(), stream: jest.fn() };
  const rateLimiter = { recordTokens: jest.fn() };
  const history = {
    getConversation: jest.fn(),
    addUserMessage: jest.fn(),
    addAssistantMessage: jest.fn(),
    getModelHistory: jest.fn(),
  };
  let service: AssistantService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AssistantService(
      llm as unknown as LlmService,
      rateLimiter as unknown as AssistantRateLimiter,
      history as unknown as ChatHistoryService,
    );
    llm.complete.mockResolvedValue(result());
    history.getConversation.mockResolvedValue(conversation);
    history.addUserMessage.mockImplementation(async (_conversation, content) => ({
      id: 'user-message',
      role: 'user',
      content,
      status: 'complete',
      createdAt: new Date('2026-11-30T10:00:00Z'),
    }));
    history.addAssistantMessage.mockImplementation(async (_id, input) => ({
      id: 'assistant-message',
      role: 'assistant',
      content: input.content,
      status: input.status,
      createdAt: new Date('2026-11-30T10:00:05Z'),
    }));
    history.getModelHistory.mockResolvedValue([{ role: 'user', content: 'What is BFS?' }]);
  });

  describe('ask', () => {
    it('returns the answer and counts the tokens against the student daily budget', async () => {
      await expect(service.ask(USER, { question: 'What is a heap?' })).resolves.toEqual({
        answer: 'An answer',
        refused: false,
        truncated: false,
      });
      expect(rateLimiter.recordTokens).toHaveBeenCalledWith(USER, 150);
    });

    it('flags a reply cut off by the length limit', async () => {
      llm.complete.mockResolvedValue(result({ stopReason: 'max_tokens' }));

      await expect(service.ask(USER, { question: 'Explain everything' })).resolves.toMatchObject({ truncated: true });
    });
  });

  describe('streamReply', () => {
    it('saves the student message, streams the reply and saves it', async () => {
      llm.stream.mockReturnValue(llmEvents(['BFS ', 'visits ', 'level by level.'], result({ text: 'BFS visits level by level.' })));

      const events = await collect(service.streamReply(USER, CONVERSATION_ID, 'What is BFS?'));

      expect(events.map((event) => event.event)).toEqual(['start', 'delta', 'delta', 'delta', 'done']);
      expect(events[0].data).toMatchObject({ conversationId: CONVERSATION_ID, userMessage: { role: 'user', content: 'What is BFS?' } });
      expect(events[1].data).toEqual({ text: 'BFS ' });
      expect(events[4].data).toMatchObject({
        message: { id: 'assistant-message', role: 'assistant', content: 'BFS visits level by level.', status: 'complete' },
        truncated: false,
      });
      expect(history.addAssistantMessage).toHaveBeenCalledWith(CONVERSATION_ID, {
        content: 'BFS visits level by level.',
        status: 'complete',
        inputTokens: 120,
        outputTokens: 30,
      });
      expect(rateLimiter.recordTokens).toHaveBeenCalledWith(USER, 150);
    });

    it('sends the stored history and the conversation context to the model', async () => {
      const turns = [
        { role: 'user', content: 'What is BFS?' },
        { role: 'assistant', content: 'A traversal.' },
        { role: 'user', content: 'And DFS?' },
      ];
      history.getModelHistory.mockResolvedValue(turns);
      llm.stream.mockReturnValue(llmEvents([], result()));
      const controller = new AbortController();

      await collect(service.streamReply(USER, CONVERSATION_ID, 'And DFS?', controller.signal));

      const [{ system, messages, signal }] = llm.stream.mock.calls[0];
      expect(messages).toEqual(turns);
      expect(signal).toBe(controller.signal);
      expect(system).toContain('Specialization: Informatica');
      expect(system).toContain('Course: Algoritmica grafelor');
    });

    it.each([
      ['a declined reply is saved as the standard refusal', result({ refused: true, stopReason: 'refusal' }), REFUSAL_REPLY, 'refused', false],
      ['a reply cut off by the length limit is saved as incomplete', result({ stopReason: 'max_tokens', text: 'Long' }), 'Long', 'incomplete', true],
    ])('%s', async (_case, final, content, status, truncated) => {
      llm.stream.mockReturnValue(llmEvents(['Partial'], final));

      const events = await collect(service.streamReply(USER, CONVERSATION_ID, 'Question'));

      expect(events[events.length - 1]).toMatchObject({ event: 'done', data: { message: { content, status }, truncated } });
    });

    it('keeps the partial reply and reports the error when the provider fails mid-stream', async () => {
      llm.stream.mockReturnValue(llmEvents(['Half an ', 'answer'], new ServiceUnavailableException('Provider down')));

      const events = await collect(service.streamReply(USER, CONVERSATION_ID, 'What is BFS?'));

      expect(events.map((event) => event.event)).toEqual(['start', 'delta', 'delta', 'error']);
      expect(events[3].data).toMatchObject({
        statusCode: 503,
        message: 'Provider down',
        partialMessage: { content: 'Half an answer', status: 'incomplete' },
      });
    });

    it('reports an error without saving anything when no text arrived', async () => {
      llm.stream.mockReturnValue(llmEvents([], new Error('socket hang up')));

      const events = await collect(service.streamReply(USER, CONVERSATION_ID, 'What is BFS?'));

      expect(events[events.length - 1]).toEqual({
        event: 'error',
        data: { statusCode: 503, message: 'The assistant is temporarily unavailable. Please try again in a moment.' },
      });
      expect(history.addAssistantMessage).not.toHaveBeenCalled();
    });

    it('allows only one reply at a time per conversation and releases the lock afterwards', async () => {
      llm.stream.mockReturnValue(llmEvents(['a'], result()));
      const first = service.streamReply(USER, CONVERSATION_ID, 'First');
      await first.next();

      await expect(service.streamReply(USER, CONVERSATION_ID, 'Second').next()).rejects.toBeInstanceOf(ConflictException);
      expect(history.addUserMessage).toHaveBeenCalledTimes(1);

      await first.return(undefined);
      llm.stream.mockReturnValue(llmEvents(['b'], result()));
      await expect(collect(service.streamReply(USER, CONVERSATION_ID, 'Third'))).resolves.toHaveLength(3);
    });
  });
});
