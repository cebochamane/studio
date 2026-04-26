/**
 * Azure Blob Storage utilities
 */
export declare function uploadFile(fileBuffer: Buffer, fileName?: string): Promise<string>;
export declare function deleteFile(blobUrl: string): Promise<void>;
export declare function downloadFile(blobUrl: string): Promise<Buffer>;
