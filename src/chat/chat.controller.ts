import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { GetMessagesDto } from './dto/get-messages.dto';

@Controller('chat')
@UseGuards(AuthGuard('jwt'))
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('send')
  async sendMessage(@Req() req, @Body() dto: SendMessageDto) {
    return this.chatService.sendMessage(req.user.userId, dto);
  }

  @Get('messages')
  async getMessages(@Req() req, @Query() dto: GetMessagesDto) {
    return this.chatService.getMessages(req.user.userId, dto);
  }

  @Get('conversations')
  async getConversations(@Req() req) {
    return this.chatService.getConversations(req.user.userId);
  }

  @Patch('messages/:messageId/read')
  async markAsRead(@Req() req, @Param('messageId') messageId: string) {
    return this.chatService.markAsRead(messageId, req.user.userId);
  }

  @Get('unread-count')
  async getUnreadCount(@Req() req) {
    return this.chatService.getUnreadCount(req.user.userId);
  }
}