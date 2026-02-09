import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
  namespace: '/chat',
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);
  private userSockets: Map<string, string> = new Map(); 

  constructor(private jwtService: JwtService) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth.token || client.handshake.headers.authorization;
      
      if (!token) {
        this.logger.warn(`Client ${client.id} connection rejected: No token`);
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token.replace('Bearer ', ''));
      const userId = payload.sub;

      this.userSockets.set(userId, client.id);
      client.data.userId = userId;

      client.join(`user:${userId}`);

      this.logger.log(`Client connected: ${client.id}, User: ${userId}`);
      
      this.server.emit('user:online', { userId });

    } catch (error) {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    
    if (userId) {
      this.userSockets.delete(userId);
      this.server.emit('user:offline', { userId });
      this.logger.log(`Client disconnected: ${client.id}, User: ${userId}`);
    }
  }

  @SubscribeMessage('typing:start')
  handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { receiverId: string }
  ) {
    const userId = client.data.userId;
    const receiverSocketId = this.userSockets.get(data.receiverId);

    if (receiverSocketId) {
      this.server.to(receiverSocketId).emit('typing:start', { userId });
    }
  }

  @SubscribeMessage('typing:stop')
  handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { receiverId: string }
  ) {
    const userId = client.data.userId;
    const receiverSocketId = this.userSockets.get(data.receiverId);

    if (receiverSocketId) {
      this.server.to(receiverSocketId).emit('typing:stop', { userId });
    }
  }

  sendNotificationToUser(userId: string, notification: any) {
    this.server.to(`user:${userId}`).emit('notification', notification);
    this.logger.log(`Notification sent to user ${userId}`);
  }

  sendNewMessage(userId: string, message: any) {
    this.server.to(`user:${userId}`).emit('message:new', message);
    this.logger.log(`New message notification sent to user ${userId}`);
  }

  sendMessageRead(userId: string, data: any) {
    this.server.to(`user:${userId}`).emit('message:read', data);
    this.logger.log(`Read receipt sent to user ${userId}`);
  }

  isUserOnline(userId: string): boolean {
    return this.userSockets.has(userId);
  }

  getOnlineUsers(): string[] {
    return Array.from(this.userSockets.keys());
  }
}