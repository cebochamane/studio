"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.health = void 0;
const functions_1 = require("@azure/functions");
const health_1 = require("../../shared/health");
const errors_1 = require("../../shared/errors");
/**
 * GET /api/health
 * Returns system health status and diagnostics
 */
async function health(request, context) {
    try {
        errors_1.Logger.info(context, 'Health check requested');
        const healthStatus = await (0, health_1.runAllHealthChecks)(context);
        return {
            status: healthStatus.overall === 'healthy' ? 200 : 503,
            jsonBody: {
                success: true,
                data: healthStatus
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'Health check failed', error);
        return {
            status: 503,
            jsonBody: {
                success: false,
                error: 'Health check failed',
                message: error instanceof Error ? error.message : 'Unknown error'
            }
        };
    }
}
exports.health = health;
functions_1.app.http('health', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: health
});
//# sourceMappingURL=index.js.map