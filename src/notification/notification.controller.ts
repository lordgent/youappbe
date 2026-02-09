import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  UseGuards,
  Req,
  ParseBoolPipe,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { NotificationService } from './notification.service';

@Controller('notifications')
@UseGuards(AuthGuard('jwt'))
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  async getNotifications(
    @Req() req,
    @Query('isRead', new ParseBoolPipe({ optional: true })) isRead?: boolean
  ) {
    return this.notificationService.getNotifications(req.user.sub, isRead);
  }

  @Patch(':id/read')
  async markAsRead(@Req() req, @Param('id') id: string) {
    return this.notificationService.markAsRead(id, req.user.sub);
  }

  @Patch('mark-all-read')
  async markAllAsRead(@Req() req) {
    return this.notificationService.markAllAsRead(req.user.sub);
  }

  @Get('unread-count')
  async getUnreadCount(@Req() req) {
    return this.notificationService.getUnreadCount(req.user.sub);
  }
}