import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { bearerFor, FakeAuthModule } from '../src/auth/testing/fake-auth.module';
import { DatabaseModule } from '../src/database/database.module';
import { PrismaService } from '../src/database/prisma.service';
import { ReelsModule } from '../src/reels/reels.module';
import { StorageService } from '../src/storage/storage.service';

describe('Reel comments, reports and author deletion (e2e, real database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const author = randomUUID();
  const alice = randomUUID();
  const bob = randomUUID();
  const carol = randomUUID();
  const originalThreshold = process.env.REELS_REPORT_HIDE_THRESHOLD;

  const storage = {
    deleteVideo: jest.fn(),
    generateVideoUrl: (key: string) => `https://cdn.test/${key}.mp4`,
    generateVideoThumbnailUrl: (key: string) => `https://cdn.test/${key}.jpg`,
  };

  const as = (userId: string | null) => {
    const withUser = (req: request.Test) => (userId ? req.set('Authorization', bearerFor(userId)) : req);
    return {
      get: (url: string) => withUser(request(app.getHttpServer()).get(url)),
      post: (url: string) => withUser(request(app.getHttpServer()).post(url)),
      delete: (url: string) => withUser(request(app.getHttpServer()).delete(url)),
    };
  };

  const createReel = async (caption = 'Campus tour') =>
    prisma.reel.create({
      data: {
        authorId: author,
        caption,
        videoKey: `student-hub/reels/${randomUUID()}`,
        durationSeconds: 12.5,
        width: 720,
        height: 1280,
        sizeBytes: 1000,
        originalSizeBytes: 5000,
      },
    });

  beforeAll(async () => {
    process.env.REELS_REPORT_HIDE_THRESHOLD = '2';
    const moduleRef = await Test.createTestingModule({ imports: [FakeAuthModule, DatabaseModule, ReelsModule] })
      .overrideProvider(StorageService)
      .useValue(storage)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.reel.deleteMany({ where: { authorId: author } });
    await app.close();
    if (originalThreshold === undefined) delete process.env.REELS_REPORT_HIDE_THRESHOLD;
    else process.env.REELS_REPORT_HIDE_THRESHOLD = originalThreshold;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    storage.deleteVideo.mockResolvedValue(undefined);
  });

  describe('likes', () => {
    it('likes once per student and unlikes', async () => {
      const reel = await createReel();

      await as(alice).post(`/reels/${reel.id}/like`).expect(200);
      expect((await as(alice).post(`/reels/${reel.id}/like`).expect(200)).body).toEqual({ likeCount: 1, likedByMe: true });
      await as(bob).post(`/reels/${reel.id}/like`).expect(200);

      expect((await as(alice).get(`/reels/${reel.id}`).expect(200)).body).toMatchObject({ likeCount: 2, likedByMe: true });
      expect((await as(carol).get(`/reels/${reel.id}`).expect(200)).body).toMatchObject({ likeCount: 2, likedByMe: false });

      expect((await as(alice).delete(`/reels/${reel.id}/like`).expect(200)).body).toEqual({ likeCount: 1, likedByMe: false });
      await as(alice).post(`/reels/${randomUUID()}/like`).expect(404);
    });
  });

  describe('comments', () => {
    it('adds, lists, counts and deletes comments', async () => {
      const reel = await createReel();

      const first = await as(alice).post(`/reels/${reel.id}/comments`).send({ body: '  First!  ' }).expect(201);
      expect(first.body).toMatchObject({ reelId: reel.id, authorId: alice, body: 'First!' });
      await as(bob).post(`/reels/${reel.id}/comments`).send({ body: 'Second' }).expect(201);
      await as(alice).post(`/reels/${reel.id}/comments`).send({ body: 'Third' }).expect(201);

      const page = await as(carol).get(`/reels/${reel.id}/comments?limit=2`).expect(200);
      expect(page.body.items.map((c: { body: string }) => c.body)).toEqual(['Third', 'Second']);
      const rest = await as(carol).get(`/reels/${reel.id}/comments?limit=2&cursor=${page.body.nextCursor}`).expect(200);
      expect(rest.body).toMatchObject({ items: [expect.objectContaining({ body: 'First!' })], nextCursor: null });

      const withCount = await as(carol).get(`/reels/${reel.id}`).expect(200);
      expect(withCount.body.commentCount).toBe(3);

      await as(bob).delete(`/reels/${reel.id}/comments/${first.body.id}`).expect(403);
      await as(author).delete(`/reels/${reel.id}/comments/${first.body.id}`).expect(403);
      await as(alice).delete(`/reels/${reel.id}/comments/${first.body.id}`).expect(204);
      await as(alice).delete(`/reels/${reel.id}/comments/${first.body.id}`).expect(404);

      const after = await as(carol).get(`/reels/${reel.id}`).expect(200);
      expect(after.body.commentCount).toBe(2);
    });

    it.each([
      ['a whitespace-only comment', { body: ' \n ' }, 400],
      ['a comment over 500 characters', { body: 'x'.repeat(501) }, 400],
    ])('rejects %s', async (_case, body, status) => {
      const reel = await createReel();

      await as(alice).post(`/reels/${reel.id}/comments`).send(body).expect(status);
    });

    it('requires an access token to read or write comments', async () => {
      const reel = await createReel();

      await as(null).post(`/reels/${reel.id}/comments`).send({ body: 'Hi' }).expect(401);
      await as(null).get(`/reels/${reel.id}/comments`).expect(401);
    });

    it('returns 404 for an unknown reel and 400 for an invalid id', async () => {
      await as(alice).post(`/reels/${randomUUID()}/comments`).send({ body: 'Hi' }).expect(404);
      await as(alice).get(`/reels/${randomUUID()}/comments`).expect(404);
      await as(alice).post('/reels/not-a-uuid/comments').send({ body: 'Hi' }).expect(400);
    });

    it('returns 404 when deleting a comment through another reel', async () => {
      const reel = await createReel();
      const other = await createReel();
      const created = await as(alice).post(`/reels/${reel.id}/comments`).send({ body: 'Hi' }).expect(201);

      await as(alice).delete(`/reels/${other.id}/comments/${created.body.id}`).expect(404);
    });
  });

  describe('reports', () => {
    it('flags the reel on the first report and hides it at the threshold', async () => {
      const reel = await createReel();
      await as(alice).post(`/reels/${reel.id}/comments`).send({ body: 'Hi' }).expect(201);

      const report = await as(alice).post(`/reels/${reel.id}/reports`).send({ reason: 'harassment', details: 'Rude' }).expect(201);
      expect(report.body).toMatchObject({ reelId: reel.id, reason: 'harassment', details: 'Rude', status: 'open' });
      expect(report.body).not.toHaveProperty('reporterId');

      const flagged = await prisma.reel.findUniqueOrThrow({ where: { id: reel.id } });
      expect(flagged).toMatchObject({ reportCount: 1, status: 'visible' });
      expect(flagged.flaggedAt).toBeInstanceOf(Date);
      await as(carol).get(`/reels/${reel.id}`).expect(200);

      await as(bob).post(`/reels/${reel.id}/reports`).send({ reason: 'spam' }).expect(201);

      const hidden = await prisma.reel.findUniqueOrThrow({ where: { id: reel.id } });
      expect(hidden).toMatchObject({ reportCount: 2, status: 'hidden', flaggedAt: flagged.flaggedAt });
      await as(carol).get(`/reels/${reel.id}`).expect(404);
      await as(carol).get(`/reels/${reel.id}/comments`).expect(404);
      await as(carol).post(`/reels/${reel.id}/comments`).send({ body: 'Hi' }).expect(404);
      await as(carol).post(`/reels/${reel.id}/reports`).send({ reason: 'spam' }).expect(404);
      const feed = await as(carol).get('/reels?limit=30').expect(200);
      expect(feed.body.items.map((item: { id: string }) => item.id)).not.toContain(reel.id);

      const reports = await prisma.reelReport.findMany({ where: { reelId: reel.id } });
      expect(reports.map((r) => r.reporterId).sort()).toEqual([alice, bob].sort());
    });

    it('accepts one report per student', async () => {
      const reel = await createReel();
      await as(alice).post(`/reels/${reel.id}/reports`).send({ reason: 'spam' }).expect(201);

      const res = await as(alice).post(`/reels/${reel.id}/reports`).send({ reason: 'violence' }).expect(409);

      expect(res.body.message).toBe('You have already reported this reel.');
      expect((await prisma.reel.findUniqueOrThrow({ where: { id: reel.id } })).reportCount).toBe(1);
    });

    it('does not let authors report their own reel', async () => {
      const reel = await createReel();

      await as(author).post(`/reels/${reel.id}/reports`).send({ reason: 'spam' }).expect(400);
    });

    it.each([
      ['an unknown reason', { reason: 'boring' }],
      ['"other" without details', { reason: 'other' }],
      ['details over 500 characters', { reason: 'spam', details: 'x'.repeat(501) }],
    ])('rejects %s with 400', async (_case, body) => {
      const reel = await createReel();

      await as(alice).post(`/reels/${reel.id}/reports`).send(body).expect(400);
    });

    it('accepts "other" with details', async () => {
      const reel = await createReel();

      await as(alice).post(`/reels/${reel.id}/reports`).send({ reason: 'other', details: 'Filmed people without consent' }).expect(201);
    });
  });

  describe('author deletion', () => {
    it('lets only the author delete a reel, removing the video, comments and reports', async () => {
      const reel = await createReel();
      await as(alice).post(`/reels/${reel.id}/comments`).send({ body: 'Hi' }).expect(201);
      await as(alice).post(`/reels/${reel.id}/reports`).send({ reason: 'spam' }).expect(201);

      await as(alice).delete(`/reels/${reel.id}`).expect(403);
      await as(null).delete(`/reels/${reel.id}`).expect(401);
      expect(storage.deleteVideo).not.toHaveBeenCalled();

      await as(author).delete(`/reels/${reel.id}`).expect(204);

      expect(storage.deleteVideo).toHaveBeenCalledWith(reel.videoKey);
      expect(await prisma.reel.findUnique({ where: { id: reel.id } })).toBeNull();
      expect(await prisma.reelComment.count({ where: { reelId: reel.id } })).toBe(0);
      expect(await prisma.reelReport.count({ where: { reelId: reel.id } })).toBe(0);
      await as(carol).get(`/reels/${reel.id}`).expect(404);
      await as(author).delete(`/reels/${reel.id}`).expect(404);
    });

    it('lets the author delete a reel that is hidden for review', async () => {
      const reel = await createReel();
      await prisma.reel.update({ where: { id: reel.id }, data: { status: 'hidden' } });

      await as(author).delete(`/reels/${reel.id}`).expect(204);
    });

    it('keeps the reel when the video cannot be deleted from storage', async () => {
      const reel = await createReel();
      storage.deleteVideo.mockRejectedValue(new Error('storage down'));

      await as(author).delete(`/reels/${reel.id}`).expect(503);

      expect(await prisma.reel.findUnique({ where: { id: reel.id } })).not.toBeNull();
    });
  });
});
