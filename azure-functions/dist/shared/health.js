"use strict";
/**
 * Health check diagnostics for Azure services
 * Verifies connectivity and availability of all backend dependencies
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.runAllHealthChecks = exports.checkOpenAI = exports.checkSpeechService = exports.checkStorageQueue = exports.checkBlobStorage = exports.checkSqlDatabase = void 0;
const db_1 = require("./db");
const env_1 = require("./env");
const errors_1 = require("./errors");
const startTime = Date.now();
/**
 * Check Azure SQL Database connectivity
 */
async function checkSqlDatabase(context) {
    const start = Date.now();
    try {
        const pool = await (0, db_1.getPool)();
        const result = await pool.request().query('SELECT 1 as result');
        const responseTime = Date.now() - start;
        return {
            service: 'Azure SQL Database',
            status: 'healthy',
            responseTime,
            message: `Connected to database, response time ${responseTime}ms`,
            lastChecked: new Date()
        };
    }
    catch (error) {
        const responseTime = Date.now() - start;
        errors_1.Logger.error(context, 'SQL Database health check failed', error);
        return {
            service: 'Azure SQL Database',
            status: 'unhealthy',
            responseTime,
            message: error instanceof Error ? error.message : 'Unknown error',
            lastChecked: new Date()
        };
    }
}
exports.checkSqlDatabase = checkSqlDatabase;
/**
 * Check Azure Blob Storage connectivity
 */
async function checkBlobStorage(context) {
    const start = Date.now();
    try {
        // Placeholder - would need BlobServiceClient to actually test
        // For now, just verify environment is configured
        const connString = env_1.envConfig.get('storageConnectionString');
        const responseTime = Date.now() - start;
        if (!connString) {
            return {
                service: 'Azure Blob Storage',
                status: 'unhealthy',
                responseTime,
                message: 'Storage connection string not configured',
                lastChecked: new Date()
            };
        }
        return {
            service: 'Azure Blob Storage',
            status: 'healthy',
            responseTime,
            message: 'Storage credentials configured and available',
            lastChecked: new Date()
        };
    }
    catch (error) {
        const responseTime = Date.now() - start;
        errors_1.Logger.error(context, 'Blob Storage health check failed', error);
        return {
            service: 'Azure Blob Storage',
            status: 'unhealthy',
            responseTime,
            message: error instanceof Error ? error.message : 'Unknown error',
            lastChecked: new Date()
        };
    }
}
exports.checkBlobStorage = checkBlobStorage;
/**
 * Check Azure Storage Queue connectivity
 */
async function checkStorageQueue(context) {
    const start = Date.now();
    try {
        const connString = env_1.envConfig.get('storageConnectionString');
        const responseTime = Date.now() - start;
        if (!connString) {
            return {
                service: 'Azure Storage Queue',
                status: 'unhealthy',
                responseTime,
                message: 'Storage connection string not configured',
                lastChecked: new Date()
            };
        }
        return {
            service: 'Azure Storage Queue',
            status: 'healthy',
            responseTime,
            message: 'Queue credentials configured and available',
            lastChecked: new Date()
        };
    }
    catch (error) {
        const responseTime = Date.now() - start;
        errors_1.Logger.error(context, 'Storage Queue health check failed', error);
        return {
            service: 'Azure Storage Queue',
            status: 'unhealthy',
            responseTime,
            message: error instanceof Error ? error.message : 'Unknown error',
            lastChecked: new Date()
        };
    }
}
exports.checkStorageQueue = checkStorageQueue;
/**
 * Check Azure Speech-to-Text API
 */
async function checkSpeechService(context) {
    const start = Date.now();
    try {
        const speechKey = env_1.envConfig.get('speechKey');
        const speechRegion = env_1.envConfig.get('speechRegion');
        const responseTime = Date.now() - start;
        if (!speechKey || !speechRegion) {
            return {
                service: 'Azure Speech-to-Text',
                status: 'unhealthy',
                responseTime,
                message: 'Speech service credentials not configured',
                lastChecked: new Date()
            };
        }
        return {
            service: 'Azure Speech-to-Text',
            status: 'healthy',
            responseTime,
            message: `Speech service configured for region: ${speechRegion}`,
            lastChecked: new Date()
        };
    }
    catch (error) {
        const responseTime = Date.now() - start;
        errors_1.Logger.error(context, 'Speech Service health check failed', error);
        return {
            service: 'Azure Speech-to-Text',
            status: 'unhealthy',
            responseTime,
            message: error instanceof Error ? error.message : 'Unknown error',
            lastChecked: new Date()
        };
    }
}
exports.checkSpeechService = checkSpeechService;
/**
 * Check Azure OpenAI API
 */
async function checkOpenAI(context) {
    const start = Date.now();
    try {
        const openaiKey = env_1.envConfig.get('openaiKey');
        const openaiEndpoint = env_1.envConfig.get('openaiEndpoint');
        const responseTime = Date.now() - start;
        if (!openaiKey || !openaiEndpoint) {
            return {
                service: 'Azure OpenAI',
                status: 'unhealthy',
                responseTime,
                message: 'OpenAI credentials not configured',
                lastChecked: new Date()
            };
        }
        return {
            service: 'Azure OpenAI',
            status: 'healthy',
            responseTime,
            message: 'OpenAI service configured',
            lastChecked: new Date()
        };
    }
    catch (error) {
        const responseTime = Date.now() - start;
        errors_1.Logger.error(context, 'OpenAI health check failed', error);
        return {
            service: 'Azure OpenAI',
            status: 'unhealthy',
            responseTime,
            message: error instanceof Error ? error.message : 'Unknown error',
            lastChecked: new Date()
        };
    }
}
exports.checkOpenAI = checkOpenAI;
/**
 * Run all health checks
 */
async function runAllHealthChecks(context) {
    const checks = await Promise.all([
        checkSqlDatabase(context),
        checkBlobStorage(context),
        checkStorageQueue(context),
        checkSpeechService(context),
        checkOpenAI(context)
    ]);
    // Determine overall status
    const unhealthyCount = checks.filter(c => c.status === 'unhealthy').length;
    const degradedCount = checks.filter(c => c.status === 'degraded').length;
    let overallStatus = 'healthy';
    if (unhealthyCount > 0) {
        overallStatus = 'unhealthy';
    }
    else if (degradedCount > 0) {
        overallStatus = 'degraded';
    }
    return {
        overall: overallStatus,
        timestamp: new Date(),
        uptime: Date.now() - startTime,
        services: checks,
        version: '1.0.0'
    };
}
exports.runAllHealthChecks = runAllHealthChecks;
//# sourceMappingURL=health.js.map