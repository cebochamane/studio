/**
 * Environment configuration and validation
 * Ensures all required configuration is present on startup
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
  searchEndpoint?: string;
  searchApiKey?: string;
  searchIndexName?: string;
  jwtSecret: string;
  nodeEnv: string;
  aiEngineBaseUrl?: string;
  aiEngineServiceToken?: string;
  anthropicKey?: string;
  podcastQueueName?: string;
}

const REQUIRED_VARS: (keyof EnvConfig)[] = [
  'sqlConnectionString',
  'storageConnectionString',
  'speechKey',
  'speechRegion',
  'openaiKey',
  'openaiEndpoint',
  'jwtSecret'
];

// In production, ALL required vars must be set. In development, we allow
// a subset to be missing for local iteration (but NEVER JWT_SECRET).
const PRODUCTION_ONLY_VARS: (keyof EnvConfig)[] = [
  'speechKey',
  'openaiKey',
  'openaiEndpoint',
  'storageConnectionString',
];

export class EnvironmentConfig {
  private config: Partial<EnvConfig> = {};

  constructor() {
    this.loadConfig();
    this.validateCritical();
  }

  private loadConfig() {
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
      searchEndpoint: process.env.AZURE_SEARCH_ENDPOINT,
      searchApiKey: process.env.AZURE_SEARCH_API_KEY,
      searchIndexName: process.env.AZURE_SEARCH_INDEX_NAME || 'lecture-chunks',
      jwtSecret: process.env.JWT_SECRET,
      nodeEnv: process.env.NODE_ENV || 'development',
      aiEngineBaseUrl: process.env.AI_ENGINE_BASE_URL,
      aiEngineServiceToken: process.env.AI_ENGINE_SERVICE_TOKEN,
      anthropicKey: process.env.ANTHROPIC_API_KEY,
      podcastQueueName: process.env.PODCAST_QUEUE_NAME
    };
  }

  /**
   * Validate that all critical configuration is present
   * In production: ALL required vars must be set.
   * In development: JWT_SECRET and SQL connection are always required;
   *   other services (speech, openai, storage) are optional for local iteration.
   * Throws error if any required variables are missing
   */
  private validateCritical() {
    const envMapping: Record<string, string> = {
      sqlConnectionString: 'AZURE_SQL_CONNECTION_STRING',
      storageConnectionString: 'AZURE_STORAGE_CONNECTION_STRING',
      speechKey: 'AZURE_SPEECH_KEY',
      speechRegion: 'AZURE_SPEECH_REGION',
      openaiKey: 'AZURE_OPENAI_API_KEY',
      openaiEndpoint: 'AZURE_OPENAI_ENDPOINT',
      jwtSecret: 'JWT_SECRET'
    };

    // Always-required vars (even in development)
    const alwaysRequired: (keyof EnvConfig)[] = ['sqlConnectionString', 'jwtSecret'];

    const isProd = (process.env.NODE_ENV || 'development') === 'production';

    // Determine which vars to check based on environment
    const varsToCheck = isProd
      ? REQUIRED_VARS
      : alwaysRequired;

    const missing = varsToCheck.filter(key => !this.config[key]);

    if (missing.length > 0) {
      const missingEnvVars = missing
        .map(key => envMapping[key] || key)
        .join(', ');

      throw new Error(
        `FATAL: Missing required environment variables: ${missingEnvVars}. ` +
          'Please configure all variables before starting the application.'
      );
    }

    // In development, warn about production-only vars that are missing
    if (!isProd) {
      const devMissing = PRODUCTION_ONLY_VARS.filter(key => !this.config[key]);
      if (devMissing.length > 0) {
        const names = devMissing.map(key => envMapping[key] || key).join(', ');
        console.warn(`WARNING: Optional env vars not set (needed for full functionality): ${names}`);
      }
    }
  }

  /**
   * Validate configuration at request time
   * Returns validation result (may have non-critical warnings)
   */
  validate(): { valid: boolean; missingVars: string[] } {
    const missing = REQUIRED_VARS.filter(key => !this.config[key]);
    return {
      valid: missing.length === 0,
      missingVars: missing
    };
  }

  /**
   * Get a specific configuration value
   * Throws if not configured
   */
  get(key: keyof EnvConfig): string {
    const value = this.config[key];
    if (!value) {
      throw new Error(`Configuration missing: ${key}`);
    }
    return value;
  }

  /**
   * Get a configuration value that may be optional
   */
  getOptional(key: keyof EnvConfig): string | undefined {
    const value = this.config[key];
    return value || undefined;
  }

  /**
   * Get all configuration (including optional values)
   */
  getAll(): Partial<EnvConfig> {
    return { ...this.config };
  }

  /**
   * Check if running in production
   */
  isProduction(): boolean {
    return this.config.nodeEnv === 'production';
  }
}

export const envConfig = new EnvironmentConfig();
