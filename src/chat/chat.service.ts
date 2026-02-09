import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Message, MessageStatus } from './schemas/message.schema';
import { User } from '../user/schemas/user.schema';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';
import { SendMessageDto } from './dto/send-message.dto';
import { GetMessagesDto } from './dto/get-messages.dto';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Message.name)
    private readonly messageModel: Model<Message>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    private readonly rabbitMQService: RabbitMQService,
  ) {}

  async sendMessage(senderId: string, dto: SendMessageDto) {
    const sender = await this.userModel.findById(senderId);
    if (!sender) {
      throw new NotFoundException('Sender not found');
    }

    const receiver = await this.userModel.findById(dto.receiverId);
    if (!receiver) {
      throw new NotFoundException('Receiver not found');
    }

    if (senderId === dto.receiverId) {
      throw new BadRequestException('Cannot send message to yourself');
    }

    const message = await this.messageModel.create({
      senderId: new Types.ObjectId(senderId),
      receiverId: new Types.ObjectId(dto.receiverId),
      content: dto.content,
      status: MessageStatus.SENT,
    });

    await this.rabbitMQService.publishToExchange('chat', 'message.send', {
      messageId: message._id.toString(),
      senderId: sender._id.toString(),
      senderName: sender.name,
      senderEmail: sender.email,
      receiverId: receiver._id.toString(),
      receiverName: receiver.name,
      receiverEmail: receiver.email,
      content: dto.content,
      timestamp: message.readAt,
    });

    const populatedMessage = await this.messageModel
      .findById(message._id)
      .populate('senderId', 'name email')
      .populate('receiverId', 'name email');

    return {
      status: 200,
      data: populatedMessage,
      message: 'Message sent successfully',
      error: null,
    };
  }

  async getMessages(currentUserId: string, dto: GetMessagesDto) {
  const { userId, page = 1, limit = 50 } = dto;

  const currentUser = await this.userModel.findById(currentUserId);
  const otherUser = await this.userModel.findById(userId);

  if (!currentUser || !otherUser) {
    throw new NotFoundException('User not found');
  }

  const currentObjId = new Types.ObjectId(currentUserId);
  const otherObjId = new Types.ObjectId(userId);

  const skip = (page - 1) * limit;

  const query = {
    $or: [
      { senderId: currentObjId, receiverId: otherObjId },
      { senderId: otherObjId, receiverId: currentObjId },
    ],
  };

  const messages = await this.messageModel
    .find(query)
    .sort({ createdAt: -1 }) 
    .skip(skip)
    .limit(limit)
    .populate('senderId', 'name email')
    .populate('receiverId', 'name email');

  const total = await this.messageModel.countDocuments(query);

  return {
    status: 200,
    data: {
      messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
    message: 'Messages retrieved successfully',
    error: null,
  };
}

  async getConversations(userId: string) {
    const conversations = await this.messageModel.aggregate([
      {
        $match: {
          $or: [
            { senderId: new Types.ObjectId(userId) },
            { receiverId: new Types.ObjectId(userId) },
          ],
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $group: {
          _id: {
            $cond: [
              { $eq: ['$senderId', new Types.ObjectId(userId)] },
              '$receiverId',
              '$senderId',
            ],
          },
          lastMessage: { $first: '$$ROOT' },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$receiverId', new Types.ObjectId(userId)] },
                    { $eq: ['$isRead', false] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: '$user',
      },
      {
        $project: {
          userId: '$_id',
          userName: '$user.name',
          userEmail: '$user.email',
          lastMessage: '$lastMessage.content',
          lastMessageAt: '$lastMessage.createdAt',
          unreadCount: 1,
        },
      },
      {
        $sort: { lastMessageAt: -1 },
      },
    ]);

    return {
      status: 200,
      data: conversations,
      message: 'Conversations retrieved successfully',
      error: null,
    };
  }

  async markAsRead(messageId: string, userId: string) {
    const message = await this.messageModel.findById(messageId);

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    if (message.receiverId.toString() !== userId) {
      throw new BadRequestException('You can only mark your received messages as read');
    }

    if (message.isRead) {
      return {
        status: 200,
        data: message,
        message: 'Message already marked as read',
        error: null,
      };
    }

    message.isRead = true;
    message.readAt = new Date();
    message.status = MessageStatus.READ;
    await message.save();

    await this.rabbitMQService.publishToExchange('chat', 'message.status', {
      messageId: message._id.toString(),
      senderId: message.senderId.toString(),
      receiverId: message.receiverId.toString(),
      status: 'read',
      readAt: message.readAt,
    });

    return {
      status: 200,
      data: message,
      message: 'Message marked as read',
      error: null,
    };
  }

  async getUnreadCount(userId: string) {
    const count = await this.messageModel.countDocuments({
      receiverId: userId,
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