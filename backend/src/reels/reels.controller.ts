import {
  Body,
  Controller,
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
import { CreateReelDto, CreateReelUploadDto } from './dto/create-reel.dto';
import { ListReelsDto } from './dto/list-reels.dto';
import { PaginatedReelsDto, ReelResponseDto } from './dto/reel-response.dto';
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
  constructor(private readonly reelsService: ReelsService) {}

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
  list(@Query() query: ListReelsDto): Promise<PaginatedReelsDto> {
    return this.reelsService.list(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ReelResponseDto> {
    return this.reelsService.findOne(id);
  }
}
