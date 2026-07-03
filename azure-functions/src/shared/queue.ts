/**
 * Azure Storage Queue utilities
 */

import { QueueClient, QueueServiceClient } from '@azure/storage-queue';
import { envConfig } from './env';
import { QueueMessage } from './types';

let queueClient: QueueClient | null = null;

async function getQueueClient(): Promise<QueueClient> {
  if (queueClient) {
    return queueClient;
  }

  const connStr = envConfig.get('storageConnectionString');
  if (!connStr) {
    throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');
  }

  const queueServiceClient = QueueServiceClient.fromConnectionString(connStr);
  const queueName = envConfig.get('storageQueueName') || 'process-lectures';

  queueClient = queueServiceClient.getQueueClient(queueName);

  // Create queue if it doesn't exist
  try {
    await queueClient.create();
  } catch (error: any) {
    if (error.code !== 'QueueAlreadyExists') {
      throw error;
    }
  }

  return queueClient;
}

export async function sendQueueMessage(message: QueueMessage): Promise<void> {
  const queue = await getQueueClient();
  const messageText = JSON.stringify(message);
  
  await queue.sendMessage(Buffer.from(messageText).toString('base64'));
}

export async function receiveQueueMessage(): Promise<{ id: string; body: QueueMessage } | null> {
  const queue = await getQueueClient();
  const messages = await queue.receiveMessages();

  if (messages.receivedMessageItems.length === 0) {
    return null;
  }

  const msg = messages.receivedMessageItems[0];
  const decodedBody = Buffer.from(msg.messageText || '', 'base64').toString('utf-8');

  return {
    id: msg.messageId,
    body: JSON.parse(decodedBody)
  };
}

/**
 * Send a message to a named queue (not the default one from env config).
 * Creates the queue if it doesn't exist.
 */
export async function sendToNamedQueue(queueName: string, message: unknown): Promise<void> {
  const connStr = envConfig.get('storageConnectionString');
  if (!connStr) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');

  const serviceClient = QueueServiceClient.fromConnectionString(connStr);
  const queue = serviceClient.getQueueClient(queueName);

  try {
    await queue.create();
  } catch (error: any) {
    if (error.code !== 'QueueAlreadyExists') throw error;
  }

  await queue.sendMessage(
    Buffer.from(JSON.stringify(message)).toString('base64')
  );
}

export async function deleteQueueMessage(messageId: string, popReceipt: string): Promise<void> {
  const queue = await getQueueClient();
  await queue.deleteMessage(messageId, popReceipt);
}
