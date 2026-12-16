import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  CreateScraperSourceDto,
  ScraperSourceResponseDto,
  UpdateScraperSourceDto,
} from './dto/scraper-source.dto';
import { ScraperSourcesService } from './sources.service';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.admin)
@Controller('admin/scraper-sources')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
export class ScraperSourcesController {
  constructor(private readonly sources: ScraperSourcesService) {}

  @Get()
  @ApiOperation({ summary: 'List scraper sources with their last run status' })
  @ApiOkResponse({ type: [ScraperSourceResponseDto] })
  list(): Promise<ScraperSourceResponseDto[]> {
    return this.sources.list();
  }

  @Post()
  @ApiOperation({ summary: 'Add a scraper source' })
  @ApiOkResponse({ type: ScraperSourceResponseDto })
  create(@Body() dto: CreateScraperSourceDto): Promise<ScraperSourceResponseDto> {
    return this.sources.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Enable, disable or edit a scraper source' })
  @ApiOkResponse({ type: ScraperSourceResponseDto })
  update(@Param('id') id: string, @Body() dto: UpdateScraperSourceDto): Promise<ScraperSourceResponseDto> {
    return this.sources.update(id, dto);
  }

  @Post(':id/run')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Scrape a source now and return its updated status' })
  @ApiOkResponse({ type: ScraperSourceResponseDto })
  run(@Param('id') id: string): Promise<ScraperSourceResponseDto> {
    return this.sources.run(id);
  }
}
