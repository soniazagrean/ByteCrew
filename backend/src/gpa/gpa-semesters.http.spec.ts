import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { GpaSemester } from '@prisma/client';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { TokensService } from '../auth/tokens.service';
import { PrismaService } from '../database/prisma.service';
import { GpaExportService } from './gpa-export.service';
import { GpaSemestersController } from './gpa-semesters.controller';
import { GpaSemestersService } from './gpa-semesters.service';

type Key = { userId: string; studyYear: number; semester: number };

function createFakePrisma() {
  const rows: GpaSemester[] = [];
  const find = (key: Key) =>
    rows.find((r) => r.userId === key.userId && r.studyYear === key.studyYear && r.semester === key.semester);

  return {
    rows,
    gpaSemester: {
      async upsert({ where, create, update }: { where: { userId_studyYear_semester: Key }; create: Omit<GpaSemester, 'id' | 'createdAt' | 'updatedAt'>; update: Partial<GpaSemester> }) {
        const existing = find(where.userId_studyYear_semester);
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return existing;
        }
        const row = { ...create, id: randomUUID(), createdAt: new Date(), updatedAt: new Date() } as GpaSemester;
        rows.push(row);
        return row;
      },
      async findUnique({ where }: { where: { userId_studyYear_semester: Key } }) {
        return find(where.userId_studyYear_semester) ?? null;
      },
      async findMany({ where }: { where: { userId: string; studyYear?: number } }) {
        return rows
          .filter((r) => r.userId === where.userId && (where.studyYear === undefined || r.studyYear === where.studyYear))
          .sort((a, b) => a.studyYear - b.studyYear || a.semester - b.semester);
      },
      async deleteMany({ where }: { where: Key }) {
        const index = rows.findIndex((r) => r === find(where));
        if (index === -1) return { count: 0 };
        rows.splice(index, 1);
        return { count: 1 };
      },
    },
  };
}

const tokens = {
  async verifyAccessToken(token: string) {
    if (!token.startsWith('user-')) throw new UnauthorizedException();
    return { id: token, email: `${token}@stud.ubbcluj.ro`, role: 'student' as const };
  },
};

