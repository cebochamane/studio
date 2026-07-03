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

// Known university domains for display names — any .ac.za domain is accepted
const KNOWN_UNIVERSITIES: Record<string, { name: string; shortName: string }> = {
  'myuct.ac.za': { name: 'University of Cape Town', shortName: 'UCT' },
  'uct.ac.za': { name: 'University of Cape Town', shortName: 'UCT' },
  'students.wits.ac.za': { name: 'University of the Witwatersrand', shortName: 'Wits' },
  'wits.ac.za': { name: 'University of the Witwatersrand', shortName: 'Wits' },
  'sun.ac.za': { name: 'Stellenbosch University', shortName: 'Stellenbosch' },
  'stud.sun.ac.za': { name: 'Stellenbosch University', shortName: 'Stellenbosch' },
  'tuks.co.za': { name: 'University of Pretoria', shortName: 'UP' },
  'up.ac.za': { name: 'University of Pretoria', shortName: 'UP' },
  'stu.ukzn.ac.za': { name: 'University of KwaZulu-Natal', shortName: 'UKZN' },
  'ukzn.ac.za': { name: 'University of KwaZulu-Natal', shortName: 'UKZN' },
  'mandela.ac.za': { name: 'Nelson Mandela University', shortName: 'NMU' },
  'student.uj.ac.za': { name: 'University of Johannesburg', shortName: 'UJ' },
  'uj.ac.za': { name: 'University of Johannesburg', shortName: 'UJ' },
  'ru.ac.za': { name: 'Rhodes University', shortName: 'Rhodes' },
  'nwu.ac.za': { name: 'North-West University', shortName: 'NWU' },
  'unizulu.ac.za': { name: 'University of Zululand', shortName: 'UniZulu' },
  'univen.ac.za': { name: 'University of Venda', shortName: 'UNIVEN' },
  'dut.ac.za': { name: 'Durban University of Technology', shortName: 'DUT' },
  'cput.ac.za': { name: 'Cape Peninsula University of Technology', shortName: 'CPUT' },
  'tut.ac.za': { name: 'Tshwane University of Technology', shortName: 'TUT' },
  'wsu.ac.za': { name: 'Walter Sisulu University', shortName: 'WSU' },
  'ufh.ac.za': { name: 'University of Fort Hare', shortName: 'UFH' },
  'ul.ac.za': { name: 'University of Limpopo', shortName: 'UL' },
  'uwc.ac.za': { name: 'University of the Western Cape', shortName: 'UWC' },
  'unisa.ac.za': { name: 'University of South Africa', shortName: 'UNISA' },
  'smu.ac.za': { name: 'Sefako Makgatho Health Sciences University', shortName: 'SMU' },
  'cut.ac.za': { name: 'Central University of Technology', shortName: 'CUT' },
  'mut.ac.za': { name: 'Mangosuthu University of Technology', shortName: 'MUT' },
  'vut.ac.za': { name: 'Vaal University of Technology', shortName: 'VUT' },
};

function getUniversityInfo(domain: string): { name: string; shortName: string } {
  return KNOWN_UNIVERSITIES[domain] ?? { name: 'South African University', shortName: domain.replace('.ac.za', '').replace('.co.za', '').toUpperCase() };
}

function isSupportedDomain(domain: string): boolean {
  return domain.endsWith('.ac.za') || domain in KNOWN_UNIVERSITIES;
}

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

    if (!isSupportedDomain(domain)) {
      throw new ValidationError('Please use a South African university email address (.ac.za)');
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
    const uniName = getUniversityInfo(domain).name;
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
    // Temporary: expose actual error for debugging
    const debugMsg = error instanceof Error ? error.message : String(error);
    return { status: statusCode, jsonBody: { ...body, _debug: debugMsg } };
  }
}

app.http('universityEmailLogin', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'login-with-university-email',
  handler: universityEmailLoginHandler
});
