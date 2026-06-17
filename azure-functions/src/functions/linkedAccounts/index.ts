import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { queryDb, executeDb } from '@shared/db';

interface LinkedAccount {
  provider: string;
  email?: string;
  linkedAt: string;
}

interface LinkedAccountsResponse {
  success: boolean;
  data?: LinkedAccount[];
  error?: string;
}

interface UserPasswordRow {
  passwordHash?: string;
}

async function linkedAccountsHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, `linkedAccounts - ${request.method}`);

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method === 'GET') {
      // List all linked OAuth accounts for user
      const accounts = await queryDb(
        `SELECT provider, createdAt as linkedAt FROM OAuthProviders WHERE userId = @userId ORDER BY createdAt DESC`,
        { userId }
      );

      return {
        status: 200,
        jsonBody: {
          success: true,
          data: accounts || []
        } as LinkedAccountsResponse
      };
    }

    if (request.method === 'POST') {
      // Unlink an OAuth account
      const body = (await request.json()) as { provider: string };
      const { provider } = body;

      if (!provider) {
        throw new ValidationError('Missing provider');
      }

      // Verify user has a password (can't unlink all auth methods)
      const user = (await queryDb<UserPasswordRow>(
        'SELECT id, passwordHash FROM Users WHERE id = @id',
        { id: userId }
      )) || [];

      if (!user || user.length === 0) {
        throw new ValidationError('User not found');
      }

      const userRecord = user[0];
      if (!userRecord.passwordHash) {
        throw new ValidationError('Cannot unlink: no password set as fallback authentication method');
      }

      // Delete the OAuth provider link
      await executeDb(
        'DELETE FROM OAuthProviders WHERE userId = @userId AND provider = @provider',
        { userId, provider }
      );

      return {
        status: 200,
        jsonBody: {
          success: true,
          message: `${provider} account unlinked successfully`
        }
      };
    }

    throw new ValidationError('Unsupported method');
  } catch (error) {
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('linkedAccounts', {
  methods: ['GET', 'POST'],
  authLevel: 'anonymous',
  handler: linkedAccountsHandler,
  route: 'linked-accounts'
});
