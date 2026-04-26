/**
 * Environment configuration and validation
 */

interface EnvConfig {
  sqlConnectionString: string;
  storageConnectionString: string;
  blobContainerName: string;
  storageQueueName: string;
  speechKey: string;
  speechRegion: string;
  openaiKey: string;
  openaiEndpoint: string;
  openaiDeployment: string;
  jwtSecret: string;
}

export class EnvironmentConfig {
  private config: Partial<EnvConfig> = {};

  constructor() {
    this.config = {
      sqlConnectionString: process.env.AZURE_SQL_CONNECTION_STRING,
      storageConnectionString: process.env.AZURE_STORAGE_CONNECTION_STRING,
      blobContainerName: process.env.BLOB_CONTAINER_NAME || 'lectures',
      storageQueueName: process.env.AZURE_STORAGE_QUEUE_NAME || 'process-lectures',
      speechKey: process.env.AZURE_SPEECH_KEY,
      speechRegion: process.env.AZURE_SPEECH_REGION || 'eastus',
      openaiKey: process.env.AZURE_OPENAI_API_KEY,
      openaiEndpoint: process.env.AZURE_OPENAI_ENDPOINT,
      openaiDeployment: process.env.AZURE_OPENAI_DEPLOYMENT_NAME || 'gpt-4',
      jwtSecret: process.env.JWT_SECRET
    };
  }

  validate(): { valid: boolean; missingVars: string[] } {
    const required = [
      'sqlConnection',
      'storageConnection',
      'speechKey',
      'speechRegion',
      'openaiKey',
      'openaiEndpoint',
      'jwtSecret'
    ];

    const missingVars = required.filter(key => !this.config[key as keyof EnvConfig]);

    return {
      valid: missingVars.length === 0,
      missingVars
    };
  }

  get(key: keyof EnvConfig): string {
    return this.config[key] || '';
  }

  getAll(): EnvConfig {
    return this.config as EnvConfig;
  }
}

export const envConfig = new EnvironmentConfig();
