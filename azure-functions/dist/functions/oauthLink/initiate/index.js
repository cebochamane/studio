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
const jwt = __importStar(require("jsonwebtoken"));
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const env_1 = require("@shared/env");
// POST /api/oauth/link/initiate
// Authenticated endpoint: returns a short-lived link token bound to current user
async function handler(request, context) {
    errors_1.Logger.info(context, 'oauth link initiate - Request started');
    try {
        const auth = request.headers.get('authorization') || '';
        if (!auth.startsWith('Bearer '))
            throw new errors_1.ValidationError('Missing Authorization');
        const token = auth.replace('Bearer ', '').trim();
        const jwtSecret = env_1.envConfig.get('jwtSecret');
        if (!jwtSecret)
            throw new errors_1.ValidationError('Server not configured');
        let payload;
        try {
            payload = jwt.verify(token, jwtSecret);
        }
        catch (err) {
            throw new errors_1.ValidationError('Invalid token');
        }
        const userId = payload.userId;
        if (!userId)
            throw new errors_1.ValidationError('Invalid token payload');
        const linkToken = (0, uuid_1.v4)();
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString(); // 15 minutes
        await (0, db_1.executeDb)(`INSERT INTO LinkTokens (id, token, userId, expiresAt, createdAt) VALUES (@id, @token, @userId, @expiresAt, @createdAt)`, {
            id: (0, uuid_1.v4)(),
            token: linkToken,
            userId,
            expiresAt,
            createdAt: now.toISOString()
        });
        return { status: 200, jsonBody: { success: true, linkToken } };
    }
    catch (error) {
        errors_1.Logger.error(context, 'oauth link initiate failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('oauthLinkInitiate', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler,
    route: 'oauth/link/initiate'
});
//# sourceMappingURL=index.js.map