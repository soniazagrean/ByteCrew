import {
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { TokensService } from '../auth/tokens.service';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';

describe('Announcements HTTP', () => {
  let app: INestApplication;

  const announcementsService = {
    findAll: jest.fn(),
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
});