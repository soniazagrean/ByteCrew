import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { TokensService } from '../auth/tokens.service';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { StorageService } from '../storage/storage.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AuditLogService } from './audit-log.service';
import { ReelModerationService } from './reel-moderation.service';

describe('Admin endpoints', () => {
  let app: INestApplication;
  const prisma = {
    user: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), update: jest.fn() },
    refreshToken: { updateMany: jest.fn() },
    documentReport: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), update: jest.fn() },
    reelReport: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    document: { update: jest.fn() },
    reel: { update: jest.fn(), findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    adminAuditLog: { create: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
  };
  const tokens = {
    verifyAccessToken: async (t: string) => ({ id: t, email: 'x@y.z', role: t === 'admin1' ? 'admin' : 'student' }),
  };
  const notifications = { create: jest.fn() };
  const as = (id: string) => ({ Authorization: `Bearer ${id}` });
  const REEL = '7b1f8c2e-5a4d-4e6f-9a1b-2c3d4e5f6a7b';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        AdminService,
        AuditLogService,
        ReelModerationService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: notifications },
        { provide: StorageService, useValue: { generateVideoUrl: jest.fn(), generateVideoThumbnailUrl: jest.fn() } },
        { provide: TokensService, useValue: tokens },
      ],
    }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });
  afterAll(() => app.close());

  it('rejects non-admins and anonymous callers', async () => {
    await request(app.getHttpServer()).get('/admin/users').expect(401);
    await request(app.getHttpServer()).get('/admin/users').set(as('stud')).expect(403);
  });

  it('bans a user and revokes refresh tokens', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u2' });
    prisma.user.update.mockResolvedValue({ id: 'u2', email: 'ion.pop@stud.ubbcluj.ro' });
    await request(app.getHttpServer()).patch('/admin/users/u2/ban').set(as('admin1')).send({ banned: true }).expect(200);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalled();
    expect(prisma.adminAuditLog.create).toHaveBeenCalledWith({
      data: { adminId: 'admin1', action: 'user_banned', targetType: 'user', targetId: 'u2', details: { email: 'ion.pop@stud.ubbcluj.ro' } },
    });
  });

  it('refuses self-ban, self-role-change and invalid input', async () => {
    await request(app.getHttpServer()).patch('/admin/users/admin1/ban').set(as('admin1')).send({ banned: true }).expect(400);
    await request(app.getHttpServer()).patch('/admin/users/admin1/role').set(as('admin1')).send({ role: 'student' }).expect(400);
    await request(app.getHttpServer()).patch('/admin/users/u2/role').set(as('admin1')).send({ role: 'root' }).expect(400);
  });

  it('changes a role and lists reports', async () => {
    prisma.user.update.mockResolvedValue({ id: 'u2', role: 'admin' });
    await request(app.getHttpServer()).patch('/admin/users/u2/role').set(as('admin1')).send({ role: 'admin' }).expect(200);
    await request(app.getHttpServer()).get('/admin/reports').set(as('admin1')).expect(200);
  });

  it('resolves a report and removes content', async () => {
    prisma.reelReport.findUnique.mockResolvedValue({ id: 'r1', reelId: 'reel1' });
    prisma.reelReport.update.mockResolvedValue({ id: 'r1', status: 'resolved' });
    await request(app.getHttpServer()).patch('/admin/reports/reel/r1').set(as('admin1')).send({ removeContent: true }).expect(200);
    expect(prisma.reel.update).toHaveBeenCalledWith({ where: { id: 'reel1' }, data: { status: 'removed' } });
    await request(app.getHttpServer()).patch('/admin/reports/video/r1').set(as('admin1')).send({}).expect(400);
  });

  it('lists the audit log for admins only', async () => {
    prisma.adminAuditLog.findMany.mockResolvedValue([{ id: 'l1', action: 'user_banned', admin: { email: 'a@b.c' } }]);
    const res = await request(app.getHttpServer()).get('/admin/audit-log').set(as('admin1')).expect(200);
    expect(res.body).toEqual([{ id: 'l1', action: 'user_banned', adminEmail: 'a@b.c' }]);
    await request(app.getHttpServer()).get('/admin/audit-log').set(as('stud')).expect(403);
  });

  it('hides a reel, closes its reports and warns the author', async () => {
    prisma.reel.findUnique.mockResolvedValue({ id: REEL, authorId: 'u2', caption: 'Hi' });
    prisma.reel.update.mockResolvedValue({ id: REEL, status: 'hidden' });
    prisma.reelReport.updateMany.mockResolvedValue({ count: 2 });
    prisma.user.findUnique.mockResolvedValue({ email: 'ion.pop@stud.ubbcluj.ro' });

    await request(app.getHttpServer()).get('/admin/reels?view=hidden').set(as('admin1')).expect(200);
    await request(app.getHttpServer()).get('/admin/reels?view=secret').set(as('admin1')).expect(400);
    const res = await request(app.getHttpServer()).patch(`/admin/reels/${REEL}`).set(as('admin1')).send({ action: 'hide' }).expect(200);
    expect(res.body).toEqual({ id: REEL, status: 'hidden' });
    expect(prisma.reelReport.updateMany).toHaveBeenCalledWith({ where: { reelId: REEL, status: 'open' }, data: { status: 'resolved' } });
    await request(app.getHttpServer()).patch(`/admin/reels/${REEL}`).set(as('admin1')).send({ action: 'delete' }).expect(400);

    await request(app.getHttpServer()).post(`/admin/reels/${REEL}/warn`).set(as('admin1')).send({ message: '  ' }).expect(400);
    await request(app.getHttpServer()).post(`/admin/reels/${REEL}/warn`).set(as('admin1')).send({ message: 'Please follow the rules.' }).expect(201);
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u2', type: 'SYSTEM', body: 'Please follow the rules.' }));
    expect(prisma.adminAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ adminId: 'admin1', action: 'user_warned', targetType: 'user', targetId: 'u2' }),
    });
  });
});
