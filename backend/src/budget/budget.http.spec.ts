import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as request from 'supertest';
import { bearerFor, FakeAuthModule } from '../auth/testing/fake-auth.module';
import { DatabaseModule } from '../database/database.module';
import { PrismaService } from '../database/prisma.service';
import { BudgetModule } from './budget.module';

describe('Budget export (HTTP)', () => {
  let app: INestApplication;
  const prisma = {
    expense: {
      findMany: jest.fn().mockResolvedValue([
        {
          date: new Date('2026-03-02T00:00:00.000Z'),
          amount: new Prisma.Decimal('12.5'),
          category: 'Food',
          note: 'Lunch',
          receiptImageUrl: null,
        },
      ]),
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [FakeAuthModule, DatabaseModule, BudgetModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  const get = (path: string) => request(app.getHttpServer()).get(path);

  it('401 without a token', async () => {
    await get('/budget/export?month=3&year=2026').expect(401);
  });

  it('400 for an invalid month', async () => {
    await get('/budget/export?month=13&year=2026').set('Authorization', bearerFor('user-a')).expect(400);
  });

  it("downloads the user's month as CSV", async () => {
    const res = await get('/budget/export?month=3&year=2026').set('Authorization', bearerFor('user-a')).expect(200);

    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toBe('attachment; filename="cheltuieli-2026-03.csv"');
    expect(res.text).toContain('2026-03-02;Food;12,50;Lunch;');
    expect(prisma.expense.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ userId: 'user-a' }) }),
    );
  });
});
