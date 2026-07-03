"use strict";
/**
 * Azure Blob Storage utilities
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.downloadFile = exports.uploadToContainer = exports.deleteFile = exports.uploadFile = void 0;
const storage_blob_1 = require("@azure/storage-blob");
const env_1 = require("./env");
const uuid_1 = require("uuid");
let containerClient = null;
async function getContainerClient() {
    if (containerClient) {
        return containerClient;
    }
    const connStr = env_1.envConfig.get('storageConnectionString');
    if (!connStr) {
        throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');
    }
    const blobServiceClient = storage_blob_1.BlobServiceClient.fromConnectionString(connStr);
    const containerName = env_1.envConfig.get('blobContainerName') || 'lectures';
    containerClient = blobServiceClient.getContainerClient(containerName);
    // Create container if it doesn't exist
    try {
        await containerClient.create();
    }
    catch (error) {
        if (error.code !== 'ContainerAlreadyExists') {
            throw error;
        }
    }
    return containerClient;
}
async function uploadFile(fileBuffer, fileName) {
    const container = await getContainerClient();
    const blobName = fileName || `${Date.now()}-${(0, uuid_1.v4)()}.wav`;
    const blockBlobClient = container.getBlockBlobClient(blobName);
    await blockBlobClient.upload(fileBuffer, fileBuffer.length);
    return blockBlobClient.url;
}
exports.uploadFile = uploadFile;
async function deleteFile(blobUrl) {
    const container = await getContainerClient();
    // Extract blob name from URL
    const blobName = blobUrl.split('/').pop() || '';
    const blockBlobClient = container.getBlockBlobClient(blobName);
    await blockBlobClient.delete();
}
exports.deleteFile = deleteFile;
/**
 * Upload a buffer to an arbitrary container (not the default 'lectures' one).
 * The container is created with private access if it doesn't exist.
 */
async function uploadToContainer(containerName, blobName, data, contentType) {
    const connStr = env_1.envConfig.get('storageConnectionString');
    if (!connStr) {
        throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');
    }
    const blobServiceClient = storage_blob_1.BlobServiceClient.fromConnectionString(connStr);
    const container = blobServiceClient.getContainerClient(containerName);
    try {
        await container.create();
    }
    catch (error) {
        if (error.code !== 'ContainerAlreadyExists')
            throw error;
    }
    const blockBlobClient = container.getBlockBlobClient(blobName);
    await blockBlobClient.upload(data, data.length, {
        blobHTTPHeaders: contentType ? { blobContentType: contentType } : undefined,
    });
    return blockBlobClient.url;
}
exports.uploadToContainer = uploadToContainer;
async function downloadFile(blobUrl) {
    const container = await getContainerClient();
    // Extract blob name from URL
    const blobName = blobUrl.split('/').pop() || '';
    const blockBlobClient = container.getBlockBlobClient(blobName);
    const downloadBlockBlobResponse = await blockBlobClient.download(0);
    const chunks = [];
    for await (const chunk of downloadBlockBlobResponse.readableStreamBody || []) {
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}
exports.downloadFile = downloadFile;
//# sourceMappingURL=blob.js.map