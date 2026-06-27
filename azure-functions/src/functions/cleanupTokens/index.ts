/**
 * Scheduled function — runs daily at 02:00 UTC.
 * Deletes expired rows from RefreshTokens and TokenBlacklist tables
 * to prevent unbounded table growth.
 */

import { app, InvocationContext } from '@azure/functions';
import { cleanupExpiredTokens } from '@shared/tokenManager';
import { Logger } from '@shared/errors';

async function cleanupTokensHandler(
  _timer: unknown,
  context: InvocationContext
): Promise<void> {
  Logger.info(context, 'cleanupTokens - Starting expired token cleanup');
  try {
    const count = await cleanupExpiredTokens();
    Logger.info(context, `cleanupTokens - Removed ${count} expired token records`);
  } catch (error) {
    Logger.error(context, 'cleanupTokens - Cleanup failed', error);
    throw error;
  }
}

app.timer('cleanupTokens', {
  schedule: '0 0 2 * * *', // 02:00 UTC daily
  handler: cleanupTokensHandler,
});
