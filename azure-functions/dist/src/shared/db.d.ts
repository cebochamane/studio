/**
 * Database connection and utilities
 */
export declare function queryDb<T>(query: string, replacements?: Record<string, any>): Promise<T[]>;
export declare function queryOneDb<T>(query: string, replacements?: Record<string, any>): Promise<T | null>;
export declare function executeDb(query: string, replacements?: Record<string, any>): Promise<any>;
export declare function closeDb(): Promise<void>;
