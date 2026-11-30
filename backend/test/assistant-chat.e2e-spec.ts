import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { AssistantModule } from '../src/assistant/assistant.module';
import { bearerFor, FakeAuthModule } from '../src/auth/testing/fake-auth.module';
import { DatabaseModule } from '../src/database/database.module';
import { PrismaService } from '../src/database/prisma.service';
import { LlmRequest, LlmService, LlmStreamEvent } from '../src/integrations/llm/llm.service';

function parseEvents(body: string): { event: string; data: Record<string, unknown> }[] {
  return body
    .split('\n\n')
    .filter((block) => block.startsWith('event: '))
    .map((block) => {
      const [eventLine, dataLine] = block.split('\n');
      return { event: eventLine.slice('event: '.length), data: JSON.parse(dataLine.slice('data: '.length)) };
    });
}

describe('Assistant chat history (e2e, real database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const student = randomUUID();
  const otherStudent = randomUUID();
  const requests: LlmRequest[] = [];

  const llm = {
    async *stream(req: LlmRequest): AsyncGenerator<LlmStreamEvent> {
      requests.push(req);
      const reply = `Reply number ${requests.length}`;
      yield { type: 'text', text: 'Reply ' };
      yield { type: 'text', text: `number ${requests.length}` };
      yield {
        type: 'done',
        result: { text: reply, stopReason: 'end_turn', refused: false, model: 'test', inputTokens: 5, outputTokens: 5 },
      };
    },
  };

  const api = (userId: string) => ({
    get: (url: string) => request(app.getHttpServer()).get(url).set('Authorization', bearerFor(userId)),
    post: (url: string) => request(app.getHttpServer()).post(url).set('Authorization', bearerFor(userId)),
    delete: (url: string) => request(app.getHttpServer()).delete(url).set('Authorization', bearerFor(userId)),
  });

  const sendMessage = (userId: string, conversationId: string, content: string) =>
    api(userId)
      .post(`/assistant/conversations/${conversationId}/messages`)
      .send({ content })
      .buffer(true)
      .parse((res, callback) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => (text += chunk));
        res.on('end', () => callback(null, text));
      });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [FakeAuthModule, DatabaseModule, AssistantModule] })
      .overrideProvider(LlmService)
      .useValue(llm)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.chatConversation.deleteMany({ where: { userId: { in: [student, otherStudent] } } });
    await app.close();
  });

  it('persists a conversation, streams replies and replays the history to the model', async () => {
    const created = await api(student)
      .post('/assistant/conversations')
      .send({ context: { faculty: 'FMI', specialization: 'Informatica', studyYear: 2, course: 'Grafuri' } })
      .expect(201);
    const conversationId = created.body.id as string;
    expect(created.body).toMatchObject({
      title: null,
      context: { faculty: 'FMI', specialization: 'Informatica', studyYear: 2, course: 'Grafuri' },
    });

    const first = await sendMessage(student, conversationId, 'What is BFS?').expect(200);
    const firstEvents = parseEvents(first.body);
    expect(firstEvents.map((event) => event.event)).toEqual(['start', 'delta', 'delta', 'done']);
    expect(firstEvents[3].data).toMatchObject({ message: { role: 'assistant', content: 'Reply number 1', status: 'complete' } });

    await sendMessage(student, conversationId, 'And DFS?').expect(200);

    expect(requests[1].messages).toEqual([
      { role: 'user', content: 'What is BFS?' },
      { role: 'assistant', content: 'Reply number 1' },
      { role: 'user', content: 'And DFS?' },
    ]);
    expect(requests[1].system).toContain('Course: Grafuri');

    const messages = await api(student).get(`/assistant/conversations/${conversationId}/messages`).expect(200);
    expect(messages.body.items.map((m: { role: string; content: string }) => `${m.role}: ${m.content}`)).toEqual([
      'user: What is BFS?',
      'assistant: Reply number 1',
      'user: And DFS?',
      'assistant: Reply number 2',
    ]);
    expect(messages.body.nextCursor).toBeNull();

    const olderPage = await api(student).get(`/assistant/conversations/${conversationId}/messages?limit=3`).expect(200);
    expect(olderPage.body.items).toHaveLength(3);
    const oldest = await api(student)
      .get(`/assistant/conversations/${conversationId}/messages?limit=3&cursor=${olderPage.body.nextCursor}`)
      .expect(200);
    expect(oldest.body.items.map((m: { content: string }) => m.content)).toEqual(['What is BFS?']);

    const list = await api(student).get('/assistant/conversations').expect(200);
    expect(list.body.items).toEqual([expect.objectContaining({ id: conversationId, title: 'What is BFS?' })]);
  });

  it('keeps conversations private to their owner', async () => {
    const created = await api(student).post('/assistant/conversations').send({ title: 'Private' }).expect(201);
    const conversationId = created.body.id as string;

    await api(otherStudent).get(`/assistant/conversations/${conversationId}`).expect(404);
    await api(otherStudent).get(`/assistant/conversations/${conversationId}/messages`).expect(404);
    await sendMessage(otherStudent, conversationId, 'Let me in').expect(404);
    await api(otherStudent).delete(`/assistant/conversations/${conversationId}`).expect(404);
    const otherList = await api(otherStudent).get('/assistant/conversations').expect(200);
    expect(otherList.body.items).toEqual([]);

    await api(student).get(`/assistant/conversations/${conversationId}`).expect(200);
  });

  it('deletes a conversation together with its messages', async () => {
    const created = await api(student).post('/assistant/conversations').send({}).expect(201);
    const conversationId = created.body.id as string;
    await sendMessage(student, conversationId, 'Hello').expect(200);
    expect(await prisma.chatMessage.count({ where: { conversationId } })).toBe(2);

    await api(student).delete(`/assistant/conversations/${conversationId}`).expect(204);

    expect(await prisma.chatMessage.count({ where: { conversationId } })).toBe(0);
    await api(student).get(`/assistant/conversations/${conversationId}`).expect(404);
  });
});
