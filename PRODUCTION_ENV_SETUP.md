# Production Environment Setup Guide

This document covers all environment variables and secrets needed to run Uhambo in production.

## Quick Start (Local Development)

Create a `.env.local` file in the root:
```bash
VITE_API_BASE_URL=http://localhost:7071/api
```

Create `azure-functions/.env` for local Azure Functions:
```bash
AzureWebJobsStorage=UseDevelopmentStorage=true
AZURE_SQL_CONNECTION_STRING=Server=localhost;Database=uhambo;User Id=sa;Password=YourPassword123!;Encrypt=false;
JWT_SECRET=dev-secret-key-change-in-production
SENDGRID_API_KEY=SG.xxxx  # Optional for dev
FRONTEND_URL=http://localhost:5173
```

## Production Environment Variables

### Core Database & Storage
```bash
AZURE_SQL_CONNECTION_STRING=Server=your-server.database.windows.net;Database=uhambo;User Id=admin;Password=...;Encrypt=true;Connection Timeout=30;
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;AccountName=...;AccountKey=...;EndpointSuffix=core.windows.net
BLOB_CONTAINER_NAME=lectures
AZURE_STORAGE_QUEUE_NAME=process-lectures
```

### JWT & Security
```bash
JWT_SECRET=<generate-random-64-char-string>  # Use: openssl rand -base64 32
NODE_ENV=production
```

### Email Service (SendGrid)
```bash
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxx  # Get from: sendgrid.com
EMAIL_FROM=noreply@uhambo.io
FRONTEND_URL=https://uhambo.io
```

**Setup SendGrid:**
1. Sign up at https://sendgrid.com (free plan available)
2. Create API key in Settings → API Keys
3. Verify sender email in Sender Authentication
4. Copy `SG.xxxxx` key to `SENDGRID_API_KEY`

### Azure AI/Cognitive Services
```bash
AZURE_OPENAI_API_KEY=<your-azure-openai-key>
AZURE_OPENAI_ENDPOINT=https://<your-resource>.openai.azure.com/
AZURE_OPENAI_DEPLOYMENT_NAME=gpt-4  # or gpt-35-turbo
AZURE_SPEECH_KEY=<your-speech-services-key>
AZURE_SPEECH_REGION=eastus  # or your region
AZURE_SEARCH_ENDPOINT=https://<your-search>.search.windows.net
AZURE_SEARCH_API_KEY=<your-search-admin-key>
AZURE_SEARCH_INDEX_NAME=lecture-chunks
```

### OAuth Providers (Must Create)

#### Google Sign-In
```bash
GOOGLE_CLIENT_ID=xxxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxx
```

**Setup Google OAuth:**
1. Go to https://console.cloud.google.com/
2. Create a new project
3. Enable Google+ API
4. Go to Credentials → Create OAuth 2.0 Client ID
5. Application type: Web application
6. Authorized redirect URIs: `https://yourdomain.com/api/oauth/google/callback`
7. Copy Client ID and Secret

#### Apple Sign In
```bash
APPLE_CLIENT_ID=com.uhambo.app
APPLE_TEAM_ID=XXXXXXXXXX
APPLE_KEY_ID=XXXXXXXXXX
APPLE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQE...
-----END PRIVATE KEY-----
```

**Setup Apple Sign In:**
1. Go to https://developer.apple.com/
2. Create App ID (Identifier: com.uhambo.app)
3. Enable Sign in with Apple capability
4. Create a private key for your App ID (Download the .p8 file)
5. Copy values:
   - Team ID: from top-right in developer account
   - Key ID: shown when you created the key
   - Private Key: content of the .p8 file

Store the private key with escaped newlines:
```bash
# Instead of actual newlines, use \n
APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQIBADA...\n-----END PRIVATE KEY-----"
```

#### LinkedIn OAuth
```bash
LINKEDIN_CLIENT_ID=xxxxxxx
LINKEDIN_CLIENT_SECRET=xxxxxxxxxxxxxxx
```

**Setup LinkedIn OAuth:**
1. Go to https://www.linkedin.com/developers/apps
2. Create new app (Company must exist)
3. Go to Auth tab
4. Authorized redirect URLs: `https://yourdomain.com/api/oauth/linkedin/callback`
5. Copy Client ID and Client Secret

### University Email Authentication

University email login is automatically supported for major South African universities. Students can sign in using their `@student.*.ac.za` email addresses from:

- University of the Witwatersrand (Wits)
- University of Cape Town (UCT)
- Stellenbosch University
- University of Pretoria (UP)
- Rhodes University
- University of KwaZulu-Natal (UKZN)
- Nelson Mandela University
- University of Johannesburg (UJ)
- University of Zululand (UniZulu)
- University of Venda (UNIVEN)
- North-West University (NWU)

