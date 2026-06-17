"use strict";
/**
 * Environment configuration and validation
 * Ensures all required configuration is present on startup
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.envConfig = exports.EnvironmentConfig = void 0;
const REQUIRED_VARS = [
    'sqlConnectionString',
    'storageConnectionString',
    'speechKey',
    'speechRegion',
    'openaiKey',
    'openaiEndpoint',
    'jwtSecret'
];
class EnvironmentConfig {
    config = {};
    constructor() {
        this.loadConfig();
        this.validateCritical();
    }
    loadConfig() {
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
            aiEngineServiceToken: process.env.AI_ENGINE_SERVICE_TOKEN
        };
    }
    /**
     * Validate that all critical configuration is present
     * Throws error if any required variables are missing
     */
    validateCritical() {
        const missing = REQUIRED_VARS.filter(key => !this.config[key]);
        if (missing.length > 0) {
            const missingEnvVars = missing
                .map(key => {
                const mapping = {
                    sqlConnectionString: 'AZURE_SQL_CONNECTION_STRING',
                    storageConnectionString: 'AZURE_STORAGE_CONNECTION_STRING',
                    speechKey: 'AZURE_SPEECH_KEY',
                    speechRegion: 'AZURE_SPEECH_REGION',
                    openaiKey: 'AZURE_OPENAI_API_KEY',
                    openaiEndpoint: 'AZURE_OPENAI_ENDPOINT',
                    jwtSecret: 'JWT_SECRET'
                };
                return mapping[key] || key;
            })
                .join(', ');
            throw new Error(`FATAL: Missing required environment variables: ${missingEnvVars}. ` +
                'Please configure all variables before starting the application.');
        }
    }
    /**
     * Validate configuration at request time
     * Returns validation result (may have non-critical warnings)
     */
    validate() {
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
    get(key) {
        const value = this.config[key];
        if (!value) {
            throw new Error(`Configuration missing: ${key}`);
        }
        return value;
    }
    /**
     * Get a configuration value that may be optional
     */
    getOptional(key) {
        const value = this.config[key];
        return value || undefined;
    }
    /**
     * Get all configuration (including optional values)
     */
    getAll() {
        return { ...this.config };
    }
    /**
     * Check if running in production
     */
    isProduction() {
        return this.config.nodeEnv === 'production';
    }
}
exports.EnvironmentConfig = EnvironmentConfig;
exports.envConfig = new EnvironmentConfig();
//# sourceMappingURL=env.js.map