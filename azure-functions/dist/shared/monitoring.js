"use strict";
/**
 * Sentry error monitoring and logging setup
 * Captures errors, performance, and provides distributed tracing
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.flushSentry = exports.handleFunctionError = exports.startSpan = exports.clearUserContext = exports.setUserContext = exports.addBreadcrumb = exports.captureMessage = exports.captureException = exports.initializeSentry = void 0;
const Sentry = __importStar(require("@sentry/node"));
/**
 * Initialize Sentry error monitoring
 */
function initializeSentry(config = {}) {
    const { enabled = process.env.SENTRY_ENABLED !== 'false', dsn = process.env.SENTRY_DSN, environment = process.env.NODE_ENV || 'development', tracesSampleRate = 0.1, // 10% of transactions
    debugLogging = environment !== 'production' } = config;
    if (!enabled || !dsn) {
        console.log('[Sentry] Disabled - no DSN configured');
        return;
    }
    Sentry.init({
        dsn,
        environment,
        tracesSampleRate,
        integrations: [
            new Sentry.Integrations.Http({ tracing: true })
        ],
        debug: debugLogging,
        maxBreadcrumbs: 50,
        maxValueLength: 1000,
        attachStacktrace: true,
        includeLocalVariables: environment !== 'production'
    });
    console.log(`[Sentry] Initialized for environment: ${environment}`);
}
exports.initializeSentry = initializeSentry;
/**
 * Capture exception to Sentry with context
 */
function captureException(error, context, tags) {
    if (!Sentry.getClient()) {
        return null; // Sentry not initialized
    }
    try {
        Sentry.captureException(error, {
            contexts: context ? { custom: context } : undefined,
            tags
        });
        // Return eventId for user reference ("An error occurred. ID: xxx")
        return Sentry.captureException(error)?.toString() || null;
    }
    catch (err) {
        console.error('[Sentry] Failed to capture exception:', err);
        return null;
    }
}
exports.captureException = captureException;
/**
 * Capture message (breadcrumb level)
 */
function captureMessage(message, level = 'info') {
    if (!Sentry.getClient()) {
        return;
    }
    Sentry.captureMessage(message, level);
}
exports.captureMessage = captureMessage;
/**
 * Add breadcrumb for debugging
 */
function addBreadcrumb(message, data, category = 'default') {
    if (!Sentry.getClient()) {
        return;
    }
    Sentry.addBreadcrumb({
        message,
        data,
        category,
        timestamp: Date.now() / 1000
    });
}
exports.addBreadcrumb = addBreadcrumb;
/**
 * Set user context for error tracking
 */
function setUserContext(userId, email) {
    if (!Sentry.getClient()) {
        return;
    }
    Sentry.setUser({
        id: userId,
        email,
        ipAddress: '{{auto}}'
    });
}
exports.setUserContext = setUserContext;
/**
 * Clear user context
 */
function clearUserContext() {
    if (!Sentry.getClient()) {
        return;
    }
    Sentry.setUser(null);
}
exports.clearUserContext = clearUserContext;
/**
 * Create span for performance monitoring
 */
function startSpan(operationName) {
    if (!Sentry.getClient()) {
        return {
            end: () => { },
            setData: () => { }
        };
    }
    const transaction = Sentry.startTransaction({
        op: operationName,
        name: operationName
    });
    return {
        end: () => transaction.finish(),
        setData: (key, value) => transaction.setData(key, value)
    };
}
exports.startSpan = startSpan;
/**
 * Centralized error handler for Azure Functions
 * Logs to both Sentry and console
 */
function handleFunctionError(error, context, userId) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : '';
    // Log to console
    context.error(`[ERROR] ${errorMessage}`, {
        stack: errorStack,
        userId
    });
    // Capture in Sentry
    const errorId = captureException(error, { context: context.invocationId, userId });
    // Return user-friendly error
    return {
        statusCode: 500,
        message: 'Internal server error',
        ...(errorId && { errorId })
    };
}
exports.handleFunctionError = handleFunctionError;
/**
 * Flush Sentry before shutdown (for graceful shutdown)
 */
async function flushSentry(timeout = 2000) {
    if (!Sentry.getClient()) {
        return;
    }
    await Sentry.close(timeout);
}
exports.flushSentry = flushSentry;
exports.default = {
    initializeSentry,
    captureException,
    captureMessage,
    addBreadcrumb,
    setUserContext,
    clearUserContext,
    startSpan,
    handleFunctionError,
    flushSentry
};
//# sourceMappingURL=monitoring.js.map