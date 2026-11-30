import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { bearerFor, FakeAuthModule } from '../auth/testing/fake-auth.module';
import { AllExceptionsFilter } from '../common/filters/http-exception.filter';
import { DatabaseModule } from '../database/database.module';
import { PrismaService } from '../database/prisma.service';
import { LlmService } from '../integrations/llm/llm.service';
import { AssistantModule } from './assistant.module';
import { AssistantService, ChatStreamEvent } from './assistant.service';

const USER = '3f1c2a7e-9b4d-4c11-8e2f-5a6b7c8d9e01';
const CONVERSATION_ID = 'c0000000-0000-4000-8000-000000000001';

function parseEvents(body: string): { event: string; data: unknown }[] {
  return body
    .split('\n\n')
    .filter((block) => block.startsWith('event: '))
    .map((block) => {
      const [eventLine, dataLine] = block.split('\n');
      return { event: eventLine.slice('event: '.length), data: JSON.parse(dataLine.slice('data: '.length)) };
    });
}

describe('POST /assistant/conversations/:id/messages (SSE)', () => {
  let app: INestApplication;
  const assistant = { streamReply: jest.fn() };

  const send = (body: object, { userId = USER, id = CONVERSATION_ID } = {}) =>
    request(app.getHttpServer())
      .post(`/assistant/conversations/${id}/messages`)
      .set('Authorization', userId ? bearerFor(userId) : '')
      .send(body)
      .buffer(true)
      .parse((res, callback) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => (text += chunk));
        res.on('end', () => callback(null, text));
      });

  async function* events(list: ChatStreamEvent[], error?: Error): AsyncGenerator<ChatStreamEvent> {
    for (const event of list) yield event;
    if (error) throw error;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [FakeAuthModule, DatabaseModule, AssistantModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(LlmService)
      .useValue({})
      .overrideProvider(AssistantService)
      .useValue(assistant)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('streams the reply as server-sent events', async () => {
    const userMessage = { id: 'u1', role: 'user', content: 'Hi', status: 'complete', createdAt: '2026-11-30T10:00:00.000Z' };
    const reply = { id: 'a1', role: 'assistant', content: 'Hello!', status: 'complete', createdAt: '2026-11-30T10:00:01.000Z' };
    assistant.streamReply.mockReturnValue(
      events([
        { event: 'start', data: { conversationId: CONVERSATION_ID, userMessage } },
        { event: 'delta', data: { text: 'Hel' } },
        { event: 'delta', data: { text: 'lo!' } },
        { event: 'done', data: { message: reply, truncated: false } },
      ] as unknown as ChatStreamEvent[]),
    );

    const res = await send({ content: 'Hi' }).expect(200);

    expect(res.headers['content-type']).toBe('text/event-stream; charset=utf-8');
    expect(res.headers['cache-control']).toBe('no-cache, no-transform');
    expect(parseEvents(res.body)).toEqual([
      { event: 'start', data: { conversationId: CONVERSATION_ID, userMessage } },
      { event: 'delta', data: { text: 'Hel' } },
      { event: 'delta', data: { text: 'lo!' } },
      { event: 'done', data: { message: reply, truncated: false } },
    ]);
    expect(assistant.streamReply).toHaveBeenCalledWith(USER, CONVERSATION_ID, 'Hi', expect.any(AbortSignal));
  });

  it('ends the stream with a generic error event on an unexpected failure', async () => {
    assistant.streamReply.mockReturnValue(
      events([{ event: 'start', data: { conversationId: CONVERSATION_ID } }] as unknown as ChatStreamEvent[], new Error('db down')),
    );

    const res = await send({ content: 'Hi' }).expect(200);

    expect(parseEvents(res.body)[1]).toEqual({
      event: 'error',
      data: { statusCode: 500, message: 'Something went wrong while generating the reply.' },
    });
    expect(res.body).not.toContain('db down');
  });

  describe('rejects before streaming', () => {
    it.each([
      ['an empty message -> 400', { content: '' }, {}, 400],
      ['an invalid conversation id -> 400', { content: 'Hi' }, { id: 'not-a-uuid' }, 400],
      ['a missing access token -> 401', { content: 'Hi' }, { userId: '' }, 401],
    ])('%s', async (_case, body, options, status) => {
      await send(body, options).expect(status);
      expect(assistant.streamReply).not.toHaveBeenCalled();
    });
  });
});