function binaryParser(res: request.Response, callback: (err: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

describe('GPA semesters (HTTP)', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createFakePrisma>;

  const as = (user: string) => ({ Authorization: `Bearer ${user}` });
  const save = (user: string, year: number, semester: number, entries: unknown) =>
    request(app.getHttpServer()).put(`/gpa/semesters/${year}/${semester}`).set(as(user)).send({ entries });
  const get = (user: string, path: string) => request(app.getHttpServer()).get(path).set(as(user));

  const semester1 = [
    { course: 'Algebră', grade: 9, ects: 5 },
    { course: 'Analiză matematică', grade: 10, ects: 5 },
    { grade: null, ects: null },
  ];
  const semester2 = [
    { course: 'Programare orientată obiect', grade: 7, ects: 6 },
    { course: 'Sisteme de operare', grade: 4, ects: 4 },
  ];

  beforeEach(async () => {
    prisma = createFakePrisma();
    const moduleRef = await Test.createTestingModule({
      controllers: [GpaSemestersController],
      providers: [
        GpaSemestersService,
        GpaExportService,
        { provide: PrismaService, useValue: prisma },
        { provide: TokensService, useValue: tokens },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  it('401 without a token', async () => {
    await request(app.getHttpServer()).get('/gpa/semesters').expect(401);
    await request(app.getHttpServer()).put('/gpa/semesters/1/1').send({ entries: semester1 }).expect(401);
    await request(app.getHttpServer()).get('/gpa/export?format=csv').expect(401);
  });

  describe('PUT /gpa/semesters/:year/:semester', () => {
    it('saves the filled rows with the average computed on the server', async () => {
      const res = await save('user-a', 1, 1, semester1).expect(200);

      expect(res.body).toMatchObject({
        studyYear: 1,
        semester: 1,
        gpa: 9.5,
        totalCredits: 10,
        earnedCredits: 10,
        entries: [
          { course: 'Algebră', grade: 9, ects: 5 },
          { course: 'Analiză matematică', grade: 10, ects: 5 },
        ],
      });
    });

    it('saving the same year and semester again replaces it', async () => {
      await save('user-a', 1, 1, semester1).expect(200);
      await save('user-a', 1, 1, [{ course: 'Algebră', grade: 6, ects: 5 }]).expect(200);

      expect(prisma.rows).toHaveLength(1);
      expect(prisma.rows[0].gpa).toBe(6);
    });

    it('stores an empty course name as null', async () => {
      const res = await save('user-a', 1, 1, [{ course: '   ', grade: 8, ects: 5 }]).expect(200);
      expect(res.body.entries).toEqual([{ course: null, grade: 8, ects: 5 }]);
    });

    it('400 with the row number for an invalid row', async () => {
      const res = await save('user-a', 1, 1, [{ grade: 9, ects: 5 }, { grade: 9 }]).expect(400);
      expect(res.body.message).toBe('Row 2: ECTS credits are missing.');
      expect(prisma.rows).toHaveLength(0);
    });

    it('400 when no row is filled in', async () => {
      const res = await save('user-a', 1, 1, [{ grade: null, ects: null }]).expect(400);
      expect(res.body.message).toBe('Add at least one course before saving.');
    });

    it.each([
      ['year 0', '/gpa/semesters/0/1'],
      ['year 7', '/gpa/semesters/7/1'],
      ['semester 3', '/gpa/semesters/1/3'],
      ['a year that is not a number', '/gpa/semesters/abc/1'],
    ])('400 for %s', async (_case, path) => {
      await request(app.getHttpServer()).put(path).set(as('user-a')).send({ entries: semester1 }).expect(400);
    });

    it('400 for a course name over 150 characters', async () => {
      await save('user-a', 1, 1, [{ course: 'x'.repeat(151), grade: 9, ects: 5 }]).expect(400);
    });
  });

  describe('GET /gpa/semesters', () => {
    it('lists my semesters with the average per year and overall', async () => {
      await save('user-a', 1, 2, semester2).expect(200);
      await save('user-a', 1, 1, semester1).expect(200);
      await save('user-a', 2, 1, [{ course: 'Baze de date', grade: 8, ects: 5 }]).expect(200);

      const res = await get('user-a', '/gpa/semesters').expect(200);

      expect(res.body.semesters.map((s: { studyYear: number; semester: number }) => [s.studyYear, s.semester])).toEqual([
        [1, 1],
        [1, 2],
        [2, 1],
      ]);
      // year 1: (9*5 + 10*5 + 7*6 + 0*4) / 20 = 137 / 20
      expect(res.body.years).toEqual([
        { studyYear: 1, semesters: [1, 2], gpa: 6.85, totalCredits: 20, earnedCredits: 16 },
        { studyYear: 2, semesters: [1], gpa: 8, totalCredits: 5, earnedCredits: 5 },
      ]);
      // overall: (137 + 40) / 25
      expect(res.body.overall).toEqual({ gpa: 7.08, totalCredits: 25, earnedCredits: 21 });
    });

    it('is empty for a user with nothing saved', async () => {
      const res = await get('user-a', '/gpa/semesters').expect(200);
      expect(res.body).toEqual({ semesters: [], years: [], overall: { gpa: null, totalCredits: 0, earnedCredits: 0 } });
    });

    it('never shows another user’s semesters', async () => {
      await save('user-a', 1, 1, semester1).expect(200);

      const res = await get('user-b', '/gpa/semesters').expect(200);
      expect(res.body.semesters).toEqual([]);
    });
  });

  describe('DELETE /gpa/semesters/:year/:semester', () => {
    it('204, then the semester is gone', async () => {
      await save('user-a', 1, 1, semester1).expect(200);

      await request(app.getHttpServer()).delete('/gpa/semesters/1/1').set(as('user-a')).expect(204);
      expect(prisma.rows).toHaveLength(0);
    });

    it('404 for a semester that is not saved, including another user’s', async () => {
      await save('user-a', 1, 1, semester1).expect(200);

      await request(app.getHttpServer()).delete('/gpa/semesters/1/2').set(as('user-a')).expect(404);
      await request(app.getHttpServer()).delete('/gpa/semesters/1/1').set(as('user-b')).expect(404);
      expect(prisma.rows).toHaveLength(1);
    });
  });

  describe('export', () => {
    beforeEach(async () => {
      await save('user-a', 1, 1, semester1).expect(200);
      await save('user-a', 1, 2, semester2).expect(200);
    });

    it('semester as CSV, as a download', async () => {
      const res = await get('user-a', '/gpa/semesters/1/1/export?format=csv').expect(200);

      expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
      expect(res.headers['content-disposition']).toBe('attachment; filename="media-anul-1-semestrul-1.csv"');
      expect(res.text).toContain('1;1;Algebră;9;5');
      expect(res.text).toContain('Semestru;1;1;9,50;10;10');
      expect(res.text).not.toContain('Sisteme de operare');
    });

    it('year as CSV includes both semesters and the year average', async () => {
      const res = await get('user-a', '/gpa/years/1/export?format=csv').expect(200);

      expect(res.text).toContain('Sisteme de operare');
      expect(res.text).toContain('An;1;;6,85;20;16');
    });

    it.each([
      ['a semester', '/gpa/semesters/1/1/export?format=pdf', 'media-anul-1-semestrul-1.pdf'],
      ['a year', '/gpa/years/1/export?format=pdf', 'media-anul-1.pdf'],
      ['everything', '/gpa/export?format=pdf', 'medii.pdf'],
    ])('%s as PDF', async (_case, path, fileName) => {
      const res = await get('user-a', path).buffer(true).parse(binaryParser).expect(200);

      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toBe(`attachment; filename="${fileName}"`);
      expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    });

    it('400 without a valid format', async () => {
      await get('user-a', '/gpa/export').expect(400);
      await get('user-a', '/gpa/export?format=xlsx').expect(400);
    });

    it('404 when there is nothing to export', async () => {
      await get('user-a', '/gpa/semesters/3/1/export?format=csv').expect(404);
      await get('user-a', '/gpa/years/3/export?format=pdf').expect(404);
      await get('user-b', '/gpa/export?format=csv').expect(404);
    });
  });
});
