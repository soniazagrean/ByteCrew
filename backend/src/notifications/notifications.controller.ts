import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    Query,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpdateNotificationPreferencesDto } from './dto/notification-preferences.dto';
import { NotificationQueryDto } from './dto/notification-query.dto';
import { NotificationsService } from './notifications.service';

interface AuthUser {
    id: string;
}

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
    constructor(private readonly notificationsService: NotificationsService) {}

    @Get()
    @ApiOperation({ summary: 'List notifications for the authenticated user' })
    findAll(
        @CurrentUser() user: AuthUser,
        @Query() query: NotificationQueryDto,
    ) {
        return this.notificationsService.findForUser(user.id, query);
    }

    @Patch('read-all')
    @ApiOperation({ summary: 'Mark all notifications as read' })
    markAllAsRead(@CurrentUser() user: AuthUser) {
        return this.notificationsService.markAllAsRead(user.id);
    }

    @Patch(':id/read')
    @ApiOperation({ summary: 'Mark a single notification as read' })
    markAsRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
        return this.notificationsService.markAsRead(user.id, id);
    }

    @Get('preferences')
    @ApiOperation({ summary: 'Get notification preferences' })
    getPreferences(@CurrentUser() user: AuthUser) {
        return this.notificationsService.getPreferences(user.id);
    }

    @Patch('preferences')
    @ApiOperation({ summary: 'Update notification preferences' })
    updatePreferences(
        @CurrentUser() user: AuthUser,
        @Body() dto: UpdateNotificationPreferencesDto,
    ) {
        return this.notificationsService.updatePreferences(user.id, dto);
    }
}