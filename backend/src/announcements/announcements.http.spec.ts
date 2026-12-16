import {
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { TokensService } from '../auth/tokens.service';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementBookmarksService } from './bookmarks.service';

describe('Announcements HTTP', () => {
  let app: INestApplication;

  const announcementsService = {
    findAll: jest.fn(),
  };

  const bookmarksService = {
    add: jest.fn(),
    remove: jest.fn(),
    list: jest.fn(),
  };

  const tokensService = {
    verifyAccessToken: jest.fn(),
  };

  const response = {
    data: [],
    pagination: {
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AnnouncementsController],
      providers: [
        {
          provide: AnnouncementsService,
          useValue: announcementsService,
        },
        {
          provide: AnnouncementBookmarksService,
          useValue: bookmarksService,
        },
        {
          provide: TokensService,
          useValue: tokensService,
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();

    await app.init();
  });

  beforeEach(() => {
    jest.resetAllMocks();

    announcementsService.findAll
      .mockResolvedValue(response);

    tokensService.verifyAccessToken
      .mockResolvedValue({
        id: 'test-user',
        email: 'test@stud.ubbcluj.ro',
        role: 'student',
      });
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns announcements for an authenticated request', async () => {
    await request(app.getHttpServer())
      .get('/announcements')
      .set('Authorization', 'Bearer test-token')
      .expect(200)
      .expect(response);

    expect(announcementsService.findAll)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          limit: 10,
        }),
        'test-user',
      );
  });

  it('converts pagination parameters to numbers', async () => {
    await request(app.getHttpServer())
      .get('/announcements?page=2&limit=5')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(announcementsService.findAll)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          page: 2,
          limit: 5,
        }),
        'test-user',
      );
  });

  it('forwards valid filters to the service', async () => {
    await request(app.getHttpServer())
      .get('/announcements')
      .query({
        keyword: 'Hackathon',
        faculty: 'FMI',
        dateFrom: '2026-11-01',
        dateTo: '2026-12-02',
      })
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(announcementsService.findAll)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          keyword: 'Hackathon',
          faculty: 'FMI',
          dateFrom: '2026-11-01',
          dateTo: '2026-12-02',
        }),
        'test-user',
      );
  });

  it('trims keyword and faculty values', async () => {
    await request(app.getHttpServer())
      .get('/announcements')
      .query({
        keyword: ' Hackathon ',
        faculty: ' FMI ',
      })
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(announcementsService.findAll)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          keyword: 'Hackathon',
          faculty: 'FMI',
        }),
        'test-user',
      );
  });

  it.each([
    '?page=-1',
    '?page=0',
    '?page=1.5',
    '?page=abc',
    '?page=100001',
    '?limit=0',
    '?limit=101',
    '?dateFrom=2026-02-30',
    '?dateTo=02.12.2026',
    '?unknown=value',
  ])('rejects invalid query %s', async (query) => {
    await request(app.getHttpServer())
      .get(`/announcements${query}`)
      .set('Authorization', 'Bearer test-token')
      .expect(400);

    expect(announcementsService.findAll)
      .not.toHaveBeenCalled();
  });

  it('rejects requests without authentication', async () => {
    await request(app.getHttpServer())
      .get('/announcements')
      .expect(401);

    expect(announcementsService.findAll)
      .not.toHaveBeenCalled();
  });

  it('rejects invalid access tokens', async () => {
    tokensService.verifyAccessToken.mockRejectedValue(
      new UnauthorizedException('Invalid token'),
    );

    await request(app.getHttpServer())
      .get('/announcements')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);

    expect(announcementsService.findAll)
      .not.toHaveBeenCalled();
  });

  describe('bookmarks', () => {
    const announcementId = '0f4c2a54-8a6b-4c51-9a3e-0d7c6e0b1a22';

    it('lists the current user bookmarks with pagination', async () => {
      bookmarksService.list.mockResolvedValue(response);

      await request(app.getHttpServer())
        .get('/announcements/bookmarks?page=2&limit=5')
        .set('Authorization', 'Bearer test-token')
        .expect(200)
        .expect(response);

      expect(bookmarksService.list)
        .toHaveBeenCalledWith('test-user', expect.objectContaining({ page: 2, limit: 5 }));
    });

    it.each(['?page=0', '?limit=101', '?keyword=x'])(
      'rejects invalid bookmark query %s',
      async (query) => {
        await request(app.getHttpServer())
          .get(`/announcements/bookmarks${query}`)
          .set('Authorization', 'Bearer test-token')
          .expect(400);

        expect(bookmarksService.list).not.toHaveBeenCalled();
      },
    );

    it('adds a bookmark for the current user', async () => {
      bookmarksService.add.mockResolvedValue({ announcementId, bookmarked: true });

      await request(app.getHttpServer())
        .post(`/announcements/${announcementId}/bookmark`)
        .set('Authorization', 'Bearer test-token')
        .expect(200)
        .expect({ announcementId, bookmarked: true });

      expect(bookmarksService.add).toHaveBeenCalledWith('test-user', announcementId);
    });

    it('removes a bookmark for the current user', async () => {
      bookmarksService.remove.mockResolvedValue({ announcementId, bookmarked: false });

      await request(app.getHttpServer())
        .delete(`/announcements/${announcementId}/bookmark`)
        .set('Authorization', 'Bearer test-token')
        .expect(200)
        .expect({ announcementId, bookmarked: false });

      expect(bookmarksService.remove).toHaveBeenCalledWith('test-user', announcementId);
    });

    it('rejects ids that are not UUIDs', async () => {
      await request(app.getHttpServer())
        .post('/announcements/not-a-uuid/bookmark')
        .set('Authorization', 'Bearer test-token')
        .expect(400);

      expect(bookmarksService.add).not.toHaveBeenCalled();
    });

    it('requires authentication', async () => {
      await request(app.getHttpServer())
        .post(`/announcements/${announcementId}/bookmark`)
        .expect(401);
      await request(app.getHttpServer())
        .get('/announcements/bookmarks')
        .expect(401);

      expect(bookmarksService.add).not.toHaveBeenCalled();
      expect(bookmarksService.list).not.toHaveBeenCalled();
    });
  });
});
