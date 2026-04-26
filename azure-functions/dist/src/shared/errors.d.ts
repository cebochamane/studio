/**
 * Error handling and logging utilities
 */
import { InvocationContext } from '@azure/functions';
export declare class CustomError extends Error {
    statusCode: number;
    message: string;
    details?: unknown | undefined;
    constructor(statusCode: number, message: string, details?: unknown | undefined);
}
export declare class ValidationError extends CustomError {
    constructor(message: string, details?: unknown);
}
export declare class NotFoundError extends CustomError {
    constructor(message: string);
}
export declare class UnauthorizedError extends CustomError {
    constructor(message?: string);
}
export declare class ConflictError extends CustomError {
    constructor(message: string);
}
export declare class ServiceError extends CustomError {
    constructor(message: string, details?: unknown);
}
export declare class Logger {
    static info(context: InvocationContext, message: string, data?: unknown): void;
    static warn(context: InvocationContext, message: string, data?: unknown): void;
    static error(context: InvocationContext, message: string, error?: unknown): void;
}
export declare function handleError(error: unknown): {
    statusCode: number;
    body: any;
};
