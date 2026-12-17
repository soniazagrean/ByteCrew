import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ScraperRunStatus, ScraperSource } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
  CreateScraperSourceDto,
  ScraperSourceResponseDto,
  UpdateScraperSourceDto,
} from './dto/scraper-source.dto';
import { ScraperEngineService } from './scraper/scraper-engine.service';
import { parseSelectors, ScraperSelectors, SELECTOR_KEYS } from './scraper/scraper-sources.config';

export const INTERRUPTED_RUN_ERROR = 'The run was interrupted before it finished.';

export function slugify(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return slug || 'source';
}

function storedSelectors(value: Prisma.JsonValue): ScraperSelectors {
  try {
    return parseSelectors(value);
  } catch {
    const record = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const selectors = {} as ScraperSelectors;
    for (const key of SELECTOR_KEYS) {
      const selector = (record as Record<string, unknown>)[key];
      selectors[key] = typeof selector === 'string' ? selector : '';
    }
    return selectors;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function isNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}

@Injectable()
export class ScraperSourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: ScraperEngineService,
  ) {}

  async list(): Promise<ScraperSourceResponseDto[]> {
    const sources = await this.prisma.scraperSource.findMany({
      orderBy: { createdAt: 'asc' },
    });
    return sources.map((source) => this.toResponse(source));
  }

  async create(dto: CreateScraperSourceDto): Promise<ScraperSourceResponseDto> {
    try {
      const source = await this.prisma.scraperSource.create({
        data: {
          id: slugify(dto.name),
          name: dto.name,
          faculty: dto.faculty,
          url: dto.url,
          maxPages: dto.maxPages ?? 3,
          selectors: { ...dto.selectors },
          enabled: dto.enabled ?? true,
        },
      });
      return this.toResponse(source);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A source with this name or URL already exists.');
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateScraperSourceDto): Promise<ScraperSourceResponseDto> {
    try {
      const source = await this.prisma.scraperSource.update({
        where: { id },
        data: {
          enabled: dto.enabled,
          name: dto.name,
          faculty: dto.faculty,
          url: dto.url,
          maxPages: dto.maxPages,
          selectors: dto.selectors ? { ...dto.selectors } : undefined,
        },
      });
      return this.toResponse(source);
    } catch (error) {
      if (isNotFound(error)) {
        throw new NotFoundException('Scraper source not found.');
      }
      if (isUniqueViolation(error)) {
        throw new ConflictException('A source with this URL already exists.');
      }
      throw error;
    }
  }

  async run(id: string): Promise<ScraperSourceResponseDto> {
    const source = await this.prisma.scraperSource.findUnique({ where: { id } });
    if (!source) {
      throw new NotFoundException('Scraper source not found.');
    }

    await this.engine.runSource(source);

    const updated = await this.prisma.scraperSource.findUniqueOrThrow({ where: { id } });
    return this.toResponse(updated);
  }

  private toResponse(source: ScraperSource): ScraperSourceResponseDto {
    const isRunning = this.engine.isRunning(source.id);
    const interrupted = source.lastRunStatus === ScraperRunStatus.running && !isRunning;

    return {
      id: source.id,
      name: source.name,
      faculty: source.faculty,
      url: source.url,
      maxPages: source.maxPages,
      selectors: storedSelectors(source.selectors),
      enabled: source.enabled,
      isRunning,
      lastRunAt: source.lastRunAt ? source.lastRunAt.toISOString() : null,
      lastRunStatus: interrupted ? ScraperRunStatus.failed : source.lastRunStatus,
      lastRunError: interrupted ? INTERRUPTED_RUN_ERROR : source.lastRunError,
      lastRunFound: source.lastRunFound,
      lastRunCreated: source.lastRunCreated,
      lastRunUpdated: source.lastRunUpdated,
      createdAt: source.createdAt.toISOString(),
    };
  }
}
