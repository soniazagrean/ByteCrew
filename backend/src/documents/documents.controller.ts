import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { contentDisposition, DocumentsService } from './documents.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import {
  DocumentReportResponseDto,
  FavoriteStatusDto,
  RatingSummaryDto,
} from './dto/document-engagement-response.dto';
import { DocumentResponseDto } from './dto/document-response.dto';
import { PaginatedDocumentsDto } from './dto/paginated-documents.dto';
import { RateDocumentDto } from './dto/rate-document.dto';
import { ReportDocumentDto } from './dto/report-document.dto';
import { SearchDocumentsDto } from './dto/search-documents.dto';
import { FavoritesRatingsService } from './favorites-ratings.service';
import { DocumentFilePipe } from './upload/document-file.pipe';
import { DOCUMENT_FILE_FIELD, ValidatedDocumentFile } from './upload/upload.constants';
import { documentUploadOptions } from './upload/upload.options';

@ApiTags('documents')
@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documentsService: DocumentsService,
    private readonly favoritesRatingsService: FavoritesRatingsService,
  ) {}

  @Get()
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  findAll(@Query() query: SearchDocumentsDto): Promise<PaginatedDocumentsDto> {
    return this.documentsService.search(query);
  }

  @Get('favorites/me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List current user favorite documents' })
  listMyFavorites(@CurrentUser() user: AuthUser): Promise<DocumentResponseDto[]> {
    return this.favoritesRatingsService.listFavorites(user.id);
  }

  @Get(':id/download')
  getDownloadUrl(@Param('id', ParseUUIDPipe) id: string): Promise<{ url: string }> {
    return this.documentsService.getDownloadUrl(id);
  }

  @Get(':id/file')
  async downloadFile(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const file = await this.documentsService.getFile(id);
    return new StreamableFile(file.buffer, {
      type: file.contentType,
      disposition: contentDisposition(file.fileName),
      length: file.buffer.length,
    });
  }

  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor(DOCUMENT_FILE_FIELD, documentUploadOptions))
  upload(
    @UploadedFile(DocumentFilePipe) file: ValidatedDocumentFile,
    @Body(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
    metadata: CreateDocumentDto,
  ): Promise<DocumentResponseDto> {
    return this.documentsService.upload(file, metadata);
  }

  @Post(':id/favorite')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Add document to current user favorites' })
  addFavorite(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<FavoriteStatusDto> {
    return this.favoritesRatingsService.addFavorite(user.id, id);
  }

  @Delete(':id/favorite')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Remove document from current user favorites' })
  removeFavorite(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<FavoriteStatusDto> {
    return this.favoritesRatingsService.removeFavorite(user.id, id);
  }

  @Get(':id/rating')
  @ApiOperation({ summary: 'Get average rating (1-5) and count for a document' })
  getRating(@Param('id', ParseUUIDPipe) id: string): Promise<RatingSummaryDto> {
    return this.favoritesRatingsService.getRatingSummary(id);
  }

  @Put(':id/rating')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
  @ApiOperation({ summary: 'Rate a document from 1 to 5 (creates or updates user rating)' })
  rateDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: RateDocumentDto,
  ): Promise<RatingSummaryDto> {
    return this.favoritesRatingsService.rateDocument(user.id, id, dto);
  }

  @Delete(':id/rating')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Remove current user rating for a document' })
  removeRating(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<RatingSummaryDto> {
    return this.favoritesRatingsService.removeRating(user.id, id);
  }

  @Post(':id/report')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
  @ApiOperation({ summary: 'Report a document to the moderation queue' })
  reportDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: ReportDocumentDto,
  ): Promise<DocumentReportResponseDto> {
    return this.favoritesRatingsService.reportDocument(user.id, id, dto);
  }
}