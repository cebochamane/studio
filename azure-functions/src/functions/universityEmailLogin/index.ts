/**
 * University Email Login
 * Allow students to sign in/up using their university email
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import * as nodeCrypto from 'crypto';
import { queryOneDb, executeDb } from '@shared/db';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { initializeSentry, captureMessage } from '@shared/monitoring';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const sgMail = require('@sendgrid/mail') as typeof import('@sendgrid/mail');
import { withRetry } from '@shared/retry';
import { withDatabaseTimeout } from '@shared/timeout';
import { checkRateLimitAsync, RATE_LIMITS } from '@shared/rateLimiter';
import { v4 as uuidv4 } from 'uuid';

interface UniversityEmailLoginRequest {
  email: string;
  domain: string;
  firstName?: string;
  lastName?: string;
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
    // Rate limit: 5 code sends per email per 15 min to prevent email bombing
    const clientIp = request.headers.get('x-ms-client-ip') || request.headers.get('x-forwarded-for') || 'unknown';
    const body = (await request.json()) as UniversityEmailLoginRequest;
    const { email, domain, firstName: bodyFirstName, lastName: bodyLastName } = body;

    // Validate input
    if (!email || !domain) {
      throw new ValidationError('email and domain are required');
    }

    await checkRateLimitAsync(undefined, `uni-email-send:${email}:${clientIp}`, {
      ...RATE_LIMITS.LOGIN,
      maxRequests: 5,
      windowMs: 15 * 60 * 1000,
    });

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
      userId = uuidv4();
      const firstName = bodyFirstName?.trim() || email.split('@')[0];
      const lastName = bodyLastName?.trim() || 'Student';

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
      // Update name if it looks like a student number and real names were provided
      const looksLikeStudentNumber = /\d/.test(existingUser.firstName) || existingUser.lastName === 'Student';
      if (looksLikeStudentNumber && bodyFirstName?.trim() && bodyLastName?.trim()) {
        await executeDb(
          'UPDATE Users SET firstName = @firstName, lastName = @lastName, updatedAt = @updatedAt WHERE id = @id',
          { id: userId, firstName: bodyFirstName.trim(), lastName: bodyLastName.trim(), updatedAt: new Date().toISOString() }
        );
      }
    }

    if (!userId) {
      throw new ValidationError('Unable to resolve user for verification');
    }

    // Generate 6-digit verification code using CSPRNG
    const verificationCode = nodeCrypto.randomInt(100000, 1000000).toString();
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

    // Send verification email with 6-digit code directly via SendGrid
    const uniName = getUniversityInfo(domain).name;
    const apiKey = process.env.SENDGRID_API_KEY;
    if (!apiKey) throw new Error('SENDGRID_API_KEY is not configured');
    sgMail.setApiKey(apiKey);
    await sgMail.send({
      to: email,
      from: { email: 'noreply@uhambo.io', name: 'Uhambo' },
      subject: `${verificationCode} — your Uhambo verification code`,
      html: `<!DOCTYPE html><html><body style="margin:0;padding:40px 20px;font-family:Georgia,serif;background:#f9f9f9;color:#111"><table width="100%"><tr><td align="center"><table width="560" style="background:#fff;border:1px solid #e5e5e5;border-radius:12px;overflow:hidden"><tr><td style="padding:40px 48px 32px"><p style="margin:0 0 4px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#888">Uhambo</p><h1 style="margin:0 0 24px;font-size:28px;font-weight:500">Your verification code</h1><p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#444">Enter this code to verify your ${uniName} email and sign in to Uhambo:</p><div style="background:#f5f5f5;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px"><span style="font-size:42px;font-weight:700;letter-spacing:0.2em;color:#111;font-family:monospace">${verificationCode}</span></div><p style="margin:0;font-size:13px;color:#888">This code expires in 10 minutes.</p></td></tr></table></td></tr></table></body></html>`,
      text: `Your Uhambo verification code is: ${verificationCode}\n\nThis code expires in 10 minutes.`,
    });

    Logger.info(context, `University email verification sent to ${email}`);
    captureMessage(`University email verification code sent to ${email}`, 'info');

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          sent: true,
          message: 'Verification code has been sent to your university email'
        } as UniversityEmailLoginResponse
      }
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
