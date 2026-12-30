import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { ScraperEngineService } from './scraper/scraper-engine.service';
import { FMI_STUDENTS_SOURCE } from './scraper/scraper-sources.config';
import { INTERRUPTED_RUN_ERROR, ScraperSourcesService, slugify } from './sources.service';

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('error', { code, clientVersion: '5.22.0' });
}

describe('ScraperSourcesService', () => {
  let service: ScraperSourcesService;

  const prisma = {
    scraperSource: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const engine = {
    isRunning: jest.fn(),
    runSource: jest.fn(),
  };

  const record = {
    id: 'ubb-fmi-students',
    name: 'Anunțuri studenți FMI',
    faculty: 'FMI',
    url: FMI_STUDENTS_SOURCE.url,
    maxPages: 3,
    selectors: { ...FMI_STUDENTS_SOURCE.selectors },
    enabled: true,
    lastRunAt: new Date('2026-12-16T18:00:00.000Z'),
    lastRunStatus: 'success',
    lastRunError: null,
    lastRunFound: 30,
    lastRunCreated: 2,
    lastRunUpdated: 1,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-16T18:00:05.000Z'),
  };

  const body = {
    name: 'Anunțuri Facultatea de Științe Economice',
    faculty: 'FSEGA',
    url: 'https://econ.ubbcluj.ro/noutati',
    selectors: { ...FMI_STUDENTS_SOURCE.selectors },
  };

  beforeEach(() => {
    jest.resetAllMocks();
    engine.isRunning.mockReturnValue(false);
    service = new ScraperSourcesService(
      prisma as unknown as PrismaService,
      engine as unknown as ScraperEngineService,
    );
  });

  describe('slugify', () => {
    it.each([
      ['Anunțuri studenți FMI', 'anunturi-studenti-fmi'],
      ['  Burse & Taxe 2026!  ', 'burse-taxe-2026'],
      ['???', 'source'],
    ])('turns %s into %s', (name, slug) => {
      expect(slugify(name)).toBe(slug);
    });
  });

  it('lists sources with their last run status', async () => {
    prisma.scraperSource.findMany.mockResolvedValue([record]);

    await expect(service.list()).resolves.toEqual([
      {
        id: 'ubb-fmi-students',
        name: 'Anunțuri studenți FMI',
        faculty: 'FMI',
        url: FMI_STUDENTS_SOURCE.url,
        maxPages: 3,
        selectors: FMI_STUDENTS_SOURCE.selectors,
        enabled: true,
        isRunning: false,
        lastRunAt: '2026-12-16T18:00:00.000Z',
        lastRunStatus: 'success',
        lastRunError: null,
        lastRunFound: 30,
        lastRunCreated: 2,
        lastRunUpdated: 1,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ]);
  });

  it('reports a run left as running by a stopped server as interrupted', async () => {
    prisma.scraperSource.findMany.mockResolvedValue([{ ...record, lastRunStatus: 'running' }]);

    const [source] = await service.list();

    expect(source.lastRunStatus).toBe('failed');
    expect(source.lastRunError).toBe(INTERRUPTED_RUN_ERROR);
  });

  it('shows a run in progress as running', async () => {
    engine.isRunning.mockReturnValue(true);
    prisma.scraperSource.findMany.mockResolvedValue([{ ...record, lastRunStatus: 'running' }]);

    const [source] = await service.list();

    expect(source.isRunning).toBe(true);
    expect(source.lastRunStatus).toBe('running');
  });

  it('creates a source with an id derived from its name', async () => {
    prisma.scraperSource.create.mockImplementation(async ({ data }) => ({
      ...record,
      ...data,
      lastRunAt: null,
      lastRunStatus: null,
      lastRunFound: null,
      lastRunCreated: null,
      lastRunUpdated: null,
    }));

    const created = await service.create(body);

    expect(prisma.scraperSource.create).toHaveBeenCalledWith({
      data: {
        id: 'anunturi-facultatea-de-stiinte-economice',
        name: body.name,
        faculty: 'FSEGA',
        url: body.url,
        maxPages: 3,
        selectors: body.selectors,
        enabled: true,
      },
    });
    expect(created.lastRunStatus).toBeNull();
  });

  it('rejects a duplicate name or URL', async () => {
    prisma.scraperSource.create.mockRejectedValue(prismaError('P2002'));

    await expect(service.create(body)).rejects.toBeInstanceOf(ConflictException);
  });

  it('disables a source', async () => {
    prisma.scraperSource.update.mockResolvedValue({ ...record, enabled: false });

    const updated = await service.update('ubb-fmi-students', { enabled: false });

    expect(prisma.scraperSource.update).toHaveBeenCalledWith({
      where: { id: 'ubb-fmi-students' },
      data: expect.objectContaining({ enabled: false, selectors: undefined }),
    });
    expect(updated.enabled).toBe(false);
  });

  it('returns 404 when updating a missing source', async () => {
    prisma.scraperSource.update.mockRejectedValue(prismaError('P2025'));

    await expect(service.update('missing', { enabled: true })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('runs a source and returns its new status', async () => {
    prisma.scraperSource.findUnique.mockResolvedValue(record);
    prisma.scraperSource.findUniqueOrThrow.mockResolvedValue({ ...record, lastRunCreated: 5 });

    const result = await service.run('ubb-fmi-students');

    expect(engine.runSource).toHaveBeenCalledWith(record);
    expect(result.lastRunCreated).toBe(5);
  });

  it('returns 404 when running a missing source', async () => {
    prisma.scraperSource.findUnique.mockResolvedValue(null);

    await expect(service.run('missing')).rejects.toBeInstanceOf(NotFoundException);
    expect(engine.runSource).not.toHaveBeenCalled();
  });
});
