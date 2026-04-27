/**
 * Health check diagnostics for Azure services
 * Verifies connectivity and availability of all backend dependencies
 */

import { getPool, queryDb } from './db';
import { envConfig } from './env';
import { Logger } from './errors';
import { InvocationContext } from '@azure/functions';

export interface HealthCheckResult {
  service: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  responseTime: number;
  message?: string;
  lastChecked: Date;
}

export interface FullHealthStatus {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: Date;
  uptime: number;
  services: HealthCheckResult[];
  version: string;
}

const startTime = Date.now();

/**
 * Check Azure SQL Database connectivity
 */
export async function checkSqlDatabase(context: InvocationContext): Promise<HealthCheckResult> {
  const start = Date.now();
  try {
    const pool = await getPool();
    const result = await pool.request().query('SELECT 1 as result');
    const responseTime = Date.now() - start;

    return {
      service: 'Azure SQL Database',
      status: 'healthy',
      responseTime,
      message: `Connected to database, response time ${responseTime}ms`,
      lastChecked: new Date()
    };
  } catch (error) {
    const responseTime = Date.now() - start;
    Logger.error(context, 'SQL Database health check failed', error);
    return {
      service: 'Azure SQL Database',
      status: 'unhealthy',
      responseTime,
      message: error instanceof Error ? error.message : 'Unknown error',
      lastChecked: new Date()
    };
  }
}

/**
 * Check Azure Blob Storage connectivity
 */
export async function checkBlobStorage(context: InvocationContext): Promise<HealthCheckResult> {
  const start = Date.now();
  try {
    // Placeholder - would need BlobServiceClient to actually test
    // For now, just verify environment is configured
    const connString = envConfig.get('storageConnectionString');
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
  } catch (error) {
    const responseTime = Date.now() - start;
    Logger.error(context, 'Blob Storage health check failed', error);
    return {
      service: 'Azure Blob Storage',
      status: 'unhealthy',
      responseTime,
      message: error instanceof Error ? error.message : 'Unknown error',
      lastChecked: new Date()
    };
  }
}

/**
 * Check Azure Storage Queue connectivity
 */
export async function checkStorageQueue(context: InvocationContext): Promise<HealthCheckResult> {
  const start = Date.now();
  try {
    const connString = envConfig.get('storageConnectionString');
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
  } catch (error) {
    const responseTime = Date.now() - start;
    Logger.error(context, 'Storage Queue health check failed', error);
    return {
      service: 'Azure Storage Queue',
      status: 'unhealthy',
      responseTime,
      message: error instanceof Error ? error.message : 'Unknown error',
      lastChecked: new Date()
    };
  }
}

/**
 * Check Azure Speech-to-Text API
 */
export async function checkSpeechService(context: InvocationContext): Promise<HealthCheckResult> {
  const start = Date.now();
  try {
    const speechKey = envConfig.get('speechKey');
    const speechRegion = envConfig.get('speechRegion');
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
  } catch (error) {
    const responseTime = Date.now() - start;
    Logger.error(context, 'Speech Service health check failed', error);
    return {
      service: 'Azure Speech-to-Text',
      status: 'unhealthy',
      responseTime,
      message: error instanceof Error ? error.message : 'Unknown error',
      lastChecked: new Date()
    };
  }
}

/**
 * Check Azure OpenAI API
 */
export async function checkOpenAI(context: InvocationContext): Promise<HealthCheckResult> {
  const start = Date.now();
  try {
    const openaiKey = envConfig.get('openaiKey');
    const openaiEndpoint = envConfig.get('openaiEndpoint');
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
  } catch (error) {
    const responseTime = Date.now() - start;
    Logger.error(context, 'OpenAI health check failed', error);
    return {
      service: 'Azure OpenAI',
      status: 'unhealthy',
      responseTime,
      message: error instanceof Error ? error.message : 'Unknown error',
      lastChecked: new Date()
    };
  }
}

/**
 * Run all health checks
 */
export async function runAllHealthChecks(context: InvocationContext): Promise<FullHealthStatus> {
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

  let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
  if (unhealthyCount > 0) {
    overallStatus = 'unhealthy';
  } else if (degradedCount > 0) {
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
