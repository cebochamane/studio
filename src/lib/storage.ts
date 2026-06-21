/**
 * Azure Blob Storage Service
 *
 * Manages file uploads, downloads, and URL generation for Azure Blob Storage.
 * All credentials come from environment variables.
 *
 * Environment variables:
 * - VITE_AZURE_STORAGE_CONNECTION_STRING (for direct client access)
 * - VITE_AZURE_STORAGE_SAS_TOKEN (for SAS-based access)
 * - VITE_AZURE_STORAGE_ACCOUNT_NAME (for URL generation)
 */

import { BlobServiceClient, ContainerClient, AnonymousCredential, StorageSharedKeyCredential } from '@azure/storage-blob';

export interface StorageServiceConfig {
  connectionString?: string;
  accountName?: string;
  accountKey?: string;
  sasToken?: string;
}

export class StorageService {
  private client: BlobServiceClient | null = null;
  private config: StorageServiceConfig;
  private containers: Map<string, ContainerClient> = new Map();

  constructor(config?: Partial<StorageServiceConfig>) {
    this.config = {
      connectionString: config?.connectionString || import.meta.env.VITE_AZURE_STORAGE_CONNECTION_STRING || '',
      accountName: config?.accountName || import.meta.env.VITE_AZURE_STORAGE_ACCOUNT_NAME || '',
      accountKey: config?.accountKey || import.meta.env.VITE_AZURE_STORAGE_ACCOUNT_KEY || '',
      sasToken: config?.sasToken || import.meta.env.VITE_AZURE_STORAGE_SAS_TOKEN || '',
    };
  }

  private getClient(): BlobServiceClient {
    if (this.client) return this.client;

    // Prefer connection string
    if (this.config.connectionString) {
      this.client = BlobServiceClient.fromConnectionString(this.config.connectionString);
      return this.client;
    }

    // Fall back to shared key
    if (this.config.accountName && this.config.accountKey) {
      const credential = new StorageSharedKeyCredential(this.config.accountName, this.config.accountKey);
      this.client = new BlobServiceClient(
        `https://${this.config.accountName}.blob.core.windows.net`,
        credential
      );
      return this.client;
    }

    // Fall back to anonymous with SAS
    if (this.config.accountName && this.config.sasToken) {
      this.client = new BlobServiceClient(
        `https://${this.config.accountName}.blob.core.windows.net${this.config.sasToken}`,
        new AnonymousCredential()
      );
      return this.client;
    }

    throw new Error(
      'Azure Blob Storage not configured. Set VITE_AZURE_STORAGE_CONNECTION_STRING or VITE_AZURE_STORAGE_ACCOUNT_NAME environment variables.'
    );
  }

  private async getContainerClient(containerName: string): Promise<ContainerClient> {
    const cached = this.containers.get(containerName);
    if (cached) return cached;

    const client = this.getClient();
    const containerClient = client.getContainerClient(containerName);

    // Ensure container exists
    try {
      await containerClient.create();
    } catch (error: any) {
      if (error.code !== 'ContainerAlreadyExists') {
        throw error;
      }
    }

    this.containers.set(containerName, containerClient);
    return containerClient;
  }

  /**
   * Upload a file to blob storage.
   * @param file - The file to upload
   * @param blobPath - The path within the container (e.g., "documents/user123/file.pdf")
   * @param containerName - The container name (default: "uploads")
   * @returns The URL of the uploaded blob
   */
  async uploadFile(
    file: File | Buffer,
    blobPath: string,
    containerName: string = 'uploads'
  ): Promise<string> {
    const container = await this.getContainerClient(containerName);
    const blockBlobClient = container.getBlockBlobClient(blobPath);

    if (file instanceof File) {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      await blockBlobClient.uploadData(buffer, {
        blobHTTPHeaders: { blobContentType: file.type || 'application/octet-stream' },
      });
    } else {
      await blockBlobClient.uploadData(file, {
        blobHTTPHeaders: { blobContentType: 'application/octet-stream' },
      });
    }

    return blockBlobClient.url;
  }

