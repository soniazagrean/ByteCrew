import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Put,
  Query,
  StreamableFile,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ExportFormat, ExportQueryDto, SemesterParamsDto, StudyYearParamsDto } from './dto/gpa-params.dto';
import { GpaOverviewDto, GpaSemesterDto } from './dto/gpa-semester.dto';
import { SaveSemesterDto } from './dto/save-semester.dto';
import { GpaExportService } from './gpa-export.service';
import { GpaSemestersService } from './gpa-semesters.service';

@ApiTags('gpa')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
@Controller('gpa')
export class GpaSemestersController {
  constructor(
    private readonly semesters: GpaSemestersService,
    private readonly exporter: GpaExportService,
  ) {}

  @Get('semesters')
  overview(@CurrentUser() user: AuthUser): Promise<GpaOverviewDto> {
    return this.semesters.overview(user.id);
  }

  @Put('semesters/:year/:semester')
  save(
    @CurrentUser() user: AuthUser,
    @Param() params: SemesterParamsDto,
    @Body() dto: SaveSemesterDto,
  ): Promise<GpaSemesterDto> {
    return this.semesters.save(user.id, params.year, params.semester, dto);
  }

  @Delete('semesters/:year/:semester')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Param() params: SemesterParamsDto): Promise<void> {
    return this.semesters.remove(user.id, params.year, params.semester);
  }

  @Get('semesters/:year/:semester/export')
  async exportSemester(
    @CurrentUser() user: AuthUser,
    @Param() params: SemesterParamsDto,
    @Query() query: ExportQueryDto,
  ): Promise<StreamableFile> {
    const overview = await this.semesters.semesterOverview(user.id, params.year, params.semester);
    return this.file(
      overview,
      query.format,
      `Media ponderată – Anul ${params.year}, Semestrul ${params.semester}`,
      `media-anul-${params.year}-semestrul-${params.semester}`,
      user,
    );
  }

  @Get('years/:year/export')
  async exportYear(
    @CurrentUser() user: AuthUser,
    @Param() params: StudyYearParamsDto,
    @Query() query: ExportQueryDto,
  ): Promise<StreamableFile> {
    const overview = await this.semesters.yearOverview(user.id, params.year);
    return this.file(overview, query.format, `Media ponderată – Anul ${params.year}`, `media-anul-${params.year}`, user);
  }

  @Get('export')
  async exportAll(@CurrentUser() user: AuthUser, @Query() query: ExportQueryDto): Promise<StreamableFile> {
    const overview = await this.semesters.overview(user.id);
    if (overview.semesters.length === 0) {
      throw new NotFoundException('No saved GPA yet.');
    }
    return this.file(overview, query.format, 'Situația mediilor', 'medii', user);
  }

  private async file(
    overview: GpaOverviewDto,
    format: ExportFormat,
    title: string,
    fileName: string,
    user: AuthUser,
  ): Promise<StreamableFile> {
    if (format === ExportFormat.CSV) {
      return new StreamableFile(this.exporter.toCsv(overview), {
        type: 'text/csv; charset=utf-8',
        disposition: `attachment; filename="${fileName}.csv"`,
      });
    }
    const pdf = await this.exporter.toPdf(overview, { title, email: user.email });
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="${fileName}.pdf"`,
    });
  }
}
