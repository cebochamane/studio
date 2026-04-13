/**
 * Azure Storage Queue Operations
 * Send and manage messages in storage queues
 */

import { QueueServiceClient, QueueClient } from '@azure/storage-queue';
import { envConfig } from './env';
import { Logger, StorageError } from './errors';
import { QueueMessage } from './types';

class QueueManager {
  private client: QueueServiceClient | null = null;
  private queueClient: QueueClient | null = null;

  private getClient(): QueueServiceClient {
    if (!this.client) {
      const connectionString = envConfig.get('AZURE_STORAGE_CONNECTION_STRING');
      this.client = QueueServiceClient.fromConnectionString(connectionString);
    }
    return this.client;
  }

  private async getQueueClient(queueName: string): Promise<QueueClient> {
    const client = this.getClient();
    const queueClient = client.getQueueClient(queueName);

    try {
      await queueClient.createIfNotExists();
    } catch (error) {
      Logger.warn(null, 'Queue might already exist', error);
    }

    return queueClient;
  }

  async sendMessage(message: QueueMessage, queueName?: string): Promise<void> {
    try {
      const queue = queueName || envConfig.get('AZURE_STORAGE_QUEUE_NAME');
      const queueClient = await this.getQueueClient(queue);
      const messageText = JSON.stringify(message);
      const encodedMessage = Buffer.from(messageText).toString('base64');

      await queueClient.sendMessage(encodedMessage);

      Logger.info(null, 'Message sent to queue', { queue, messageId: message.lectureId });
    } catch (error) {
      throw new StorageError('Failed to send message to queue', error);
    }
  }

  async receiveMessages(queueName?: string, maxMessages: number = 1): Promise<any[]> {
    try {
      const queue = queueName || envConfig.get('AZURE_STORAGE_QUEUE_NAME');
      const queueClient = await this.getQueueClient(queue);

      const messages = await queueClient.receiveMessages({
        numberOfMessages: maxMessages,
        visibilityTimeout: 300 // 5 minutes
      });

      return messages.peekedMessages || [];
    } catch (error) {
      throw new StorageError('Failed to receive messages from queue', error);
    }
  }

  async deleteMessage(queueName: string, messageId: string, popReceipt: string): Promise<void> {
    try {
      const queueClient = await this.getQueueClient(queueName);
      await queueClient.deleteMessage(messageId, popReceipt);

      Logger.info(null, 'Message deleted from queue', { queueName, messageId });
    } catch (error) {
      throw new StorageError('Failed to delete message from queue', error);
    }
  }

  async updateMessageVisibility(
    queueName: string,
    messageId: string,
    popReceipt: string,
    visibilityTimeout: number = 0
  ): Promise<void> {
    try {
      const queueClient = await this.getQueueClient(queueName);
      await queueClient.updateMessage(messageId, popReceipt, {
        visibilityTimeout
      });

      Logger.info(null, 'Message visibility updated', { queueName, messageId });
    } catch (error) {
      throw new StorageError('Failed to update message visibility', error);
    }
  }
}

export const queueManager = new QueueManager();

export async function sendQueueMessage(message: QueueMessage, queueName?: string): Promise<void> {
  return queueManager.sendMessage(message, queueName);
}

export async function receiveQueueMessages(queueName?: string, maxMessages?: number): Promise<any[]> {
  return queueManager.receiveMessages(queueName, maxMessages);
}

export async function deleteQueueMessage(
  queueName: string,
  messageId: string,
  popReceipt: string
): Promise<void> {
  return queueManager.deleteMessage(queueName, messageId, popReceipt);
}
