import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { TokensService } from '../auth/tokens.service';
import { ScraperSourcesController } from './scraper-sources.controller';
import { FMI_STUDENTS_SOURCE } from './scraper/scraper-sources.config';
import { ScraperSourcesService } from './sources.service';

describe('Scraper sources HTTP', () => {
  let app: INestApplication;

  const sources = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    run: jest.fn(),
  };

  const tokens = {
    verifyAccessToken: async (token: string) => ({
      id: token,
      email: `${token}@stud.ubbcluj.ro`,
      role: token === 'admin1' ? 'admin' : 'student',
    }),
  };

  const asAdmin = { Authorization: 'Bearer admin1' };

  const body = {
    name: 'Noutăți FSEGA',
    faculty: 'FSEGA',
    url: 'https://econ.ubbcluj.ro/noutati',
    maxPages: 2,
    selectors: { ...FMI_STUDENTS_SOURCE.selectors },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ScraperSourcesController],
      providers: [
        { provide: ScraperSourcesService, useValue: sources },
        { provide: TokensService, useValue: tokens },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    jest.resetAllMocks();
    sources.list.mockResolvedValue([]);
    sources.create.mockResolvedValue({ id: 'noutati-fsega' });
    sources.update.mockResolvedValue({ id: 'ubb-fmi-students', enabled: false });
    sources.run.mockResolvedValue({ id: 'ubb-fmi-students', lastRunStatus: 'success' });
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects anonymous callers and students', async () => {
    await request(app.getHttpServer()).get('/admin/scraper-sources').expect(401);
    await request(app.getHttpServer())
      .get('/admin/scraper-sources')
      .set('Authorization', 'Bearer student1')
      .expect(403);
    await request(app.getHttpServer())
      .post('/admin/scraper-sources/ubb-fmi-students/run')
      .set('Authorization', 'Bearer student1')
      .expect(403);

    expect(sources.list).not.toHaveBeenCalled();
    expect(sources.run).not.toHaveBeenCalled();
  });

  it('lists sources for an admin', async () => {
    await request(app.getHttpServer()).get('/admin/scraper-sources').set(asAdmin).expect(200).expect([]);
  });

  it('creates a source', async () => {
    await request(app.getHttpServer())
      .post('/admin/scraper-sources')
      .set(asAdmin)
      .send({ ...body, name: '  Noutăți FSEGA  ' })
      .expect(201)
      .expect({ id: 'noutati-fsega' });

    expect(sources.create).toHaveBeenCalledWith(expect.objectContaining({ ...body, name: 'Noutăți FSEGA' }));
  });

  it.each([
    ['a URL without http(s)', { ...body, url: 'econ.ubbcluj.ro/noutati' }],
    ['a non-web protocol', { ...body, url: 'file:///etc/passwd' }],
    ['a missing selector', { ...body, selectors: { ...body.selectors, title: '' } }],
    ['too many pages', { ...body, maxPages: 50 }],
    ['an unknown field', { ...body, admin: true }],
    ['an empty name', { ...body, name: '   ' }],
  ])('rejects %s', async (_label, payload) => {
    await request(app.getHttpServer()).post('/admin/scraper-sources').set(asAdmin).send(payload).expect(400);

    expect(sources.create).not.toHaveBeenCalled();
  });

  it('enables or disables a source', async () => {
    await request(app.getHttpServer())
      .patch('/admin/scraper-sources/ubb-fmi-students')
      .set(asAdmin)
      .send({ enabled: false })
      .expect(200);

    expect(sources.update).toHaveBeenCalledWith('ubb-fmi-students', { enabled: false });
  });

  it('rejects a non-boolean enabled flag', async () => {
    await request(app.getHttpServer())
      .patch('/admin/scraper-sources/ubb-fmi-students')
      .set(asAdmin)
      .send({ enabled: 'nope' })
      .expect(400);
  });

  it('runs a source now', async () => {
    await request(app.getHttpServer())
      .post('/admin/scraper-sources/ubb-fmi-students/run')
      .set(asAdmin)
      .expect(200)
      .expect({ id: 'ubb-fmi-students', lastRunStatus: 'success' });

    expect(sources.run).toHaveBeenCalledWith('ubb-fmi-students');
  });
});
