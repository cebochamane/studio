"use strict";
/**
 * Azure Storage Queue utilities
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteQueueMessage = exports.sendToNamedQueue = exports.receiveQueueMessage = exports.sendQueueMessage = void 0;
const storage_queue_1 = require("@azure/storage-queue");
const env_1 = require("./env");
let queueClient = null;
async function getQueueClient() {
    if (queueClient) {
        return queueClient;
    }
    const connStr = env_1.envConfig.get('storageConnectionString');
    if (!connStr) {
        throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');
    }
    const queueServiceClient = storage_queue_1.QueueServiceClient.fromConnectionString(connStr);
    const queueName = env_1.envConfig.get('storageQueueName') || 'process-lectures';
    queueClient = queueServiceClient.getQueueClient(queueName);
    // Create queue if it doesn't exist
    try {
        await queueClient.create();
    }
    catch (error) {
        if (error.code !== 'QueueAlreadyExists') {
            throw error;
        }
    }
    return queueClient;
}
async function sendQueueMessage(message) {
    const queue = await getQueueClient();
    const messageText = JSON.stringify(message);
    await queue.sendMessage(Buffer.from(messageText).toString('base64'));
}
exports.sendQueueMessage = sendQueueMessage;
async function receiveQueueMessage() {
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
exports.receiveQueueMessage = receiveQueueMessage;
/**
 * Send a message to a named queue (not the default one from env config).
 * Creates the queue if it doesn't exist.
 */
async function sendToNamedQueue(queueName, message) {
    const connStr = env_1.envConfig.get('storageConnectionString');
    if (!connStr)
        throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');
    const serviceClient = storage_queue_1.QueueServiceClient.fromConnectionString(connStr);
    const queue = serviceClient.getQueueClient(queueName);
    try {
        await queue.create();
    }
    catch (error) {
        if (error.code !== 'QueueAlreadyExists')
            throw error;
    }
    await queue.sendMessage(Buffer.from(JSON.stringify(message)).toString('base64'));
}
exports.sendToNamedQueue = sendToNamedQueue;
async function deleteQueueMessage(messageId, popReceipt) {
    const queue = await getQueueClient();
    await queue.deleteMessage(messageId, popReceipt);
}
exports.deleteQueueMessage = deleteQueueMessage;
//# sourceMappingURL=queue.js.map