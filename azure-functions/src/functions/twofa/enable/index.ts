import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import * as speakeasy from 'speakeasy';
import * as qrcode from 'qrcode';
import { Logger, handleError } from '@shared/errors';
import { envConfig } from '@shared/env';
import { initializeSentry } from '@shared/monitoring';
import { authenticateRequest } from '@shared/auth';
import { encryptField, isFieldEncryptionConfigured } from '@shared/fieldEncryption';

interface Enable2FAResponse {
  success: boolean;
  data?: {
    secret: string;
    qrCode: string; // Data URL for QR code
    manualEntryKey: string;
  };
  error?: string;
}

/**
 * enable2fa - POST /api/2fa/enable
 * Generate TOTP secret and QR code for user to scan with authenticator app
 * Requires authentication
 */
async function enable2FAHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, '2fa/enable - Request started');

  initializeSentry();

  try {
    // Validate environment
    const envCheck = envConfig.validate();
    if (!envCheck.valid) {
      return {
        status: 503,
        jsonBody: {
          success: false,
          error: 'Service configuration incomplete'
        }
      };
    }

    const auth = authenticateRequest(request);
    const userId = auth.userId;

    // Generate TOTP secret
    const secret = speakeasy.generateSecret({
      name: `Uhambo (${auth.email})`,
      issuer: 'Uhambo',
      length: 32 // Longer key for better security
    });

    if (!secret.otpauth_url) {
      throw new Error('Failed to generate OTP auth URL');
    }

    // Generate QR code
    let qrCode: string;
    try {
      qrCode = await qrcode.toDataURL(secret.otpauth_url);
    } catch (error) {
      Logger.error(context, 'QR code generation failed', error);
      throw error;
    }

    Logger.info(context, `Generated TOTP secret for user ${userId}`);

    // Warn if field encryption is not configured
    if (!isFieldEncryptionConfigured()) {
      Logger.warn(context, 'FIELD_ENCRYPTION_KEY not set - 2FA secret will be stored unencrypted. Configure for production.');
    }

    const response: Enable2FAResponse = {
      success: true,
      data: {
        secret: secret.base32,
        qrCode,
        manualEntryKey: secret.base32
      }
    };

    return {
      status: 200,
      jsonBody: response
    };
  } catch (error) {
    Logger.error(context, '2fa/enable failed', error);
    const { statusCode, body } = handleError(error);
    return {
      status: statusCode,
      jsonBody: body
    };
  }
}

app.http('enable2fa', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: '2fa/enable',
  handler: enable2FAHandler
});
