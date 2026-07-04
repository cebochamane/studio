"use strict";
/**
 * University Email Login
 * Allow students to sign in/up using their university email
 */
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const monitoring_1 = require("@shared/monitoring");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const sgMail = require('@sendgrid/mail');
const retry_1 = require("@shared/retry");
const timeout_1 = require("@shared/timeout");
const uuid_1 = require("uuid");
// Known university domains for display names — any .ac.za domain is accepted
const KNOWN_UNIVERSITIES = {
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
function getUniversityInfo(domain) {
    return KNOWN_UNIVERSITIES[domain] ?? { name: 'South African University', shortName: domain.replace('.ac.za', '').replace('.co.za', '').toUpperCase() };
}
function isSupportedDomain(domain) {
    return domain.endsWith('.ac.za') || domain in KNOWN_UNIVERSITIES;
}
/**
 * POST /api/login-with-university-email
 * Send verification code to university email
 */
async function universityEmailLoginHandler(request, context) {
    errors_1.Logger.info(context, 'universityEmailLogin - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const body = (await request.json());
        const { email, domain } = body;
        // Validate input
        if (!email || !domain) {
            throw new errors_1.ValidationError('email and domain are required');
        }
        if (!isSupportedDomain(domain)) {
            throw new errors_1.ValidationError('Please use a South African university email address (.ac.za)');
        }
        // Verify email format matches domain
        if (!email.endsWith(`@${domain}`)) {
            throw new errors_1.ValidationError('Email does not match the specified domain');
        }
        // Check if user exists
        const existingUser = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)('SELECT id, firstName, lastName, emailVerified FROM Users WHERE email = @email', {
            email
        }), 'Check existing user');
        let userId = existingUser?.id;
        if (!existingUser) {
            // Create new user (auto-extracted name from email)
            userId = (0, uuid_1.v4)();
            const emailPrefix = email.split('@')[0];
            const firstName = emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
            const lastName = 'Student';
            await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`INSERT INTO Users (id, email, firstName, lastName, passwordHash, emailVerified, createdAt, updatedAt)
             VALUES (@id, @email, @firstName, @lastName, @passwordHash, 0, @createdAt, @updatedAt)`, {
                id: userId,
                email,
                firstName,
                lastName,
                passwordHash: '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            }), { maxAttempts: 3 });
            errors_1.Logger.info(context, `New university email user created: ${email}`);
            (0, monitoring_1.captureMessage)(`New university email signup: ${email} from ${domain}`, 'info');
        }
        else {
            errors_1.Logger.info(context, `Existing university email user found: ${email}`);
        }
        if (!userId) {
            throw new errors_1.ValidationError('Unable to resolve user for verification');
        }
        // Generate 6-digit verification code
        const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
        const codeExpiry = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes
        // Store verification code
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`INSERT INTO UniversityEmailVerifications (id, userId, email, code, codeExpiry, isVerified, createdAt)
           VALUES (@id, @userId, @email, @code, @codeExpiry, 0, @createdAt)`, {
            id: (0, uuid_1.v4)(),
            userId,
            email,
            code: verificationCode,
            codeExpiry,
            createdAt: new Date().toISOString()
        }), { maxAttempts: 3 });
        // Send verification email with 6-digit code directly via SendGrid
        const uniName = getUniversityInfo(domain).name;
        const apiKey = process.env.SENDGRID_API_KEY;
        if (!apiKey)
            throw new Error('SENDGRID_API_KEY is not configured');
        sgMail.setApiKey(apiKey);
        await sgMail.send({
            to: email,
            from: { email: 'noreply@uhambo.io', name: 'Uhambo' },
            subject: `${verificationCode} — your Uhambo verification code`,
            html: `<!DOCTYPE html><html><body style="margin:0;padding:40px 20px;font-family:Georgia,serif;background:#f9f9f9;color:#111"><table width="100%"><tr><td align="center"><table width="560" style="background:#fff;border:1px solid #e5e5e5;border-radius:12px;overflow:hidden"><tr><td style="padding:40px 48px 32px"><p style="margin:0 0 4px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#888">Uhambo</p><h1 style="margin:0 0 24px;font-size:28px;font-weight:500">Your verification code</h1><p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#444">Enter this code to verify your ${uniName} email and sign in to Uhambo:</p><div style="background:#f5f5f5;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px"><span style="font-size:42px;font-weight:700;letter-spacing:0.2em;color:#111;font-family:monospace">${verificationCode}</span></div><p style="margin:0;font-size:13px;color:#888">This code expires in 10 minutes.</p></td></tr></table></td></tr></table></body></html>`,
            text: `Your Uhambo verification code is: ${verificationCode}\n\nThis code expires in 10 minutes.`,
        });
        errors_1.Logger.info(context, `University email verification sent to ${email}`);
        (0, monitoring_1.captureMessage)(`University email verification code sent to ${email}`, 'info');
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: {
                    sent: true,
                    message: 'Verification code has been sent to your university email'
                }
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'universityEmailLogin failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('universityEmailLogin', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: 'login-with-university-email',
    handler: universityEmailLoginHandler
});
//# sourceMappingURL=index.js.map