"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
async function linkedAccountsHandler(request, context) {
    errors_1.Logger.info(context, `linkedAccounts - ${request.method}`);
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        if (request.method === 'GET') {
            // List all linked OAuth accounts for user
            const accounts = await (0, db_1.queryDb)(`SELECT provider, createdAt as linkedAt FROM OAuthProviders WHERE userId = @userId ORDER BY createdAt DESC`, { userId });
            return {
                status: 200,
                jsonBody: {
                    success: true,
                    data: accounts || []
                }
            };
        }
        if (request.method === 'POST') {
            // Unlink an OAuth account
            const body = (await request.json());
            const { provider } = body;
            if (!provider) {
                throw new errors_1.ValidationError('Missing provider');
            }
            // Verify user has a password (can't unlink all auth methods)
            const user = (await (0, db_1.queryDb)('SELECT id, passwordHash FROM Users WHERE id = @id', { id: userId })) || [];
            if (!user || user.length === 0) {
                throw new errors_1.ValidationError('User not found');
            }
            const userRecord = user[0];
            if (!userRecord.passwordHash) {
                throw new errors_1.ValidationError('Cannot unlink: no password set as fallback authentication method');
            }
            // Delete the OAuth provider link
            await (0, db_1.executeDb)('DELETE FROM OAuthProviders WHERE userId = @userId AND provider = @provider', { userId, provider });
            return {
                status: 200,
                jsonBody: {
                    success: true,
                    message: `${provider} account unlinked successfully`
                }
            };
        }
        throw new errors_1.ValidationError('Unsupported method');
    }
    catch (error) {
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('linkedAccounts', {
    methods: ['GET', 'POST'],
    authLevel: 'anonymous',
    handler: linkedAccountsHandler,
    route: 'linked-accounts'
});
//# sourceMappingURL=index.js.map