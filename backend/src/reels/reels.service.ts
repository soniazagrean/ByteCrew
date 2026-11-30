import { Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Reel, ReelStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import { rm } from 'fs/promises';
import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ListReelsDto } from './dto/list-reels.dto';
import { PaginatedReelsDto, ReelResponseDto } from './dto/reel-response.dto';
import { TranscodingService } from './transcoding.service';
import { ValidatedVideoFile } from './upload/reel-upload.constants';

@Injectable()
export class ReelsService {
  private readonly logger = new Logger(ReelsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly transcoding: TranscodingService,
  ) {}

  async upload(authorId: string, file: ValidatedVideoFile, caption?: string): Promise<ReelResponseDto> {
    let compressedPath: string | undefined;
    try {
      const compressed = await this.transcoding.compress(file);
      compressedPath = compressed.path;

      const videoKey = await this.store(compressed.path);
      try {
        const reel = await this.prisma.reel.create({
          data: {
            authorId,
            caption: caption || null,
            videoKey,
            durationSeconds: Math.round(compressed.durationSeconds * 100) / 100,
            width: compressed.width,
            height: compressed.height,
            sizeBytes: compressed.sizeBytes,
            originalSizeBytes: file.sizeBytes,
          },
        });
        return this.toResponse(reel);
      } catch (error) {
        await this.storage.deleteVideo(videoKey).catch((cleanupError: unknown) => {
          this.logger.error(`Could not remove orphaned video ${videoKey}: ${String(cleanupError)}`);
        });
        throw error;
      }
    } finally {
      await Promise.all([rm(file.path, { force: true }), compressedPath ? rm(compressedPath, { force: true }) : undefined]);
    }
  }

  async list(query: ListReelsDto): Promise<PaginatedReelsDto> {
    const limit = query.limit ?? 10;
    const rows = await this.prisma.reel.findMany({
      where: { status: ReelStatus.visible },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(query.cursor && { cursor: { id: query.cursor }, skip: 1 }),
    });
    const items = rows.slice(0, limit);
    return {
      items: items.map((reel) => this.toResponse(reel)),
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async findOne(id: string): Promise<ReelResponseDto> {
    const reel = await this.prisma.reel.findFirst({ where: { id, status: ReelStatus.visible } });
    if (!reel) {
      throw new NotFoundException('Reel not found.');
    }
    return this.toResponse(reel);
  }

  private async store(path: string): Promise<string> {
    try {
      const uploaded = await this.storage.uploadVideo(path, `${randomUUID()}.mp4`);
      return uploaded.public_id;
    } catch (error) {
      this.logger.error(`Video upload to storage failed: ${error instanceof Error ? error.message : String(error)}`);
      throw new ServiceUnavailableException('Video storage is temporarily unavailable. Please try again later.');
    }
  }

  private signedUrls(videoKey: string): { videoUrl: string; thumbnailUrl: string } {
    try {
      return {
        videoUrl: this.storage.generateVideoUrl(videoKey),
        thumbnailUrl: this.storage.generateVideoThumbnailUrl(videoKey),
      };
    } catch (error) {
      this.logger.error(`Could not sign video URLs: ${error instanceof Error ? error.message : String(error)}`);
      throw new ServiceUnavailableException('Video storage is temporarily unavailable. Please try again later.');
    }
  }

  private toResponse(reel: Reel): ReelResponseDto {
    return {
      id: reel.id,
      authorId: reel.authorId,
      caption: reel.caption,
      ...this.signedUrls(reel.videoKey),
      durationSeconds: reel.durationSeconds,
      width: reel.width,
      height: reel.height,
      sizeBytes: reel.sizeBytes,
      originalSizeBytes: reel.originalSizeBytes,
      createdAt: reel.createdAt,
    };
  }
}
