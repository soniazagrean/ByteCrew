import { LlmResult, LlmService } from '../integrations/llm/llm.service';
import { AssistantService } from './assistant.service';
import { AssistantRateLimiter } from './rate-limiter.service';

describe('AssistantService', () => {
  const llm = { complete: jest.fn() };
  const rateLimiter = { recordTokens: jest.fn() };
  const service = new AssistantService(llm as unknown as LlmService, rateLimiter as unknown as AssistantRateLimiter);
  const userId = '3f1c2a7e-9b4d-4c11-8e2f-5a6b7c8d9e01';

  const result = (overrides: Partial<LlmResult> = {}): LlmResult => ({
    text: 'An answer',
    stopReason: 'end_turn',
    refused: false,
    model: 'gemini-3.5-flash-lite',
    inputTokens: 120,
    outputTokens: 30,
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('ask', () => {
    it('returns the answer and counts the tokens against the student daily budget', async () => {
      llm.complete.mockResolvedValue(result());

      await expect(service.ask(userId, { question: 'What is a heap?' })).resolves.toEqual({
        answer: 'An answer',
        refused: false,
        truncated: false,
      });
      expect(rateLimiter.recordTokens).toHaveBeenCalledWith(userId, 150);
    });

    it('flags a reply cut off by the length limit', async () => {
      llm.complete.mockResolvedValue(result({ stopReason: 'max_tokens' }));

      await expect(service.ask(userId, { question: 'Explain everything' })).resolves.toMatchObject({ truncated: true });
    });
  });
});
