import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { MAX_GPA_ROWS } from './dto/calculate-gpa.dto';
import { GpaController } from './gpa.controller';
import { GpaService } from './gpa.service';

describe('POST /gpa/calculate', () => {
  let app: INestApplication;
  const post = (body: unknown) => request(app.getHttpServer()).post('/gpa/calculate').send(body as object);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [GpaController],
      providers: [GpaService],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('200 with the weighted average', async () => {
    const res = await post({
      entries: [
        { grade: 9, ects: 5 },
        { grade: 10, ects: 4 },
        { grade: 7, ects: 6 },
      ],
    }).expect(200);

    expect(res.body).toEqual({ gpa: 8.47, totalCredits: 15, earnedCredits: 15 });
  });

  it('200 with gpa null when every row is empty', async () => {
    const res = await post({ entries: [{ grade: null, ects: null }, {}] }).expect(200);
    expect(res.body).toEqual({ gpa: null, totalCredits: 0, earnedCredits: 0 });
  });

  it('ignores unknown fields on a row', async () => {
    const res = await post({ entries: [{ grade: 8, ects: 5, course: 'Algebra' }] }).expect(200);
    expect(res.body.gpa).toBe(8);
  });

  describe('400', () => {
    it.each([
      ['a grade above 10', { entries: [{ grade: 11, ects: 5 }] }],
      ['a grade below 1', { entries: [{ grade: 0, ects: 5 }] }],
      ['zero credits', { entries: [{ grade: 8, ects: 0 }] }],
      ['negative credits', { entries: [{ grade: 8, ects: -5 }] }],
      ['a grade sent as text', { entries: [{ grade: '9', ects: 5 }] }],
      ['a missing entries list', {}],
      ['entries that is not a list', { entries: 'x' }],
      ['a row that is not an object', { entries: [7] }],
      [`more than ${MAX_GPA_ROWS} rows`, { entries: Array.from({ length: MAX_GPA_ROWS + 1 }, () => ({ grade: 8, ects: 5 })) }],
    ])('%s', async (_case, body) => {
      await post(body).expect(400);
    });

    it('a half-filled row, with the row number in the message', async () => {
      const res = await post({ entries: [{ grade: 8, ects: 5 }, { grade: 9 }] }).expect(400);
      expect(res.body.message).toBe('Row 2: ECTS credits are missing.');
    });
  });
});
