import { ChatConversation, ChatMessage } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { ChatHistoryService, HISTORY_MAX_CHARACTERS, HISTORY_MAX_MESSAGES } from './chat-history.service';

const USER = '3f1c2a7e-9b4d-4c11-8e2f-5a6b7c8d9e01';

function conversation(overrides: Partial<ChatConversation> = {}): ChatConversation {
  return {
    id: 'c0000000-0000-4000-8000-000000000001',
    userId: USER,
    title: null,
    faculty: null,
    specialization: null,
    studyYear: null,
    course: null,
    createdAt: new Date('2026-11-30T10:00:00Z'),
    updatedAt: new Date('2026-11-30T10:00:00Z'),
    ...overrides,
  };
}

function message(index: number, overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: `m0000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    conversationId: 'c0000000-0000-4000-8000-000000000001',
    role: index % 2 === 0 ? 'user' : 'assistant',
    content: `message ${index}`,
    status: 'complete',
    inputTokens: null,
    outputTokens: null,
    createdAt: new Date(Date.UTC(2026, 10, 30, 10, 0, index)),
    ...overrides,
  };
}

describe('ChatHistoryService', () => {
  const prisma = {
    $transaction: jest.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
    chatConversation: { update: jest.fn() },
    chatMessage: { create: jest.fn(), findMany: jest.fn() },
  };
  const service = new ChatHistoryService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.chatMessage.create.mockImplementation(async ({ data }) => ({ ...message(0), ...data }));
    prisma.chatConversation.update.mockResolvedValue(conversation());
  });

  describe('addUserMessage', () => {
    it('shortens a long first message for the title', async () => {
      await service.addUserMessage(conversation(), 'x'.repeat(200));

      const { title } = prisma.chatConversation.update.mock.calls[0][0].data;
      expect(title).toHaveLength(60);
      expect(title.endsWith('…')).toBe(true);
    });

    it('keeps an existing title and only bumps the activity time', async () => {
      await service.addUserMessage(conversation({ title: 'Exam prep' }), 'Next question');

      expect(prisma.chatConversation.update.mock.calls[0][0].data).toEqual({ updatedAt: expect.any(Date) });
    });
  });

  describe('getModelHistory', () => {
    const newestFirst = (messages: ChatMessage[]) => [...messages].reverse();

    it('returns the conversation oldest first', async () => {
      prisma.chatMessage.findMany.mockResolvedValue(newestFirst([message(0), message(1), message(2)]));

      await expect(service.getModelHistory('c1')).resolves.toEqual([
        { role: 'user', content: 'message 0' },
        { role: 'assistant', content: 'message 1' },
        { role: 'user', content: 'message 2' },
      ]);
      expect(prisma.chatMessage.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: HISTORY_MAX_MESSAGES, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }),
      );
    });

    it('always starts with a student message', async () => {
      prisma.chatMessage.findMany.mockResolvedValue(newestFirst([message(1), message(2)]));

      await expect(service.getModelHistory('c1')).resolves.toEqual([{ role: 'user', content: 'message 2' }]);
    });

    it('skips empty messages', async () => {
      prisma.chatMessage.findMany.mockResolvedValue(newestFirst([message(0), message(1, { content: '' }), message(2)]));

      await expect(service.getModelHistory('c1')).resolves.toHaveLength(2);
    });

    it('drops the oldest messages beyond the character budget but keeps the latest one', async () => {
      const big = 'x'.repeat(HISTORY_MAX_CHARACTERS / 2);
      prisma.chatMessage.findMany.mockResolvedValue(
        newestFirst([message(0, { content: big }), message(1, { content: big }), message(2, { content: 'latest' })]),
      );

      const turns = await service.getModelHistory('c1');

      expect(turns).toEqual([{ role: 'user', content: 'latest' }]);
    });

    it('keeps a single message even when it is larger than the budget', async () => {
      prisma.chatMessage.findMany.mockResolvedValue([message(0, { content: 'y'.repeat(HISTORY_MAX_CHARACTERS + 1) })]);

      await expect(service.getModelHistory('c1')).resolves.toHaveLength(1);
    });
  });
});
