import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminService } from './admin.service';
import { AuditLogService } from './audit-log.service';
import {
  REEL_MODERATION_ACTIONS,
  REEL_MODERATION_VIEWS,
  ReelModerationAction,
  ReelModerationService,
  ReelModerationView,
} from './reel-moderation.service';

class BanDto {
  @IsBoolean()
  banned!: boolean;
}

class RoleDto {
  @IsEnum(UserRole)
  role!: UserRole;
}

class ReviewReportDto {
  @IsOptional()
  @IsBoolean()
  removeContent?: boolean;
}

class ReelModerationQueryDto {
  @IsOptional()
  @IsIn(REEL_MODERATION_VIEWS)
  view?: ReelModerationView;
}

class ModerateReelDto {
  @IsIn(REEL_MODERATION_ACTIONS)
  action!: ReelModerationAction;
}

class WarnAuthorDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  message!: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.admin)
@Controller('admin')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly audit: AuditLogService,
    private readonly reelModeration: ReelModerationService,
  ) {}

  @Get('access-check')
  @ApiOperation({ summary: 'Verify admin role access' })
  checkAdminAccess(@CurrentUser() user: AuthUser) {
    return { ok: true, adminId: user.id, role: user.role };
  }

  @Get('users')
  @ApiOperation({ summary: 'List users' })
  listUsers() {
    return this.admin.listUsers();
  }

  @Patch('users/:id/ban')
  @ApiOperation({ summary: 'Ban or unban a user' })
  ban(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: BanDto) {
    return this.admin.setBanned(user.id, id, dto.banned);
  }

  @Patch('users/:id/role')
  @ApiOperation({ summary: 'Change a user role' })
  changeRole(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: RoleDto) {
    return this.admin.setRole(user.id, id, dto.role);
  }

  @Get('reports')
  @ApiOperation({ summary: 'List open reports on documents and reels' })
  listReports() {
    return this.admin.listReports();
  }

  @Patch('reports/:type/:id')
  @ApiOperation({ summary: 'Resolve a report, optionally removing the reported content' })
  reviewReport(
    @CurrentUser() user: AuthUser,
    @Param('type', new ParseEnumPipe(['document', 'reel'])) type: 'document' | 'reel',
    @Param('id') id: string,
    @Body() dto: ReviewReportDto,
  ) {
    return this.admin.reviewReport(user.id, type, id, dto.removeContent ?? false);
  }

  @Get('audit-log')
  @ApiOperation({ summary: 'List recent admin actions, newest first' })
  listAuditLog() {
    return this.audit.list();
  }

  @Get('reels')
  @ApiOperation({ summary: 'List reels for moderation: flagged (default), hidden, removed or all' })
  listReels(@Query() query: ReelModerationQueryDto) {
    return this.reelModeration.list(query.view ?? 'flagged');
  }

  @Patch('reels/:id')
  @ApiOperation({ summary: 'Hide, remove or restore a reel; closes its open reports' })
  moderateReel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateReelDto) {
    return this.reelModeration.moderate(user.id, id, dto.action);
  }

  @Post('reels/:id/warn')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Send a warning notification to the reel's author" })
  warnAuthor(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: WarnAuthorDto) {
    return this.reelModeration.warnAuthor(user.id, id, dto.message);
  }
}
