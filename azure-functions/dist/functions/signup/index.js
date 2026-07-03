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
const uuid_1 = require("uuid");
const bcrypt = __importStar(require("bcryptjs"));
const db_1 = require("@shared/db");
const tokenManager_1 = require("@shared/tokenManager");
const errors_1 = require("@shared/errors");
const env_1 = require("@shared/env");
const monitoring_1 = require("@shared/monitoring");
const retry_1 = require("@shared/retry");
const rateLimiter_1 = require("@shared/rateLimiter");
/**
 * signup - POST /api/signup
 * Create new user account with email and password
 */
async function signupHandler(request, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'signup - Request started');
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
        // Apply rate limiting
        const clientIp = request.headers.get('x-forwarded-for') || 'unknown';
        try {
            (0, rateLimiter_1.rateLimitMiddleware)(undefined, clientIp, '/api/signup');
        }
        catch (rateLimitError) {
            const { statusCode, body } = (0, errors_1.handleError)(rateLimitError);
            return { status: statusCode, jsonBody: body };
        }
        // Parse request body
        const body = (await request.json());
        const { email, password, firstName, lastName, studyField, studyYear, school, gradeLevel, educationLevel, institutionName, degreeProgramme } = body;
        // Add breadcrumb for monitoring
        (0, monitoring_1.addBreadcrumb)(`Signup attempt for ${email}`, {}, 'auth');
        // Validate required fields
        if (!email || !password || !firstName || !lastName) {
            throw new errors_1.ValidationError('Missing required fields: email, password, firstName, lastName');
        }
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            throw new errors_1.ValidationError('Invalid email format');
        }
        // Validate password strength (minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 number)
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
        if (!passwordRegex.test(password)) {
            throw new errors_1.ValidationError('Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number');
        }
        // Check if user already exists (with retry for transient failures)
        let existingUser;
        try {
            existingUser = await (0, retry_1.withRetry)(async () => (0, db_1.queryOneDb)('SELECT id FROM Users WHERE email = @email', { email }), {
                maxAttempts: 3,
                initialDelayMs: 50,
                shouldRetry: (error) => {
                    // Don't retry on unique constraint violations
                    if (error.message.includes('UNIQUE')) {
                        return false;
                    }
                    // Retry on transient errors
                    return error.message.includes('timeout') || error.message.includes('ECONNRESET');
                }
            });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to check existing user', error);
            throw error;
        }
        if (existingUser) {
            throw new errors_1.ConflictError('User with this email already exists');
        }
        // Hash password
        const saltRounds = 10;
        let passwordHash;
        try {
            passwordHash = await bcrypt.hash(password, saltRounds);
        }
        catch (error) {
            errors_1.Logger.error(context, 'Password hashing failed', error);
            throw error;
        }
        // Create new user (with retry for transient failures)
        const userId = (0, uuid_1.v4)();
        const now = new Date().toISOString();
        try {
            await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`INSERT INTO Users (id, email, passwordHash, firstName, lastName, studyField, studyYear, studyChallenge, school, gradeLevel, educationLevel, institutionName, degreeProgramme, isActive, createdAt, updatedAt)
             VALUES (@id, @email, @passwordHash, @firstName, @lastName, @studyField, @studyYear, @studyChallenge, @school, @gradeLevel, @educationLevel, @institutionName, @degreeProgramme, 1, @createdAt, @updatedAt)`, {
                id: userId,
                email,
                passwordHash,
                firstName,
                lastName,
                studyField: studyField || null,
                studyYear: studyYear || null,
                studyChallenge: null,
                school: school || null,
                gradeLevel: gradeLevel || null,
                educationLevel: educationLevel || null,
                institutionName: institutionName || school || null,
                degreeProgramme: degreeProgramme || null,
                createdAt: now,
                updatedAt: now
            }), {
                maxAttempts: 3,
                initialDelayMs: 50,
                shouldRetry: (error) => {
                    // Don't retry on unique constraint violations
                    if (error.message.includes('UNIQUE')) {
                        return false;
                    }
                    // Retry on transient errors
                    return error.message.includes('timeout') || error.message.includes('ECONNRESET');
                }
            });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to create user', error);
            throw error;
        }
        errors_1.Logger.info(context, `User created successfully: ${userId}`);
        // Set user context for monitoring
        (0, monitoring_1.setUserContext)(userId, email);
        // Issue token pair (access + refresh) with JTI for blacklisting support
        let accessToken;
        let refreshToken;
        let expiresIn;
        try {
            const deviceInfo = request.headers.get('user-agent') || undefined;
            ({ accessToken, refreshToken, expiresIn } = await (0, tokenManager_1.issueTokenPair)(userId, email, deviceInfo));
        }
        catch (error) {
            errors_1.Logger.error(context, 'Token generation failed', error);
            throw error;
        }
        // Log successful signup
        (0, monitoring_1.captureMessage)(`User signed up: ${email}`, 'info');
        const duration = Date.now() - startTime;
        errors_1.Logger.info(context, `signup completed in ${duration}ms`);
        const response = {
            success: true,
            data: {
                userId,
                email,
                firstName,
                lastName,
                token: accessToken,
                refreshToken,
                expiresIn
            }
        };
        return {
            status: 201,
            jsonBody: response
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'signup failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return {
            status: statusCode,
            jsonBody: body
        };
    }
}
functions_1.app.http('signup', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: signupHandler
});
//# sourceMappingURL=index.js.map