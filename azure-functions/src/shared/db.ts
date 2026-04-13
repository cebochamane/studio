/**
 * Azure SQL Database Connection Pool & Query Execution
 * Manages connection pooling and provides reusable query methods
 */

import sql from 'mssql';
import { envConfig } from './env';
import { Logger, DatabaseError } from './errors';
import { DbQueryOptions } from './types';

class DatabasePool {
  private pool: sql.ConnectionPool | null = null;
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized && this.pool) {
      return;
    }

    try {
      const config: sql.config = {
        server: this.extractServer(envConfig.get('AZURE_SQL_CONNECTION_STRING')),
        database: this.extractDatabase(envConfig.get('AZURE_SQL_CONNECTION_STRING')),
        authentication: {
          type: 'default',
          options: {
            userName: this.extractUsername(envConfig.get('AZURE_SQL_CONNECTION_STRING')),
            password: this.extractPassword(envConfig.get('AZURE_SQL_CONNECTION_STRING'))
          }
        },
        options: {
          encrypt: true,
          trustServerCertificate: false,
          connectTimeout: 30000,
          requestTimeout: 30000,
          connectionTimeout: 30000,
          pool: {
            max: 10,
            min: 2,
            idleTimeoutMillis: 30000
          }
        }
      };

      this.pool = new sql.ConnectionPool(config);

      this.pool.on('error', (err) => {
        Logger.error(null, 'Database pool error', err);
      });

      await this.pool.connect();
      this.initialized = true;
    } catch (error) {
      throw new DatabaseError('Failed to initialize database connection', error);
    }
  }

  private extractServer(connectionString: string): string {
    const match = connectionString.match(/Server=([^;]+)/i);
    return match ? match[1] : '';
  }

  private extractDatabase(connectionString: string): string {
    const match = connectionString.match(/Initial Catalog=([^;]+)/i);
    return match ? match[1] : '';
  }

  private extractUsername(connectionString: string): string {
    const match = connectionString.match(/User ID=([^;]+)/i);
    return match ? match[1] : '';
  }

  private extractPassword(connectionString: string): string {
    const match = connectionString.match(/Password=([^;]+)/i);
    return match ? match[1] : '';
  }

  async query<T = any>(
    sql: string,
    params?: Record<string, any>,
    options?: DbQueryOptions
  ): Promise<T[]> {
    try {
      await this.initialize();

      if (!this.pool) {
        throw new DatabaseError('Database pool is not initialized');
      }

      const request = this.pool.request();

      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          request.input(key, value);
        });
      }

      const result = await request.query(sql);
      return result.recordset;
    } catch (error) {
      if (error instanceof DatabaseError) {
        throw error;
      }
      throw new DatabaseError('Query execution failed', error);
    }
  }

  async queryOne<T = any>(
    sql: string,
    params?: Record<string, any>,
    options?: DbQueryOptions
  ): Promise<T | null> {
    const results = await this.query<T>(sql, params, options);
    return results.length > 0 ? results[0] : null;
  }

  async execute(
    sql: string,
    params?: Record<string, any>,
    options?: DbQueryOptions
  ): Promise<{ rowsAffected: number; }> {
    try {
      await this.initialize();

      if (!this.pool) {
        throw new DatabaseError('Database pool is not initialized');
      }

      const request = this.pool.request();

      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          request.input(key, value);
        });
      }

      const result = await request.query(sql);
      return { rowsAffected: result.rowsAffected[0] };
    } catch (error) {
      if (error instanceof DatabaseError) {
        throw error;
      }
      throw new DatabaseError('Execute failed', error);
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.close();
      this.initialized = false;
      this.pool = null;
    }
  }
}

export const dbPool = new DatabasePool();

// Exported query methods for convenience
export async function queryDb<T = any>(
  sql: string,
  params?: Record<string, any>,
  options?: DbQueryOptions
): Promise<T[]> {
  return dbPool.query<T>(sql, params, options);
}

export async function queryOneDb<T = any>(
  sql: string,
  params?: Record<string, any>,
  options?: DbQueryOptions
): Promise<T | null> {
  return dbPool.queryOne<T>(sql, params, options);
}

export async function executeDb(
  sql: string,
  params?: Record<string, any>,
  options?: DbQueryOptions
): Promise<{ rowsAffected: number }> {
  return dbPool.execute(sql, params, options);
}
