"use strict";
/**
 * JWT Authentication Middleware
 * Extracts and validates JWT tokens from Authorization header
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
exports.authorizeResourceOwnership = exports.authenticateRequest = exports.verifyToken = exports.extractToken = void 0;
const jwt = __importStar(require("jsonwebtoken"));
const errors_1 = require("./errors");
const env_1 = require("./env");
/**
 * Extract JWT token from Authorization header
 * Expects: "Bearer <token>"
 */
function extractToken(request) {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
        return null;
    }
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
        return null;
    }
    return parts[1];
}
exports.extractToken = extractToken;
/**
 * Verify JWT token and return decoded payload
 */
function verifyToken(token) {
    try {
        const jwtSecret = env_1.envConfig.get('jwtSecret');
        if (!jwtSecret) {
            throw new errors_1.UnauthorizedError('JWT secret not configured');
        }
        const decoded = jwt.verify(token, jwtSecret);
        return decoded;
    }
    catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            throw new errors_1.UnauthorizedError('Token has expired');
        }
        if (error instanceof jwt.JsonWebTokenError) {
            throw new errors_1.UnauthorizedError('Invalid token');
        }
        throw new errors_1.UnauthorizedError('Token verification failed');
    }
}
exports.verifyToken = verifyToken;
/**
 * Authenticate request and extract user info
 * Returns decoded auth payload or throws UnauthorizedError
 */
function authenticateRequest(request) {
    const token = extractToken(request);
    if (!token) {
        throw new errors_1.UnauthorizedError('Missing or invalid Authorization header');
    }
    const payload = verifyToken(token);
    return payload;
}
exports.authenticateRequest = authenticateRequest;
/**
 * Check if user owns the resource (userId must match)
 */
function authorizeResourceOwnership(userId, resourceOwnerId) {
    if (userId !== resourceOwnerId) {
        throw new errors_1.UnauthorizedError('Unauthorized: You do not have access to this resource');
    }
}
exports.authorizeResourceOwnership = authorizeResourceOwnership;
//# sourceMappingURL=auth.js.map