import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import amqp, { Connection, Channel } from 'amqplib';

@Injectable()
export class RabbitMQService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitMQService.name);

  private connection!: Connection;
  private channel!: Channel;

  private readonly maxRetries = 5;
  private retryCount = 0;

  async onModuleInit() {
    await this.connect();
  }

  async onModuleDestroy() {
    await this.close();
  }

  private async connect() {
    try {
      const rabbitmqUrl =
        process.env.RABBITMQ_URL ?? 'amqp://rabbitmq:5672';

      this.logger.log(`Connecting to RabbitMQ at ${rabbitmqUrl}`);

      this.connection = await amqp.connect(rabbitmqUrl);
      this.channel = await this.connection.createChannel();

      // Exchanges
      await this.channel.assertExchange('chat', 'topic', { durable: true });
      await this.channel.assertExchange('notifications', 'fanout', {
        durable: true,
      });

      // Queues
      await this.channel.assertQueue('chat.messages', { durable: true });
      await this.channel.assertQueue('chat.notifications', { durable: true });
      await this.channel.assertQueue('chat.message_status', { durable: true });

      // Bindings
      await this.channel.bindQueue(
        'chat.messages',
        'chat',
        'message.send',
      );
      await this.channel.bindQueue(
        'chat.message_status',
        'chat',
        'message.status',
      );
      await this.channel.bindQueue(
        'chat.notifications',
        'notifications',
        '',
      );

      this.connection.on('error', (err) => {
        this.logger.error('RabbitMQ connection error', err);
      });

      this.connection.on('close', () => {
        this.logger.warn('RabbitMQ connection closed, reconnecting...');
        this.reconnect();
      });

      this.retryCount = 0;
      this.logger.log('✅ RabbitMQ connected');
    } catch (err) {
      this.logger.error('❌ Failed to connect to RabbitMQ', err);
      this.reconnect();
    }
  }

  private reconnect() {
    if (this.retryCount >= this.maxRetries) {
      this.logger.error('Max RabbitMQ reconnect attempts reached');
      return;
    }

    this.retryCount++;
    const delay = Math.min(1000 * 2 ** this.retryCount, 30000);

    this.logger.warn(
      `Retrying RabbitMQ connection in ${delay}ms (${this.retryCount}/${this.maxRetries})`,
    );

    setTimeout(() => this.connect(), delay);
  }

  async publishToExchange(
    exchange: string,
    routingKey: string,
    payload: unknown,
  ) {
    if (!this.channel) {
      throw new Error('RabbitMQ channel not initialized');
    }

    this.channel.publish(
      exchange,
      routingKey,
      Buffer.from(JSON.stringify(payload)),
      { persistent: true },
    );
  }

  async publishToQueue(queue: string, payload: unknown) {
    if (!this.channel) {
      throw new Error('RabbitMQ channel not initialized');
    }

    this.channel.sendToQueue(
      queue,
      Buffer.from(JSON.stringify(payload)),
      { persistent: true },
    );
  }

  async consume(
    queue: string,
    handler: (data: any) => Promise<void>,
  ) {
    if (!this.channel) {
      throw new Error('RabbitMQ channel not initialized');
    }

    await this.channel.consume(queue, async (msg) => {
      if (!msg) return;

      try {
        const content = JSON.parse(msg.content.toString());
        await handler(content);
        this.channel.ack(msg);
      } catch (err) {
        this.logger.error(`Error processing message from ${queue}`, err);
        this.channel.nack(msg, false, true);
      }
    });
  }

  private async close() {
    try {
      if (this.channel) await this.channel.close();
      if (this.connection) await this.connection.close();
      this.logger.log('RabbitMQ connection closed');
    } catch (err) {
      this.logger.error('Error closing RabbitMQ connection', err);
    }
  }
}
