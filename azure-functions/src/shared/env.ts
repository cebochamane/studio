/**
 * Environment Configuration
 * Validates and exports all environment variables required by the application
 */

interface EnvironmentConfig {
  AZURE_SQL_CONNECTION_STRING: string;
  AZURE_STORAGE_CONNECTION_STRING: string;
  AZURE_STORAGE_QUEUE_NAME: string;
  AZURE_SPEECH_KEY: string;
  AZURE_SPEECH_REGION: string;
  AZURE_OPENAI_API_KEY: string;
  AZURE_OPENAI_ENDPOINT: string;
  AZURE_OPENAI_DEPLOYMENT_NAME: string;
  BLOB_CONTAINER_NAME: string;
  NODE_ENV: string;
}

class ConfigManager {
  private config: Partial<EnvironmentConfig> = {};
  private requiredVars = [
    'AZURE_SQL_CONNECTION_STRING',
    'AZURE_STORAGE_CONNECTION_STRING',
    'AZURE_STORAGE_QUEUE_NAME',
    'AZURE_SPEECH_KEY',
    'AZURE_SPEECH_REGION',
    'AZURE_OPENAI_API_KEY',
    'AZURE_OPENAI_ENDPOINT',
    'AZURE_OPENAI_DEPLOYMENT_NAME',
    'BLOB_CONTAINER_NAME'
  ];

  constructor() {
    this.loadConfig();
  }

  private loadConfig(): void {
    this.config = {
      AZURE_SQL_CONNECTION_STRING: process.env.AZURE_SQL_CONNECTION_STRING || '',
      AZURE_STORAGE_CONNECTION_STRING: process.env.AZURE_STORAGE_CONNECTION_STRING || '',
      AZURE_STORAGE_QUEUE_NAME: process.env.AZURE_STORAGE_QUEUE_NAME || 'process-lectures',
      AZURE_SPEECH_KEY: process.env.AZURE_SPEECH_KEY || '',
      AZURE_SPEECH_REGION: process.env.AZURE_SPEECH_REGION || '',
      AZURE_OPENAI_API_KEY: process.env.AZURE_OPENAI_API_KEY || '',
      AZURE_OPENAI_ENDPOINT: process.env.AZURE_OPENAI_ENDPOINT || '',
      AZURE_OPENAI_DEPLOYMENT_NAME: process.env.AZURE_OPENAI_DEPLOYMENT_NAME || 'gpt-4',
      BLOB_CONTAINER_NAME: process.env.BLOB_CONTAINER_NAME || 'lectures',
      NODE_ENV: process.env.NODE_ENV || 'development'
    };
  }

  validate(): { valid: boolean; missingVars?: string[] } {
    const missingVars = this.requiredVars.filter(
      (varName) => !process.env[varName] || process.env[varName]?.trim() === ''
    );

    if (missingVars.length > 0) {
      return {
        valid: false,
        missingVars
      };
    }

    return { valid: true };
  }

  get(key: keyof EnvironmentConfig): string {
    const value = this.config[key];
    if (!value) {
      throw new Error(`Environment variable ${key} is not configured`);
    }
    return value;
  }

  getOptional(key: keyof EnvironmentConfig, defaultValue: string = ''): string {
    return this.config[key] || defaultValue;
  }

  getAll(): EnvironmentConfig {
    return this.config as EnvironmentConfig;
  }
}

export const envConfig = new ConfigManager();
