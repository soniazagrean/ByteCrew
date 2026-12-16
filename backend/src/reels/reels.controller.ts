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
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CommentsModerationService } from './comments-moderation.service';
import { CommentDto, CreateCommentDto, ListCommentsDto, PaginatedCommentsDto } from './dto/comment.dto';
import { CreateReelDto, CreateReelUploadDto } from './dto/create-reel.dto';
import { ListReelsDto } from './dto/list-reels.dto';
import { PaginatedReelsDto, ReelLikeResponseDto, ReelResponseDto } from './dto/reel-response.dto';
import { ReelReportDto, ReportReelDto } from './dto/report-reel.dto';
import { ReelsService } from './reels.service';
import { ReelFilePipe } from './upload/reel-file.pipe';
import { REEL_VIDEO_FIELD, ValidatedVideoFile } from './upload/reel-upload.constants';
import { TempUploadCleanupInterceptor } from './upload/temp-upload-cleanup.interceptor';

@ApiTags('reels')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('reels')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class ReelsController {
  constructor(
    private readonly reelsService: ReelsService,
    private readonly moderation: CommentsModerationService,
  ) {}

  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: CreateReelUploadDto })
  @UseInterceptors(TempUploadCleanupInterceptor, FileInterceptor(REEL_VIDEO_FIELD))
  upload(
    @CurrentUser() author: AuthUser,
    @UploadedFile(ReelFilePipe) file: ValidatedVideoFile,
    @Body() dto: CreateReelDto,
  ): Promise<ReelResponseDto> {
    return this.reelsService.upload(author.id, file, dto.caption);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListReelsDto): Promise<PaginatedReelsDto> {
    return this.reelsService.list(query, user.id);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<ReelResponseDto> {
    return this.reelsService.findOne(id, user.id);
  }

  @Post(':id/like')
  @HttpCode(HttpStatus.OK)
  like(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<ReelLikeResponseDto> {
    return this.reelsService.setLiked(id, user.id, true);
  }

  @Delete(':id/like')
  unlike(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<ReelLikeResponseDto> {
    return this.reelsService.setLiked(id, user.id, false);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.reelsService.remove(id, user.id);
  }

  @Get(':id/comments')
  listComments(@Param('id', ParseUUIDPipe) id: string, @Query() query: ListCommentsDto): Promise<PaginatedCommentsDto> {
    return this.moderation.listComments(id, query);
  }

  @Post(':id/comments')
  @HttpCode(HttpStatus.CREATED)
  addComment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateCommentDto,
  ): Promise<CommentDto> {
    return this.moderation.addComment(id, user.id, dto.body);
  }

  @Delete(':id/comments/:commentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteComment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('commentId', ParseUUIDPipe) commentId: string,
  ): Promise<void> {
    return this.moderation.deleteComment(id, commentId, user.id);
  }

  @Post(':id/reports')
  @HttpCode(HttpStatus.CREATED)
  report(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReportReelDto,
  ): Promise<ReelReportDto> {
    return this.moderation.report(id, user.id, dto);
  }
}
