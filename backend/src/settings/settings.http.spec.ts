import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AppLanguage, AppTheme, UserRole, UserSettings } from '@prisma/client';
import * as request from 'supertest';
import { AuthModule } from '../auth/auth.module';
import { TokensService } from '../auth/tokens.service';
import { AllExceptionsFilter } from '../common/filters/http-exception.filter';
import { DatabaseModule } from '../database/database.module';
import { PrismaService } from '../database/prisma.service';
import { SettingsModule } from './settings.module';

describe('Settings (HTTP)', () => {
  let app: INestApplication;
  let tokensService: TokensService;
  const store = new Map<string, UserSettings>();

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgresql://app:app@localhost:5433/studentapp';
    process.env.JWT_ACCESS_SECRET = 'test_access_secret_at_least_32_chars_long';
    process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_at_least_32_chars_long';

    const mockPrisma = {
      user: {
        findUnique: jest.fn(({ where }: { where: { id: string } }) =>
          Promise.resolve(
            /^settings-user-[123]$/.test(where.id)
              ? {
                  id: where.id,
                  email: `${where.id}@stud.ubbcluj.ro`,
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
      userSettings: {
        findUnique: jest.fn(({ where }: { where: { userId: string } }) =>
          Promise.resolve(store.get(where.userId) ?? null),
        ),
        upsert: jest.fn(
          ({
            where,
            create,
            update,
          }: {
            where: { userId: string };
            create: { userId: string; language: AppLanguage; theme: AppTheme };
            update: { language?: AppLanguage; theme?: AppTheme };
          }) => {
            const existing = store.get(where.userId);
            const record: UserSettings = existing
              ? {
                  ...existing,
                  ...(update.language !== undefined ? { language: update.language } : {}),
                  ...(update.theme !== undefined ? { theme: update.theme } : {}),
                  updatedAt: new Date(),
                }
              : {
                  userId: create.userId,
                  language: create.language,
                  theme: create.theme,
                  updatedAt: new Date(),
                };
            store.set(where.userId, record);
            return Promise.resolve(record);
          },
        ),
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        DatabaseModule,
        AuthModule,
        SettingsModule,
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

  async function tokenForUser(userId: string): Promise<string> {
    const tokens = await tokensService.issueTokens({
      id: userId,
      email: `${userId}@stud.ubbcluj.ro`,
      role: UserRole.student,
    });
    return tokens.accessToken;
  }

  it('401: rejects unauthenticated requests', async () => {
    await request(app.getHttpServer()).get('/settings').expect(401);
    await request(app.getHttpServer()).patch('/settings').send({ theme: 'dark' }).expect(401);
  });

  it('200: returns default ro/light on initial GET /settings', async () => {
    const token = await tokenForUser('settings-user-1');

    const res = await request(app.getHttpServer())
      .get('/settings')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body).toEqual({
      language: 'ro',
      theme: 'light',
      updatedAt: null,
    });
  });

  it('200: updates theme and language independently and persists them', async () => {
    const token = await tokenForUser('settings-user-2');

    const patchTheme = await request(app.getHttpServer())
      .patch('/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ theme: 'DARK' })
      .expect(200);

    expect(patchTheme.body).toMatchObject({
      language: 'ro',
      theme: 'dark',
    });

    const patchLang = await request(app.getHttpServer())
      .patch('/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ language: 'en' })
      .expect(200);

    expect(patchLang.body).toMatchObject({
      language: 'en',
      theme: 'dark',
    });

    const getRes = await request(app.getHttpServer())
      .get('/settings')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(getRes.body).toMatchObject({
      language: 'en',
      theme: 'dark',
    });
  });

  it('400: rejects unsupported language or theme values', async () => {
    const token = await tokenForUser('settings-user-3');

    await request(app.getHttpServer())
      .patch('/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ language: 'fr' })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ theme: 'neon' })
      .expect(400);
  });
});