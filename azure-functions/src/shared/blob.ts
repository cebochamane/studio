/**
 * Azure Blob Storage utilities
 */

import { BlobServiceClient, ContainerClient } from '@azure/storage-blob';
import { envConfig } from './env';
import { v4 as uuidv4 } from 'uuid';

let containerClient: ContainerClient | null = null;

async function getContainerClient(): Promise<ContainerClient> {
  if (containerClient) {
    return containerClient;
  }

  const connStr = envConfig.get('storageConnectionString');
  if (!connStr) {
    throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');
  }

  const blobServiceClient = BlobServiceClient.fromConnectionString(connStr);
  const containerName = envConfig.get('blobContainerName') || 'lectures';

  containerClient = blobServiceClient.getContainerClient(containerName);

  // Create container if it doesn't exist
  try {
    await containerClient.create();
  } catch (error: any) {
    if (error.code !== 'ContainerAlreadyExists') {
      throw error;
    }
  }

  return containerClient;
}

export async function uploadFile(fileBuffer: Buffer, fileName?: string): Promise<string> {
  const container = await getContainerClient();
  const blobName = fileName || `${Date.now()}-${uuidv4()}.wav`;

  const blockBlobClient = container.getBlockBlobClient(blobName);
  await blockBlobClient.upload(fileBuffer, fileBuffer.length);

  return blockBlobClient.url;
}

export async function deleteFile(blobUrl: string): Promise<void> {
  const container = await getContainerClient();
  
  // Extract blob name from URL
  const blobName = blobUrl.split('/').pop() || '';
  
  const blockBlobClient = container.getBlockBlobClient(blobName);
  await blockBlobClient.delete();
}

/**
 * Upload a buffer to an arbitrary container (not the default 'lectures' one).
 * The container is created with private access if it doesn't exist.
 */
export async function uploadToContainer(
  containerName: string,
  blobName: string,
  data: Buffer,
  contentType?: string
): Promise<string> {
  const connStr = envConfig.get('storageConnectionString');
  if (!connStr) {
    throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');
  }

  const blobServiceClient = BlobServiceClient.fromConnectionString(connStr);
  const container = blobServiceClient.getContainerClient(containerName);

  try {
    await container.create();
  } catch (error: any) {
    if (error.code !== 'ContainerAlreadyExists') throw error;
  }

  const blockBlobClient = container.getBlockBlobClient(blobName);
  await blockBlobClient.upload(data, data.length, {
    blobHTTPHeaders: contentType ? { blobContentType: contentType } : undefined,
  });

  return blockBlobClient.url;
}

export async function downloadFile(blobUrl: string): Promise<Buffer> {
  const container = await getContainerClient();
  
  // Extract blob name from URL
  const blobName = blobUrl.split('/').pop() || '';
  
  const blockBlobClient = container.getBlockBlobClient(blobName);
  const downloadBlockBlobResponse = await blockBlobClient.download(0);

  const chunks: any[] = [];
  for await (const chunk of downloadBlockBlobResponse.readableStreamBody || []) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}
