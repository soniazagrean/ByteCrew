import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpdateNotificationPreferencesDto } from './dto/notification-preferences.dto';
import { NotificationQueryDto } from './dto/notification-query.dto';
import { SubscribePushDto, UnsubscribePushDto } from './dto/push-subscription.dto';
import { NotificationsService } from './notifications.service';
import { PushService } from './push.service';

interface AuthUser {
  id: string;
}

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly pushService: PushService,
  ) {}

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

  @Get('push/vapid-public-key')
  @ApiOperation({ summary: 'Get VAPID public key for web push subscriptions' })
  getVapidPublicKey() {
    return this.pushService.getPublicKey();
  }

  @Post('push/subscribe')
  @ApiOperation({ summary: 'Subscribe the authenticated user to web push' })
  subscribePush(
    @CurrentUser() user: AuthUser,
    @Body() dto: SubscribePushDto,
  ) {
    return this.pushService.subscribe(user.id, dto);
  }

  @Delete('push/unsubscribe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unsubscribe a web push endpoint' })
  unsubscribePush(
    @CurrentUser() user: AuthUser,
    @Body() dto: UnsubscribePushDto,
  ) {
    return this.pushService.unsubscribe(user.id, dto.endpoint);
  }
}
