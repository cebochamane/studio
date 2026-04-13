/**
 * Azure Blob Storage Operations
 * Upload, download, and delete files from blob storage
 */

import { BlobServiceClient, BlockBlobClient } from '@azure/storage-blob';
import { Readable } from 'stream';
import { envConfig } from './env';
import { Logger, StorageError } from './errors';

class BlobManager {
  private client: BlobServiceClient | null = null;

  private getClient(): BlobServiceClient {
    if (!this.client) {
      const connectionString = envConfig.get('AZURE_STORAGE_CONNECTION_STRING');
      this.client = BlobServiceClient.fromConnectionString(connectionString);
    }
    return this.client;
  }

  async uploadFile(
    fileName: string,
    fileContent: Buffer | string | Readable,
    contentType: string = 'application/octet-stream'
  ): Promise<{ blobUrl: string; blobName: string }> {
    try {
      const containerName = envConfig.get('BLOB_CONTAINER_NAME');
      const client = this.getClient();
      const containerClient = client.getContainerClient(containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(fileName);

      const options = {
        blobHTTPHeaders: {
          blobContentType: contentType
        }
      };

      await blockBlobClient.upload(fileContent, Buffer.byteLength(fileContent as any), options);

      return {
        blobName: fileName,
        blobUrl: blockBlobClient.url
      };
    } catch (error) {
      throw new StorageError('Failed to upload file to blob storage', error);
    }
  }

  async downloadFile(blobName: string): Promise<Buffer> {
    try {
      const containerName = envConfig.get('BLOB_CONTAINER_NAME');
      const client = this.getClient();
      const containerClient = client.getContainerClient(containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(blobName);

      const downloadBlockBlobResponse = await blockBlobClient.download();
      const downloadedData = await streamToBuffer(downloadBlockBlobResponse.readableStreamBody!);

      return downloadedData;
    } catch (error) {
      throw new StorageError('Failed to download file from blob storage', error);
    }
  }

  async deleteFile(blobName: string): Promise<void> {
    try {
      const containerName = envConfig.get('BLOB_CONTAINER_NAME');
      const client = this.getClient();
      const containerClient = client.getContainerClient(containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(blobName);

      await blockBlobClient.delete();
    } catch (error) {
      throw new StorageError('Failed to delete file from blob storage', error);
    }
  }

  async fileExists(blobName: string): Promise<boolean> {
    try {
      const containerName = envConfig.get('BLOB_CONTAINER_NAME');
      const client = this.getClient();
      const containerClient = client.getContainerClient(containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(blobName);

      return await blockBlobClient.exists();
    } catch (error) {
      throw new StorageError('Failed to check if file exists in blob storage', error);
    }
  }

  async getFileUrl(blobName: string): Promise<string> {
    try {
      const containerName = envConfig.get('BLOB_CONTAINER_NAME');
      const client = this.getClient();
      const containerClient = client.getContainerClient(containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(blobName);

      return blockBlobClient.url;
    } catch (error) {
      throw new StorageError('Failed to get file URL', error);
    }
  }

  extractBlobNameFromUrl(url: string): string {
    const containerName = envConfig.get('BLOB_CONTAINER_NAME');
    const match = url.match(new RegExp(`${containerName}/(.+?)($|\\?)`));
    return match ? match[1] : '';
  }
}

async function streamToBuffer(readableStream: NodeJS.ReadableStream): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    readableStream.on('data', (data) => {
      chunks.push(data instanceof Buffer ? data : Buffer.from(data));
    });
    readableStream.on('end', () => {
      resolve(Buffer.concat(chunks));
    });
    readableStream.on('error', reject);
  });
}

export const blobManager = new BlobManager();

export async function uploadFile(
  fileName: string,
  fileContent: Buffer | string | Readable,
  contentType?: string
): Promise<{ blobUrl: string; blobName: string }> {
  return blobManager.uploadFile(fileName, fileContent, contentType);
}

export async function downloadFile(blobName: string): Promise<Buffer> {
  return blobManager.downloadFile(blobName);
}

export async function deleteFile(blobName: string): Promise<void> {
  return blobManager.deleteFile(blobName);
}

export async function getFileUrl(blobName: string): Promise<string> {
  return blobManager.getFileUrl(blobName);
}