  /**
   * Download a file from blob storage.
   * @param blobPath - The path within the container
   * @param containerName - The container name
   * @returns The file content as a Buffer
   */
  async downloadFile(
    blobPath: string,
    containerName: string = 'uploads'
  ): Promise<Buffer> {
    const container = await this.getContainerClient(containerName);
    const blockBlobClient = container.getBlockBlobClient(blobPath);

    const response = await blockBlobClient.download(0);
    const chunks: Buffer[] = [];

    for await (const chunk of response.readableStreamBody || []) {
      chunks.push(Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
  }

  /**
   * Delete a file from blob storage.
   * @param blobPath - The path within the container
   * @param containerName - The container name
   */
  async deleteFile(
    blobPath: string,
    containerName: string = 'uploads'
  ): Promise<void> {
    const container = await this.getContainerClient(containerName);
    const blockBlobClient = container.getBlockBlobClient(blobPath);
    await blockBlobClient.delete();
  }

  /**
   * Generate a shared access signature (SAS) URL for temporary access.
   * @param blobPath - The path within the container
   * @param containerName - The container name
   * @param expiresInSeconds - Expiration time in seconds (default: 3600 = 1 hour)
   * @returns A SAS URL with read permissions
   */
  async generateUrl(
    blobPath: string,
    containerName: string = 'uploads',
    expiresInSeconds: number = 3600
  ): Promise<string> {
    const container = await this.getContainerClient(containerName);
    const blockBlobClient = container.getBlockBlobClient(blobPath);

    if (blockBlobClient.url.includes('?')) {
      // Already has SAS token or is publicly accessible
      return blockBlobClient.url;
    }

    // Generate SAS URL server-side (the client shouldn't have account keys)
    // This calls the backend to generate a SAS URL
    const { apiPost } = await import('./api');
    const response = await apiPost<{ url: string }>('storage/sas-url', {
      blobPath,
      containerName,
      expiresInSeconds,
    });

    if (!response.success || !response.data) {
      throw new Error(response.error || 'Failed to generate SAS URL');
    }

    return response.data.url;
  }

  /**
   * List blobs in a container with optional prefix filter.
   */
  async listFiles(
    prefix: string = '',
    containerName: string = 'uploads'
  ): Promise<Array<{ name: string; url: string; size: number; lastModified: Date }>> {
    const container = await this.getContainerClient(containerName);
    const blobs: Array<{ name: string; url: string; size: number; lastModified: Date }> = [];

    for await (const blob of container.listBlobsFlat({ prefix })) {
      const blockBlobClient = container.getBlockBlobClient(blob.name);
      blobs.push({
        name: blob.name,
        url: blockBlobClient.url,
        size: blob.properties.contentLength || 0,
        lastModified: blob.properties.lastModified || new Date(),
      });
    }

    return blobs;
  }
}

// Singleton instance
let _storageService: StorageService | null = null;

export function getStorageService(): StorageService {
  if (!_storageService) {
    _storageService = new StorageService();
  }
  return _storageService;
}

export function setStorageService(service: StorageService): void {
  _storageService = service;
}

/**
 * Convenience function to upload a file.
 * Uses the singleton StorageService instance.
 */
export async function uploadFile(
  file: File | Buffer,
  blobPath: string,
  containerName?: string
): Promise<string> {
  return getStorageService().uploadFile(file, blobPath, containerName);
}

/**
 * Convenience function to download a file.
 */
export async function downloadFile(
  blobPath: string,
  containerName?: string
): Promise<Buffer> {
  return getStorageService().downloadFile(blobPath, containerName);
}

/**
 * Convenience function to delete a file.
 */
export async function deleteFile(
  blobPath: string,
  containerName?: string
): Promise<void> {
  return getStorageService().deleteFile(blobPath, containerName);
}

/**
 * Convenience function to generate a SAS URL.
 */
export async function generateUrl(
  blobPath: string,
  containerName?: string,
  expiresInSeconds?: number
): Promise<string> {
  return getStorageService().generateUrl(blobPath, containerName, expiresInSeconds);
}