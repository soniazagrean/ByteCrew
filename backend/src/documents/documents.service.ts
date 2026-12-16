import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Document, DocumentStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { AntivirusService } from '../integrations/antivirus/antivirus.service';
import { StorageService } from '../storage/storage.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { DocumentResponseDto } from './dto/document-response.dto';
import { PaginatedDocumentsDto } from './dto/paginated-documents.dto';
import { DocumentSortBy, SearchDocumentsDto } from './dto/search-documents.dto';
import { DOCUMENT_ALLOWED_TYPES, ValidatedDocumentFile } from './upload/upload.constants';

export interface DocumentFileDownload {
  buffer: Buffer;
  fileName: string;
  contentType: string;
}

function toDocumentResponseDto(document: Document): DocumentResponseDto {
  return {
    id: document.id,
    title: document.title,
    course: document.course,
    year: document.year,
    semester: document.semester,
    specialization: document.specialization,
    tags: document.tags,
    fileKey: document.fileKey,
    fileType: document.fileType,
    sizeBytes: document.sizeBytes,
    downloadCount: document.downloadCount,
    uploaderId: document.uploaderId,
    createdAt: document.createdAt,
  };
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly antivirus: AntivirusService,
    private readonly storage: StorageService,
    private readonly prisma: PrismaService,
  ) {}

  async upload(file: ValidatedDocumentFile, metadata: CreateDocumentDto): Promise<DocumentResponseDto> {
    const scan = await this.antivirus.scan(file.buffer);
    if (!scan.clean) {
      this.logger.warn(`Rejected infected upload: ${scan.signature} (${file.sizeBytes} bytes, .${file.ext})`);
      throw new UnprocessableEntityException('The file was rejected by the virus scanner.');
    }

    // Never use the client-supplied filename: store under a server-generated name.
    const uploaded = await this.storage.uploadDocument(file.buffer, `${randomUUID()}.${file.ext}`);

    try {
      const document = await this.prisma.document.create({
        data: {
          title: metadata.title,
          course: metadata.course,
          year: metadata.year,
          semester: metadata.semester,
          specialization: metadata.specialization,
          tags: metadata.tags ?? [],
          fileKey: uploaded.public_id,
          fileType: file.ext,
          sizeBytes: file.sizeBytes,
        },
      });
      return toDocumentResponseDto(document);
    } catch (error) {
      await this.removeOrphanedFile(uploaded.public_id);
      throw error;
    }
  }

  /** Best effort: a failed cleanup is logged and must not hide the original error. */
  private async removeOrphanedFile(fileKey: string): Promise<void> {
    try {
      await this.storage.deleteDocument(fileKey);
    } catch (error) {
      this.logger.error(`Could not delete orphaned file ${fileKey}: ${String(error)}`);
    }
  }

  async search(query: SearchDocumentsDto): Promise<PaginatedDocumentsDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const sortBy = query.sortBy ?? DocumentSortBy.NEWEST;

    const where: Prisma.DocumentWhereInput = {
      status: DocumentStatus.visible,
      ...(query.course && { course: { equals: query.course, mode: 'insensitive' } }),
      ...(query.year !== undefined && { year: query.year }),
      ...(query.specialization && { specialization: { equals: query.specialization, mode: 'insensitive' } }),
      ...(query.q && {
        OR: [{ title: { contains: query.q, mode: 'insensitive' } }, { tags: { has: query.q } }],
      }),
    };

    const orderBy: Prisma.DocumentOrderByWithRelationInput =
      sortBy === DocumentSortBy.MOST_DOWNLOADED ? { downloadCount: 'desc' } : { createdAt: 'desc' };

    const [items, total] = await Promise.all([
      this.prisma.document.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.document.count({ where }),
    ]);

    return {
      items: items.map(toDocumentResponseDto),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getDownloadUrl(id: string): Promise<{ url: string }> {
    const document = await this.prisma.document.findUnique({ where: { id } });
    if (!document || document.status !== DocumentStatus.visible) {
      throw new NotFoundException('Document not found.');
    }

    await this.prisma.document.update({
      where: { id },
      data: { downloadCount: { increment: 1 } },
    });

    return { url: this.storage.generateSignedUrl(document.fileKey, document.fileType) };
  }

  async getFile(id: string): Promise<DocumentFileDownload> {
    const document = await this.prisma.document.findUnique({ where: { id } });
    if (!document || document.status !== DocumentStatus.visible) {
      throw new NotFoundException('Document not found.');
    }

    const url = this.storage.generateSignedUrl(document.fileKey, document.fileType);
    const response = await fetch(url).catch((error: unknown) => {
      this.logger.error(`Could not reach document storage: ${String(error)}`);
      return null;
    });
    if (!response || !response.ok) {
      if (response) {
        this.logger.error(`Document storage responded with ${response.status} for ${document.id}`);
      }
      throw new ServiceUnavailableException('Document storage is temporarily unavailable. Please try again later.');
    }
    const buffer = Buffer.from(await response.arrayBuffer());

    await this.prisma.document.update({
      where: { id },
      data: { downloadCount: { increment: 1 } },
    });

    return {
      buffer,
      fileName: `${toFileBaseName(document.title)}.${document.fileType}`,
      contentType: DOCUMENT_ALLOWED_TYPES[document.fileType],
    };
  }
}

export function toFileBaseName(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/[^\P{Cc}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
    .trim();
  return cleaned || 'document';
}

export function contentDisposition(fileName: string): string {
  const asciiName = fileName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_');
  return `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
