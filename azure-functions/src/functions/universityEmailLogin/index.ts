/**
 * University Email Login
 * Allow students to sign in/up using their university email
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { queryOneDb, executeDb } from '@shared/db';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { initializeSentry, captureMessage } from '@shared/monitoring';
import { sendUniversityVerificationCode } from '@shared/email';
import { withRetry } from '@shared/retry';
import { withDatabaseTimeout } from '@shared/timeout';
import { v4 as uuidv4 } from 'uuid';

interface UniversityEmailLoginRequest {
  email: string;
  domain: string;
}

interface UniversityEmailLoginResponse {
  sent: boolean;
  message: string;
}

// List of supported university domains
const SUPPORTED_UNIVERSITIES: Record<string, { name: string; shortName: string }> = {
  'student.wits.ac.za': { name: 'University of the Witwatersrand', shortName: 'Wits' },
  'student.uct.ac.za': { name: 'University of Cape Town', shortName: 'UCT' },
  'student.sun.ac.za': { name: 'Stellenbosch University', shortName: 'Stellenbosch' },
  'student.up.ac.za': { name: 'University of Pretoria', shortName: 'UP' },
  'student.ru.ac.za': { name: 'Rhodes University', shortName: 'Rhodes' },
  'student.ukzn.ac.za': { name: 'University of KwaZulu-Natal', shortName: 'UKZN' },
  'student.mandela.ac.za': { name: 'Nelson Mandela University', shortName: 'Mandela' },
  'student.nmmu.ac.za': { name: 'Nelson Mandela Metropolitan University', shortName: 'NMMU' },
  'student.uj.ac.za': { name: 'University of Johannesburg', shortName: 'UJ' },
  'student.unizulu.ac.za': { name: 'University of Zululand', shortName: 'UniZulu' },
  'student.univen.ac.za': { name: 'University of Venda', shortName: 'UNIVEN' },
  'student.nwu.ac.za': { name: 'North-West University', shortName: 'NWU' }
};

/**
 * POST /api/login-with-university-email
 * Send verification code to university email
 */
async function universityEmailLoginHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'universityEmailLogin - Request started');

  initializeSentry();

  try {
    const body = (await request.json()) as UniversityEmailLoginRequest;
    const { email, domain } = body;

    // Validate input
    if (!email || !domain) {
      throw new ValidationError('email and domain are required');
    }

    if (!SUPPORTED_UNIVERSITIES[domain]) {
      throw new ValidationError('Unsupported university domain');
    }

    // Verify email format matches domain
    if (!email.endsWith(`@${domain}`)) {
      throw new ValidationError('Email does not match the specified domain');
    }

    // Check if user exists
    const existingUser = await withDatabaseTimeout(
      async () =>
        queryOneDb('SELECT id, firstName, lastName, emailVerified FROM Users WHERE email = @email', {
          email
        }),
      'Check existing user'
    ) as { id: string; firstName: string; lastName: string; emailVerified: number } | undefined;

    let userId = existingUser?.id;

    if (!existingUser) {
      // Create new user (auto-extracted name from email)
      userId = uuidv4();
      const emailPrefix = email.split('@')[0];
      const firstName = emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
      const lastName = 'Student';

      await withRetry(
        async () =>
          executeDb(
            `INSERT INTO Users (id, email, firstName, lastName, passwordHash, emailVerified, createdAt, updatedAt)
             VALUES (@id, @email, @firstName, @lastName, @passwordHash, 0, @createdAt, @updatedAt)`,
            {
              id: userId,
              email,
              firstName,
              lastName,
              passwordHash: '', // No password for university email login
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            }
          ),
        { maxAttempts: 3 }
      );

      Logger.info(context, `New university email user created: ${email}`);
      captureMessage(`New university email signup: ${email} from ${domain}`, 'info');
    } else {
      Logger.info(context, `Existing university email user found: ${email}`);
    }

    if (!userId) {
      throw new ValidationError('Unable to resolve user for verification');
    }

    // Generate 6-digit verification code
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const codeExpiry = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

    // Store verification code
    await withRetry(
      async () =>
        executeDb(
          `INSERT INTO UniversityEmailVerifications (id, userId, email, code, codeExpiry, isVerified, createdAt)
           VALUES (@id, @userId, @email, @code, @codeExpiry, 0, @createdAt)`,
          {
            id: uuidv4(),
            userId,
            email,
            code: verificationCode,
            codeExpiry,
            createdAt: new Date().toISOString()
          }
        ),
      { maxAttempts: 3 }
    );

    // Send verification email with 6-digit code
    const uniName = SUPPORTED_UNIVERSITIES[domain]?.name ?? domain;
    await sendUniversityVerificationCode(email, verificationCode, uniName);

    Logger.info(context, `University email verification sent to ${email}`);
    captureMessage(`University email verification code sent to ${email}`, 'info');

    return {
      status: 200,
      jsonBody: {
        sent: true,
        message: 'Verification code has been sent to your university email'
      } as UniversityEmailLoginResponse
    };
  } catch (error) {
    Logger.error(context, 'universityEmailLogin failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('universityEmailLogin', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'login-with-university-email',
  handler: universityEmailLoginHandler
});
