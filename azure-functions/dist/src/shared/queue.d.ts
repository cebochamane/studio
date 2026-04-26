/**
 * Azure Storage Queue utilities
 */
import { QueueMessage } from './types';
export declare function sendQueueMessage(message: QueueMessage): Promise<void>;
export declare function receiveQueueMessage(): Promise<{
    id: string;
    body: QueueMessage;
} | null>;
export declare function deleteQueueMessage(messageId: string, popReceipt: string): Promise<void>;
