"use strict";
/**
 * Database connection and utilities
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.closeDb = exports.executeDb = exports.queryOneDb = exports.queryDb = exports.getDatabase = exports.getPool = void 0;
const mssql_1 = __importDefault(require("mssql"));
const env_1 = require("./env");
let pool = null;
async function getPool() {
    if (pool && pool.connected) {
        return pool;
    }
    const config = {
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
    const connStr = env_1.envConfig.get('sqlConnectionString');
    if (!connStr) {
        throw new Error('SQL_CONNECTION_STRING not configured');
    }
    // Simple connection string parser
    const serverMatch = connStr.match(/Server=([^;]+)/i);
    const databaseMatch = connStr.match(/Database=([^;]+)/i);
    const userMatch = connStr.match(/User ID=([^;]+)/i);
    const passwordMatch = connStr.match(/Password=([^;]+)/i);
    if (serverMatch)
        config.server = serverMatch[1].replace('tcp:', '').replace(',1433', '');
    if (databaseMatch)
        config.database = databaseMatch[1];
    if (userMatch)
        config.authentication.options.userName = userMatch[1];
    if (passwordMatch)
        config.authentication.options.password = passwordMatch[1];
    // Cap connections per function instance so scale-out doesn't exhaust the
    // Azure SQL connection limit. Adjust max based on your SQL tier.
    config.pool = { max: 10, min: 2, idleTimeoutMillis: 30000 };
    pool = new mssql_1.default.ConnectionPool(config);
    pool.on('error', (err) => {
        console.error('[DB] Pool error:', err?.message ?? err);
        pool = null; // force reconnect on next request
    });
    await pool.connect();
    return pool;
}
exports.getPool = getPool;
/**
 * Backwards-compatible helper used by some modules that expect `getDatabase()`
 * returning an object with a `request()` factory that matches the old API.
 */
async function getDatabase() {
    const p = await getPool();
    return {
        request: () => p.request()
    };
}
exports.getDatabase = getDatabase;
async function queryDb(query, replacements) {
    const p = await getPool();
    const request = p.request();
    if (replacements) {
        for (const [key, value] of Object.entries(replacements)) {
            request.input(key, value);
        }
    }
    const result = await request.query(query);
    return result.recordset;
}
exports.queryDb = queryDb;
async function queryOneDb(query, replacements) {
    const results = await queryDb(query, replacements);
    return results.length > 0 ? results[0] : null;
}
exports.queryOneDb = queryOneDb;
async function executeDb(query, replacements) {
    const p = await getPool();
    const request = p.request();
    if (replacements) {
        for (const [key, value] of Object.entries(replacements)) {
            request.input(key, value);
        }
    }
    return await request.query(query);
}
exports.executeDb = executeDb;
async function closeDb() {
    if (pool) {
        await pool.close();
        pool = null;
    }
}
exports.closeDb = closeDb;
//# sourceMappingURL=db.js.map