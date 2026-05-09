import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { queryOneDb, executeDb } from '@shared/db';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { envConfig } from '@shared/env';
import { initializeSentry, captureMessage, setUserContext } from '@shared/monitoring';
import { withRetry } from '@shared/retry';

// Generic OAuth start and callback handler for Google, LinkedIn, Apple

function buildRedirectUrl(origin: string, path: string) {
  return `${origin}${path}`;
}

async function exchangeGoogleCode(code: string, redirectUri: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId || '',
      client_secret: clientSecret || '',
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    })
  });
  const tokenJson = await tokenRes.json();
  if (!tokenJson.access_token) throw new Error('Failed to exchange Google code');

  const userInfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` }
  });
  const userInfo = await userInfoRes.json();
  return { providerId: userInfo.sub, email: userInfo.email, firstName: userInfo.given_name, lastName: userInfo.family_name, picture: userInfo.picture };
}

async function exchangeLinkedInCode(code: string, redirectUri: string) {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
  const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: clientId || '',
      client_secret: clientSecret || ''
    })
  });
  const tokenJson = await tokenRes.json();
  if (!tokenJson.access_token) throw new Error('Failed to exchange LinkedIn code');

  const meRes = await fetch('https://api.linkedin.com/v2/me', { headers: { Authorization: `Bearer ${tokenJson.access_token}` } });
  const me = await meRes.json();
  const emailRes = await fetch('https://api.linkedin.com/v2/emailAddress?q=members&projection=(elements*(handle~))', { headers: { Authorization: `Bearer ${tokenJson.access_token}` } });
  const emailJson = await emailRes.json();
  const email = emailJson?.elements?.[0]?.['handle~']?.emailAddress;
  return { providerId: me.id, email, firstName: me.localizedFirstName, lastName: me.localizedLastName, picture: undefined };
}

// Apple requires JWT client secret. We'll attempt to build it if env vars present.
async function exchangeAppleCode(code: string, redirectUri: string) {
  const clientId = process.env.APPLE_CLIENT_ID;
  const teamId = process.env.APPLE_TEAM_ID;
  const keyId = process.env.APPLE_KEY_ID;
  const privateKey = process.env.APPLE_PRIVATE_KEY; // PEM format
  if (!clientId || !teamId || !keyId || !privateKey) throw new Error('Apple Sign In not configured');
  // Create client_secret JWT
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: teamId,
    iat: now,
    exp: now + 15777000, // 6 months
    aud: 'https://appleid.apple.com',
    sub: clientId
  };
  const clientSecret = jwt.sign(claims, privateKey.replace(/\\r\\n/g, '\n'), { algorithm: 'ES256', keyid: keyId });

  const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret
    })
  });
  const tokenJson = await tokenRes.json();
  if (!tokenJson.id_token && !tokenJson.access_token) throw new Error('Failed to exchange Apple code');
  // id_token is a JWT with user info when present
  let payload: any = {};
  if (tokenJson.id_token) {
    const parts = tokenJson.id_token.split('.');
    if (parts.length >= 2) {
      try { payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8')); } catch {};
    }
  }
  return { providerId: payload.sub || tokenJson.sub, email: payload.email, firstName: undefined, lastName: undefined, picture: undefined };
}

async function ensureLocalUserForSocial(provider: string, providerId: string, email?: string, firstName?: string, lastName?: string) {
  // Try to find user by provider mapping
  let existing = await queryOneDb('SELECT userId FROM OAuthProviders WHERE provider = @provider AND providerId = @providerId', { provider, providerId }).catch(() => undefined) as { userId?: string } | undefined;
  if (existing && existing.userId) {
    const user = await queryOneDb('SELECT id, email, firstName, lastName FROM Users WHERE id = @id', { id: existing.userId }).catch(() => undefined);
    return user as any;
  }

  // If not found by provider, try by email
  if (email) {
    const byEmail = await queryOneDb('SELECT id, email, firstName, lastName FROM Users WHERE email = @email', { email }).catch(() => undefined);
    if (byEmail && (byEmail as any).id) {
      // Link provider
      await executeDb(`INSERT INTO OAuthProviders (id, userId, provider, providerId, createdAt, updatedAt) VALUES (@id, @userId, @provider, @providerId, @createdAt, @updatedAt)`, {
        id: uuidv4(),
        userId: (byEmail as any).id,
        provider,
        providerId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }).catch(() => undefined);
      return byEmail as any;
    }
  }

  // Create a new user if none exists
  const userId = uuidv4();
  const passwordHash = await bcrypt.hash(uuidv4(), 10);
  const now = new Date().toISOString();
  await executeDb(`INSERT INTO Users (id, email, passwordHash, firstName, lastName, isActive, createdAt, updatedAt) VALUES (@id, @email, @passwordHash, @firstName, @lastName, 1, @createdAt, @updatedAt)`, {
    id: userId,
    email: email || `user+${userId}@localhost`,
    passwordHash,
    firstName: firstName || 'Social',
    lastName: lastName || 'User',
    createdAt: now,
    updatedAt: now
  });

  await executeDb(`INSERT INTO OAuthProviders (id, userId, provider, providerId, createdAt, updatedAt) VALUES (@id, @userId, @provider, @providerId, @createdAt, @updatedAt)`, {
    id: uuidv4(),
    userId,
    provider,
    providerId,
    createdAt: now,
    updatedAt: now
  }).catch(() => undefined);

  return { id: userId, email: email || null, firstName, lastName };
}

async function startHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  Logger.info(context, 'oauth start - Request started');
  initializeSentry();
  try {
    const provider = (request.params.provider || '').toLowerCase();
    const origin = request.headers.get('x-forwarded-proto') ? `${request.headers.get('x-forwarded-proto')}://${request.headers.get('x-forwarded-host') || request.headers.get('host')}` : `${request.headers.get('host') ? 'https' : 'http'}://${request.headers.get('host')}`;
    const urlSearch = request.url.includes('?') ? new URL(request.url).searchParams : null;
    const redirectTo = urlSearch ? urlSearch.get('redirectTo') || '' : '';
    const rawState = urlSearch ? urlSearch.get('state') || '' : '';

    const redirectUri = buildRedirectUrl(origin, `/api/oauth/${provider}/callback`);

    if (provider === 'google') {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.searchParams.set('client_id', clientId || '');
      url.searchParams.set('redirect_uri', redirectUri);
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('scope', 'openid email profile');
      if (rawState) url.searchParams.set('state', encodeURIComponent(rawState));
      else if (redirectTo) url.searchParams.set('state', encodeURIComponent(JSON.stringify({ redirectTo })));
      return { status: 302, headers: { Location: url.toString() } };
    }

    if (provider === 'linkedin') {
      const clientId = process.env.LINKEDIN_CLIENT_ID;
      const url = new URL('https://www.linkedin.com/oauth/v2/authorization');
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('client_id', clientId || '');
      url.searchParams.set('redirect_uri', redirectUri);
      url.searchParams.set('scope', 'r_liteprofile r_emailaddress');
      if (rawState) url.searchParams.set('state', encodeURIComponent(rawState));
      else if (redirectTo) url.searchParams.set('state', encodeURIComponent(JSON.stringify({ redirectTo })));
      return { status: 302, headers: { Location: url.toString() } };
    }

    if (provider === 'apple') {
      const clientId = process.env.APPLE_CLIENT_ID;
      const url = new URL('https://appleid.apple.com/auth/authorize');
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('response_mode', 'form_post');
      url.searchParams.set('client_id', clientId || '');
      url.searchParams.set('redirect_uri', redirectUri);
      url.searchParams.set('scope', 'name email');
      if (rawState) url.searchParams.set('state', encodeURIComponent(rawState));
      else if (redirectTo) url.searchParams.set('state', encodeURIComponent(JSON.stringify({ redirectTo })));
      return { status: 302, headers: { Location: url.toString() } };
    }

    return { status: 400, jsonBody: { success: false, error: 'Unsupported provider' } };
  } catch (error) {
    Logger.error(context, 'oauth start failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

async function callbackHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  Logger.info(context, 'oauth callback - Request started');
  initializeSentry();
  try {
    const provider = (request.params.provider || '').toLowerCase();
    // code may come via query or body for Apple (form_post)
    const codeFromUrl = request.url ? new URL(request.url).searchParams.get('code') : null;
    const stateFromUrl = request.url ? new URL(request.url).searchParams.get('state') : undefined;
    let codeFromBody: string | null = null;
    try {
      const body = await request.text();
      if (body) codeFromBody = new URLSearchParams(body).get('code');
    } catch {}
    const code = codeFromUrl || codeFromBody;
    const state = stateFromUrl;
    const origin = request.headers.get('x-forwarded-proto') ? `${request.headers.get('x-forwarded-proto')}://${request.headers.get('x-forwarded-host') || request.headers.get('host')}` : `${request.headers.get('host') ? 'https' : 'http'}://${request.headers.get('host')}`;
    const redirectTo = state ? JSON.parse(decodeURIComponent(state)).redirectTo : '';
    const redirectUri = buildRedirectUrl(origin, `/api/oauth/${provider}/callback`);

    if (!code) throw new ValidationError('Missing authorization code');

    let profile: any;
    if (provider === 'google') profile = await exchangeGoogleCode(code, redirectUri);
    else if (provider === 'linkedin') profile = await exchangeLinkedInCode(code, redirectUri);
    else if (provider === 'apple') profile = await exchangeAppleCode(code, redirectUri);
    else throw new ValidationError('Unsupported provider');

    let user: any;
    // support explicit linking via short-lived linkToken passed in state
    let stateObj: any = {};
    try { stateObj = state ? JSON.parse(decodeURIComponent(state)) : {}; } catch {}
    if (stateObj && stateObj.linkToken) {
      const nowIso = new Date().toISOString();
      const linkRec = await queryOneDb('SELECT userId FROM LinkTokens WHERE token = @token AND expiresAt > @now', { token: stateObj.linkToken, now: nowIso }).catch(() => undefined) as { userId?: string } | undefined;
      if (linkRec && linkRec.userId) {
        // create provider mapping for the existing user
        try {
          await executeDb(`INSERT INTO OAuthProviders (id, userId, provider, providerId, createdAt, updatedAt) VALUES (@id, @userId, @provider, @providerId, @createdAt, @updatedAt)`, {
            id: uuidv4(),
            userId: linkRec.userId,
            provider,
            providerId: profile.providerId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        } catch {}
        // delete link token to prevent reuse
        try { await executeDb('DELETE FROM LinkTokens WHERE token = @token', { token: stateObj.linkToken }); } catch {}
        user = await queryOneDb('SELECT id, email, firstName, lastName FROM Users WHERE id = @id', { id: linkRec.userId }).catch(() => undefined);
      } else {
        // fallback to normal social signin behavior
        user = await ensureLocalUserForSocial(provider, profile.providerId, profile.email, profile.firstName, profile.lastName);
      }
    } else {
      user = await ensureLocalUserForSocial(provider, profile.providerId, profile.email, profile.firstName, profile.lastName);
    }

    // Issue JWT
    const jwtSecret = envConfig.get('jwtSecret');
    const expiresIn = 86400;
    const token = jwt.sign({ userId: user.id || user.userId || user.id, email: profile.email }, jwtSecret, { expiresIn });

    captureMessage(`Social login: ${provider} user ${profile.email}`, 'info');

    // Redirect back to frontend with token
    const finalRedirect = redirectTo || (process.env.FRONTEND_BASE_URL || (request.headers.get('origin') || '/'));
    const separator = finalRedirect.includes('?') ? '&' : '?';
    const location = `${finalRedirect}${separator}token=${encodeURIComponent(token)}`;
    return { status: 302, headers: { Location: location } };
  } catch (error) {
    Logger.error(context, 'oauth callback failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('oauthStart', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: startHandler,
  route: 'oauth/{provider}/start'
});

app.http('oauthCallback', {
  methods: ['GET', 'POST'],
  authLevel: 'anonymous',
  handler: callbackHandler,
  route: 'oauth/{provider}/callback'
});
