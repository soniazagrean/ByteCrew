import { Body, Controller, Get, Param, ParseEnumPipe, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminService } from './admin.service';
import { AuditLogService } from './audit-log.service';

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

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.admin)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly audit: AuditLogService,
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
}
