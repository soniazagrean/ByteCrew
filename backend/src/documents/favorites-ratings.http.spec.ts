import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import {
  DocumentReportReason,
  DocumentReportStatus,
  DocumentStatus,
  UserRole,
} from '@prisma/client';
import * as request from 'supertest';
import { AuthModule } from '../auth/auth.module';
import { TokensService } from '../auth/tokens.service';
import { AllExceptionsFilter } from '../common/filters/http-exception.filter';
import { DatabaseModule } from '../database/database.module';
import { PrismaService } from '../database/prisma.service';
import { DocumentsModule } from './documents.module';

describe('Document Favorites, Ratings & Reports (HTTP)', () => {
  let app: INestApplication;
  let tokensService: TokensService;
  const docId = '11111111-1111-1111-1111-111111111111';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mockPrisma: Record<string, any> = {
    user: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id === '22222222-2222-2222-2222-222222222222'
            ? {
                id: where.id,
                email: 'student@stud.ubbcluj.ro',
                role: UserRole.student,
                bannedAt: null,
              }
            : null,
        ),
      ),
    },
    refreshToken: {
      create: jest.fn().mockResolvedValue({}),
    },
    document: {
      findUnique: jest.fn().mockResolvedValue({ id: docId, status: DocumentStatus.visible }),
      update: jest.fn().mockResolvedValue({}),
    },
    documentFavorite: {
      upsert: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    documentRating: {
      upsert: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      aggregate: jest.fn().mockResolvedValue({ _avg: { score: 4 }, _count: { score: 1 } }),
      findUnique: jest.fn().mockResolvedValue({ score: 4 }),
    },
    documentReport: {
      create: jest.fn().mockResolvedValue({
        id: '33333333-3333-3333-3333-333333333333',
        documentId: docId,
        reason: DocumentReportReason.spam,
        details: null,
        status: DocumentReportStatus.open,
        createdAt: new Date('2026-12-01T19:00:00.000Z'),
      }),
    },
    $transaction: jest.fn((cb: (tx: Record<string, unknown>) => Promise<unknown>) =>
      cb(mockPrisma),
    ),
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgresql://app:app@localhost:5433/studentapp';
    process.env.JWT_ACCESS_SECRET = 'test_access_secret_at_least_32_chars_long';
    process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_at_least_32_chars_long';

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        DatabaseModule,
        AuthModule,
        DocumentsModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    tokensService = moduleRef.get(TokensService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  async function studentToken(): Promise<string> {
    const tokens = await tokensService.issueTokens({
      id: '22222222-2222-2222-2222-222222222222',
      email: 'student@stud.ubbcluj.ro',
      role: UserRole.student,
    });
    return tokens.accessToken;
  }

  it('401: requires authentication for favoriting, rating, and reporting', async () => {
    await request(app.getHttpServer()).post(`/documents/${docId}/favorite`).expect(401);
    await request(app.getHttpServer()).put(`/documents/${docId}/rating`).send({ score: 5 }).expect(401);
    await request(app.getHttpServer())
      .post(`/documents/${docId}/report`)
      .send({ reason: 'spam' })
      .expect(401);
  });

  it('200: adds and removes a favorite', async () => {
    const token = await studentToken();

    const addRes = await request(app.getHttpServer())
      .post(`/documents/${docId}/favorite`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(addRes.body).toEqual({ documentId: docId, favorited: true });

    const delRes = await request(app.getHttpServer())
      .delete(`/documents/${docId}/favorite`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(delRes.body).toEqual({ documentId: docId, favorited: false });
  });

  it('200 / 400: accepts valid 1-5 rating and rejects out-of-range scores', async () => {
    const token = await studentToken();

    await request(app.getHttpServer())
      .put(`/documents/${docId}/rating`)
      .set('Authorization', `Bearer ${token}`)
      .send({ score: 6 })
      .expect(400);

    await request(app.getHttpServer())
      .put(`/documents/${docId}/rating`)
      .set('Authorization', `Bearer ${token}`)
      .send({ score: 0 })
      .expect(400);

    const res = await request(app.getHttpServer())
      .put(`/documents/${docId}/rating`)
      .set('Authorization', `Bearer ${token}`)
      .send({ score: 4 })
      .expect(200);

    expect(res.body).toEqual({
      documentId: docId,
      averageScore: 4,
      ratingsCount: 1,
      userScore: 4,
    });
  });

  it('201 / 400: creates a report and rejects invalid report reasons', async () => {
    const token = await studentToken();

    await request(app.getHttpServer())
      .post(`/documents/${docId}/report`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'invalid_reason' })
      .expect(400);

    const res = await request(app.getHttpServer())
      .post(`/documents/${docId}/report`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'spam' })
      .expect(201);

    expect(res.body).toMatchObject({
      documentId: docId,
      reason: 'spam',
      status: 'open',
    });
  });
});