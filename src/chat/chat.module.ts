import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { Message, MessageSchema } from './schemas/message.schema';
import { UserModule } from '../user/user.module';
import { RabbitMQModule } from '../rabbitmq/rabbitmq.module';
import { NotificationModule } from '../notification/notification.module';
import { ChatConsumer } from '../rabbitmq/consumers/chat.consumer';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Message.name, schema: MessageSchema },
    ]),
    JwtModule.registerAsync({
      imports: [ConfigModule], 
      inject: [ConfigService], 
      useFactory: (configService: ConfigService) => ({ 
        secret: configService.get('JWT_SECRET') || 'defaultsecret',
        signOptions: { expiresIn: '1d' },
      }),
    }),
    UserModule,
    RabbitMQModule,
    NotificationModule,
  ],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway, ChatConsumer],
  exports: [ChatService, ChatGateway],
})
export class ChatModule {}