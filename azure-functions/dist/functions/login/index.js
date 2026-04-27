"use strict";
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
const functions_1 = require("@azure/functions");
const bcrypt = __importStar(require("bcryptjs"));
const jwt = __importStar(require("jsonwebtoken"));
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const env_1 = require("@shared/env");
const monitoring_1 = require("@shared/monitoring");
const retry_1 = require("@shared/retry");
/**
 * login - POST /api/login
 * Authenticate user with email and password, return JWT token
 */
async function loginHandler(request, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'login - Request started');
    // Initialize Sentry (safe to call multiple times)
    (0, monitoring_1.initializeSentry)();
    try {
        // Validate environment
        const envCheck = env_1.envConfig.validate();
        if (!envCheck.valid) {
            return {
                status: 503,
                jsonBody: {
                    success: false,
                    error: 'Service configuration incomplete',
                    details: envCheck.missingVars
                }
            };
        }
        // Parse request body
        const body = (await request.json());
        const { email, password } = body;
        // Add breadcrumb for monitoring
        (0, monitoring_1.addBreadcrumb)(`Login attempt for ${email}`, {}, 'auth');
        // Validate required fields
        if (!email || !password) {
            throw new errors_1.ValidationError('Missing required fields: email, password');
        }
        // Find user by email (with retry for transient failures)
        let user;
        try {
            user = await (0, retry_1.withRetry)(async () => (0, db_1.queryOneDb)('SELECT id, email, passwordHash, firstName, lastName FROM Users WHERE email = @email AND isActive = 1', { email }), {
                maxAttempts: 3,
                initialDelayMs: 50,
                shouldRetry: (error) => {
                    // Don't retry on logical errors
                    if (error.message.includes('NOT FOUND')) {
                        return false;
                    }
                    // Retry on transient errors
                    return error.message.includes('timeout') || error.message.includes('ECONNRESET');
                }
            });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to query user', error);
            throw error;
        }
        if (!user) {
            // Avoid leaking whether email exists by using generic message
            throw new errors_1.UnauthorizedError('Invalid email or password');
        }
        // Verify password
        let passwordMatch;
        try {
            passwordMatch = await bcrypt.compare(password, user.passwordHash);
        }
        catch (error) {
            errors_1.Logger.error(context, 'Password verification failed', error);
            throw error;
        }
        if (!passwordMatch) {
            throw new errors_1.UnauthorizedError('Invalid email or password');
        }
        errors_1.Logger.info(context, `User authenticated: ${user.id}`);
        // Set user context for monitoring
        (0, monitoring_1.setUserContext)(user.id, user.email);
        // Generate JWT token
        const jwtSecret = env_1.envConfig.get('jwtSecret');
        const expiresIn = 86400; // 24 hours
        let token;
        try {
            token = jwt.sign({
                userId: user.id,
                email: user.email,
                iat: Math.floor(Date.now() / 1000)
            }, jwtSecret, { expiresIn });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Token generation failed', error);
            throw error;
        }
        // Log successful login
        (0, monitoring_1.captureMessage)(`User logged in: ${email}`, 'info');
        const duration = Date.now() - startTime;
        errors_1.Logger.info(context, `login completed in ${duration}ms`);
        const response = {
            success: true,
            data: {
                userId: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                token,
                expiresIn
            }
        };
        return {
            status: 200,
            jsonBody: response
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'login failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return {
            status: statusCode,
            jsonBody: body
        };
    }
}
functions_1.app.http('login', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: loginHandler
});
//# sourceMappingURL=index.js.map