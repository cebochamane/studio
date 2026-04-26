"use strict";
/**
 * Environment configuration and validation
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.envConfig = exports.EnvironmentConfig = void 0;
class EnvironmentConfig {
    config = {};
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
    validate() {
        const required = [
            'sqlConnection',
            'storageConnection',
            'speechKey',
            'speechRegion',
            'openaiKey',
            'openaiEndpoint',
            'jwtSecret'
        ];
        const missingVars = required.filter(key => !this.config[key]);
        return {
            valid: missingVars.length === 0,
            missingVars
        };
    }
    get(key) {
        return this.config[key] || '';
    }
    getAll() {
        return this.config;
    }
}
exports.EnvironmentConfig = EnvironmentConfig;
exports.envConfig = new EnvironmentConfig();
//# sourceMappingURL=env.js.map