**How it works:**
1. Student enters their university email (e.g., `student@student.wits.ac.za`)
2. System automatically detects the university
3. 6-digit verification code sent to their email
4. User enters code to verify and auto-logs in
5. Account created automatically on first login

**No additional configuration needed** - this is built into the system. The `SENDGRID_API_KEY` is used to send verification codes.

### Monitoring & Logging
```bash
SENTRY_DSN=https://xxxxxx@sentry.io/xxxxxx  # Optional
APPLICATION_INSIGHTS_CONNECTION_STRING=InstrumentationKey=...  # Azure Application Insights
```

### Frontend Configuration

Create `src/.env.production`:
```bash
VITE_API_BASE_URL=https://api.uhambo.io/api  # or your backend domain
```

Or set in build process:
```bash
npm run build -- --define=VITE_API_BASE_URL=https://api.uhambo.io/api
```

## Secrets Management (Azure Key Vault)

For production, store secrets in Azure Key Vault instead of environment files:

```bash
# List what to store
az keyvault secret set --vault-name uhambo-vault --name db-connection-string --value "..."
az keyvault secret set --vault-name uhambo-vault --name jwt-secret --value "..."
az keyvault secret set --vault-name uhambo-vault --name sendgrid-api-key --value "..."
az keyvault secret set --vault-name uhambo-vault --name google-client-id --value "..."
az keyvault secret set --vault-name uhambo-vault --name google-client-secret --value "..."
# ... etc for all secrets
```

Then in Azure Function app settings, reference them:
```
AZURE_SQL_CONNECTION_STRING = @Microsoft.KeyVault(SecretUri=https://uhambo-vault.vault.azure.net/secrets/db-connection-string/)
```

## Deployment Checklist

- [ ] All OAuth apps created with correct redirect URIs
- [ ] SendGrid account set up and API key obtained
- [ ] Azure resources provisioned (SQL, Storage, Key Vault, etc.)
- [ ] All secrets stored in Key Vault or secure env vars
- [ ] `FRONTEND_URL` set to production domain
- [ ] `VITE_API_BASE_URL` set to backend API domain
- [ ] `NODE_ENV=production`
- [ ] Database migrations run on production database
- [ ] CORS configured to allow frontend domain
- [ ] HTTPS enforced on all endpoints
- [ ] Monitoring (Sentry/Application Insights) configured
- [ ] Rate limiting tested under load
- [ ] Backup strategy configured

## Testing Configuration

Before going live, test each authentication flow:

### Email/Password Sign Up
```bash
1. Click "Create account"
2. Enter email, password, name
3. Should receive verification email
4. Verify email → redirected to onboarding
```

### Google Sign In
```bash
1. Click "Continue with Google"
2. Authorize app in Google consent screen
3. Should auto-login and go to onboarding/dashboard
```

### Apple Sign In
```bash
1. Click "Continue with Apple"
2. Authorize app
3. Should auto-login and go to onboarding/dashboard
```

### LinkedIn Sign In
```bash
1. Click "Continue with LinkedIn"
2. Authorize app
3. Should auto-login and go to onboarding/dashboard
```

### University Email Sign In
```bash
1. Click "Continue with University Email"
2. Enter university email (e.g., student@student.wits.ac.za)
3. System detects university
4. Receive 6-digit code in email
5. Enter code → auto-login
6. First-time users should see onboarding
```

### Existing User Social Login
```bash
1. Sign up with one method (email + password)
2. Log out
3. Try to sign in with different method (Google)
4. System should recognize same email and link accounts
5. Should log in successfully
```

## Troubleshooting

### Emails not sending
- Check `SENDGRID_API_KEY` is correct (starts with `SG.`)
- Check `EMAIL_FROM` is verified in SendGrid dashboard
- Check logs in SendGrid Activity Feed
- In development, emails logged to console if no SendGrid key

### University email verification failing
- Verify student is using correct university domain
- Check email is actually sent by SendGrid
- Ensure 6-digit code is entered correctly (no spaces)
- Code expires after 10 minutes

### OAuth callback failing
- Verify redirect URI matches exactly in provider console
- Check `FRONTEND_URL` is set correctly
- Check client ID/secret are correct
- For Apple, verify private key format (use \n not actual newlines)
- Check browser console for CORS errors

### Database connection failing
- Verify SQL Server firewall allows your IP
- Check connection string format and escaping
- Ensure Azure SQL instance is not paused
- Verify credentials are correct

### Token generation failing
- Check `JWT_SECRET` is set and is not empty
- Verify `JWT_SECRET` is different in production vs development
- Check token expiry settings

---

**Last Updated:** May 2026
**Next Review:** June 2026
