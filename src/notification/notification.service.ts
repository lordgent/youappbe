import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Notification, NotificationType } from './schemas/notification.schema';

@Injectable()
export class NotificationService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<Notification>,
  ) {}

  async createNotification(data: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    data?: any;
  }) {
    const notification = await this.notificationModel.create(data);

    return {
      status: 200,
      data: notification,
      message: 'Notification created successfully',
      error: null,
    };
  }

  async getNotifications(userId: string, isRead?: boolean) {
    const query: any = { userId };
    
    if (isRead !== undefined) {
      query.isRead = isRead;
    }

    const notifications = await this.notificationModel
      .find(query)
      .sort({ createdAt: -1 })
      .limit(50);

    return {
      status: 200,
      data: notifications,
      message: 'Notifications retrieved successfully',
      error: null,
    };
  }

  async markAsRead(notificationId: string, userId: string) {
    const notification = await this.notificationModel.findOneAndUpdate(
      { _id: notificationId, userId },
      { isRead: true, readAt: new Date() },
      { new: true }
    );

    if (!notification) {
      return {
        status: 404,
        data: null,
        message: 'Notification not found',
        error: 'NotFound',
      };
    }

    return {
      status: 200,
      data: notification,
      message: 'Notification marked as read',
      error: null,
    };
  }

  async markAllAsRead(userId: string) {
    await this.notificationModel.updateMany(
      { userId, isRead: false },
      { isRead: true, readAt: new Date() }
    );

    return {
      status: 200,
      data: null,
      message: 'All notifications marked as read',
      error: null,
    };
  }

  async getUnreadCount(userId: string) {
    const count = await this.notificationModel.countDocuments({
      userId,
      isRead: false,
    });

    return {
      status: 200,
      data: { unreadCount: count },
      message: 'Unread count retrieved successfully',
      error: null,
    };
  }
}