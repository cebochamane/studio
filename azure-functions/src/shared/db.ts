/**
 * Database connection and utilities
 */

import sql from 'mssql';
import { envConfig } from './env';

let pool: sql.ConnectionPool | null = null;

export async function getPool(): Promise<sql.ConnectionPool> {
  if (pool && pool.connected) {
    return pool;
  }

  const config: sql.config = {
    server: '',
    database: '',
    authentication: {
      type: 'default',
      options: {
        userName: '',
        password: ''
      }
    },
    options: {
      encrypt: true,
      trustServerCertificate: process.env.NODE_ENV !== 'production',
      connectTimeout: 30000,
      requestTimeout: 30000
    }
  };

  // Parse connection string
  const connStr = envConfig.get('sqlConnectionString');
  if (!connStr) {
    throw new Error('SQL_CONNECTION_STRING not configured');
  }

  // Simple connection string parser
  const serverMatch = connStr.match(/Server=([^;]+)/i);
  const databaseMatch = connStr.match(/Database=([^;]+)/i);
  const userMatch = connStr.match(/User ID=([^;]+)/i);
  const passwordMatch = connStr.match(/Password=([^;]+)/i);

  if (serverMatch) config.server = serverMatch[1].replace('tcp:', '').replace(',1433', '');
  if (databaseMatch) config.database = databaseMatch[1];
  if (userMatch) config.authentication.options.userName = userMatch[1];
  if (passwordMatch) config.authentication.options.password = passwordMatch[1];

  // Cap connections per function instance so scale-out doesn't exhaust the
  // Azure SQL connection limit. Adjust max based on your SQL tier.
  config.pool = { max: 10, min: 2, idleTimeoutMillis: 30_000 };

  pool = new sql.ConnectionPool(config);
  pool.on('error', (err) => {
    console.error('[DB] Pool error:', err?.message ?? err);
    pool = null; // force reconnect on next request
  });
  await pool.connect();

  return pool;
}

/**
 * Backwards-compatible helper used by some modules that expect `getDatabase()`
 * returning an object with a `request()` factory that matches the old API.
 */
export async function getDatabase(): Promise<{ request: () => sql.Request }> {
  const p = await getPool();
  return {
    request: () => p.request()
  };
}

export async function queryDb<T>(query: string, replacements?: Record<string, any>): Promise<T[]> {
  const p = await getPool();
  const request = p.request();

  if (replacements) {
    for (const [key, value] of Object.entries(replacements)) {
      request.input(key, value);
    }
  }

  const result = await request.query(query);
  return result.recordset as T[];
}

export async function queryOneDb<T>(query: string, replacements?: Record<string, any>): Promise<T | null> {
  const results = await queryDb<T>(query, replacements);
  return results.length > 0 ? results[0] : null;
}

export async function executeDb(query: string, replacements?: Record<string, any>): Promise<any> {
  const p = await getPool();
  const request = p.request();

  if (replacements) {
    for (const [key, value] of Object.entries(replacements)) {
      request.input(key, value);
    }
  }

  return await request.query(query);
}

export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.close();
    pool = null;
  }
}
