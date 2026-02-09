import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { RabbitMQService } from '../rabbitmq.service';
import { NotificationService } from '../../notification/notification.service';
import { ChatGateway } from '../../chat/chat.gateway';
import { NotificationType } from '../../notification/schemas/notification.schema';

@Injectable()
export class ChatConsumer implements OnModuleInit {
  private readonly logger = new Logger(ChatConsumer.name);
  private initAttempts = 0;
  private readonly maxRetries = 10;

  constructor(
    private readonly rabbitMQService: RabbitMQService,
    private readonly notificationService: NotificationService,
    private readonly chatGateway: ChatGateway,
  ) {}

  async onModuleInit() {
    await this.initializeConsumers();
  }

  // ✅ Tambahkan retry logic
  private async initializeConsumers() {
    try {
      this.initAttempts++;
      await this.consumeNewMessages();
      await this.consumeMessageStatus();
      this.logger.log('✅ Chat consumers initialized successfully');
    } catch (error) {
      this.logger.warn(
        `⚠️ Could not initialize RabbitMQ consumers (attempt ${this.initAttempts}/${this.maxRetries})`
      );
      this.logger.warn(error.message);

      if (this.initAttempts < this.maxRetries) {
        const retryDelay = Math.min(5000 * this.initAttempts, 30000); // Max 30s
        this.logger.warn(`Retrying in ${retryDelay}ms...`);
        setTimeout(() => this.initializeConsumers(), retryDelay);
      } else {
        this.logger.error('❌ Max retries reached. Chat consumers will not be available.');
        this.logger.error('Please ensure RabbitMQ is running and restart the application.');
      }
    }
  }

  private async consumeNewMessages() {
    await this.rabbitMQService.consume('chat.messages', async (data) => {
      this.logger.log(`📨 Processing new message from ${data.senderName} to ${data.receiverName}`);

      try {
        await this.notificationService.createNotification({
          userId: data.receiverId,
          type: NotificationType.NEW_MESSAGE,
          title: 'New Message',
          message: `You have a new message from ${data.senderName}`,
          data: {
            messageId: data.messageId,
            senderId: data.senderId,
            senderName: data.senderName,
            content: data.content.substring(0, 50) + (data.content.length > 50 ? '...' : ''),
          },
        });

        await this.rabbitMQService.publishToExchange(
          'notifications',
          '',
          {
            userId: data.receiverId,
            type: 'new_message',
            title: 'New Message',
            message: `New message from ${data.senderName}`,
            data: {
              messageId: data.messageId,
              senderId: data.senderId,
              senderName: data.senderName,
              content: data.content,
              timestamp: data.timestamp,
            },
          }
        );

        if (this.chatGateway.isUserOnline(data.receiverId)) {
          this.chatGateway.sendNewMessage(data.receiverId, {
            messageId: data.messageId,
            senderId: data.senderId,
            senderName: data.senderName,
            content: data.content,
            timestamp: data.timestamp,
          });
        }

        this.logger.log(`✅ Notification sent to user ${data.receiverId}`);
      } catch (error) {
        this.logger.error(`❌ Failed to process new message:`, error.message);
        throw error;
      }
    });
  }

  private async consumeMessageStatus() {
    await this.rabbitMQService.consume('chat.message_status', async (data) => {
      this.logger.log(`📖 Processing message status update: ${data.status}`);

      try {
        if (data.status === 'read') {
          await this.notificationService.createNotification({
            userId: data.senderId,
            type: NotificationType.MESSAGE_READ,
            title: 'Message Read',
            message: 'Your message has been read',
            data: {
              messageId: data.messageId,
              readAt: data.readAt,
            },
          });

          if (this.chatGateway.isUserOnline(data.senderId)) {
            this.chatGateway.sendMessageRead(data.senderId, {
              messageId: data.messageId,
              readAt: data.readAt,
            });
          }

          this.logger.log(`✅ Read receipt notification sent to user ${data.senderId}`);
        }
      } catch (error) {
        this.logger.error(`❌ Failed to process message status:`, error.message);
        throw error;
      }
    });
  }
}