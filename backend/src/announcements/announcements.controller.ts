import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';

import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementBookmarksService } from './bookmarks.service';
import { AnnouncementQueryDto } from './dto/announcement-query.dto';
import { PaginatedAnnouncementsResponseDto } from './dto/announcement-response.dto';
import { BookmarkQueryDto, BookmarkStatusDto } from './dto/bookmark.dto';

@ApiTags('Announcements')
@ApiBearerAuth()
@Controller('announcements')
@UseGuards(JwtAuthGuard)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class AnnouncementsController {
  constructor(
    private readonly announcementsService: AnnouncementsService,
    private readonly bookmarksService: AnnouncementBookmarksService,
  ) {}

  @Get()
  @ApiOkResponse({
    type: PaginatedAnnouncementsResponseDto,
  })
  findAll(
    @Query() query: AnnouncementQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<PaginatedAnnouncementsResponseDto> {
    return this.announcementsService.findAll(query, user.id);
  }

  @Get('bookmarks')
  @ApiOperation({ summary: 'List announcements saved by the current user, newest first' })
  @ApiOkResponse({
    type: PaginatedAnnouncementsResponseDto,
  })
  listBookmarks(
    @Query() query: BookmarkQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<PaginatedAnnouncementsResponseDto> {
    return this.bookmarksService.list(user.id, query);
  }

  @Post(':id/bookmark')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save an announcement for the current user' })
  @ApiOkResponse({ type: BookmarkStatusDto })
  addBookmark(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<BookmarkStatusDto> {
    return this.bookmarksService.add(user.id, id);
  }

  @Delete(':id/bookmark')
  @ApiOperation({ summary: 'Remove an announcement from the current user saved list' })
  @ApiOkResponse({ type: BookmarkStatusDto })
  removeBookmark(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<BookmarkStatusDto> {
    return this.bookmarksService.remove(user.id, id);
  }
}
