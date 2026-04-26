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
export declare class EnvironmentConfig {
    private config;
    constructor();
    validate(): {
        valid: boolean;
        missingVars: string[];
    };
    get(key: keyof EnvConfig): string;
    getAll(): EnvConfig;
}
export declare const envConfig: EnvironmentConfig;
export {};
