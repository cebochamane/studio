# 🚀 PRODUCTION DEPLOYMENT REQUIREMENTS

## BLOCKING ISSUES (MUST RESOLVE)

### 1. Azure Functions Backend Not Working ❌
**Problem**: Backend infrastructure is using temporary Express.js server, not Azure Functions
**Location**: `azure-functions/` directory with all Azure Functions code
**Solution**:
```bash
# Install Azure Functions Core Tools properly
npm install -g azure-functions-core-tools@4

# Fix the storage configuration issue
# Update local.settings.json to use proper connection strings
# Deploy to Azure Functions
func azure functionapp publish <app-name>
```
**Impact**: Current backend is in-memory, data won't persist across restarts

---

### 2. Database Not Connected ❌
**Problem**: No SQL database is actually connected
**Locations**: 
- `azure-functions/local.settings.json` (placeholder strings)
- `azure-functions/migrations/` (migration files exist but not applied)
**Solution**:
1. Provision Azure SQL Database
2. Run all migrations:
   ```sql
   -- Apply these in order:
   20260509_wave1_schema_stabilization.sql
   20260510_wave2_grade_intelligence.sql
   20260511_leitner_flashcard_system.sql
   ```
3. Update connection string in Key Vault
**Impact**: All data loss on server restart, no grade tracking, no flashcard persistence

---

### 3. Production Environment Not Configured ❌
**Problem**: Only development environment variable set
**Current `.env`**:
```
VITE_API_BASE_URL=http://localhost:7071/api/
```
**Need `.env.production`**:
```
VITE_API_BASE_URL=https://api.uhambo.com/api/
VITE_GA_ID=<google-analytics-id>
VITE_SENTRY_DSN=<sentry-error-tracking>
```
**Impact**: Can't deploy to production domain

---

### 4. OAuth Providers Not Set Up ❌
**Missing**: Google, LinkedIn, Apple authentication
**Current**: Only email/password works (which uses temporary backend)
**Solution**:
1. Create OAuth applications:
   - Google: https://console.developers.google.com
   - LinkedIn: https://www.linkedin.com/developers
   - Apple: https://developer.apple.com
2. Configure redirect URIs
3. Add credentials to Key Vault
4. Test OAuth flows
**Impact**: University email and OAuth login won't work

---

### 5. API Endpoints Return 404s ❌
**Problem**: Many features show "404 Not Found" errors
**Affected Endpoints**:
- Grade tracking APIs
- Flashcard endpoints  
- User profile endpoints
- Study workspace APIs
**Root Cause**: Temporary backend only has `/login`, `/signup`, `/test` endpoints
**Solution**: Deploy real Azure Functions backend with all endpoints
**Impact**: Most features won't work beyond login

---

## CRITICAL SECURITY ISSUES ⚠️

### 1. JWT Secret Exposed in Code
**Problem**: JWT secret visible in `temp-backend.cjs`
```javascript
'your-super-secret-jwt-key-change-in-production'
```
**Solution**:
- Generate new secret with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- Store in Azure Key Vault
- Never commit to repository

### 2. CORS Set to Accept All Origins
```javascript
app.use(cors()); // Accepts requests from ANYWHERE
```
**Solution**: Restrict to production domain
```javascript
app.use(cors({
  origin: 'https://uhambo.com',
  credentials: true
}));
```

### 3. No Rate Limiting
**Problem**: Authentication endpoints have no rate limiting
**Solution**: Configure Azure API Management or implement rate limiter
```javascript
const rateLimit = require('express-rate-limit');
app.use('/api/login', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5 // 5 requests per 15 minutes
}));
```

### 4. Secrets Not in Key Vault
**Problem**: All secrets should be in Azure Key Vault, not in code
**Solution**:
```bash
# Create Key Vault
az keyvault create --name uhambo-vault --resource-group uhambo

# Add secrets
az keyvault secret set --vault-name uhambo-vault --name jwt-secret --value <secret>
az keyvault secret set --vault-name uhambo-vault --name db-connection --value <conn-string>
```

---

## BUILD & DEPLOYMENT ISSUES ⚠️

### 1. Bundle Size Too Large (705KB)
**Problem**: Main bundle is 705KB, should be <250KB
**Solution**:
```javascript
// In vite.config.ts
build: {
  rollupOptions: {
    output: {
      manualChunks: {
        'pdf': ['pdfjs-dist'],
        'editor': ['@monaco-editor/react'],
        'charts': ['recharts']
      }
    }
  }
}
```

### 2. No Docker Configuration
**Problem**: Can't containerize for deployment
**Solution**: Create Dockerfile
```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/dist /app/dist
EXPOSE 8080
CMD ["npm", "run", "preview"]
```

### 3. No CI/CD Pipeline
**Problem**: No automated deployments
**Solution**: Create GitHub Actions or Azure Pipelines workflow

---

## MISSING FEATURES FOR PRODUCTION

### 1. Error Tracking
**Status**: ❌ Not configured
**Need**: Sentry integration for error monitoring
```bash
npm install @sentry/react @sentry/tracing
```

### 2. Analytics
**Status**: ❌ Not configured
**Need**: Google Analytics or Mixpanel
```bash
npm install react-ga4
```

### 3. Logging
**Status**: ❌ Not configured
**Need**: Winston or similar for structured logging

### 4. Monitoring Dashboard
**Status**: ❌ Not configured
**Need**: Application Insights or Datadog

### 5. Email Notifications
**Status**: ❌ Not configured
**Need**: SendGrid for password resets, notifications

---

## DEPLOYMENT SEQUENCE

### Week 1: Infrastructure
1. ✅ Provision Azure SQL Database
2. ✅ Create Azure Functions app
3. ✅ Create Azure Storage account
4. ✅ Set up Key Vault
5. ✅ Create Application Insights

### Week 2: Application
1. ⏳ Fix Azure Functions backend
2. ⏳ Apply database migrations
3. ⏳ Configure OAuth providers
4. ⏳ Optimize bundle size
5. ⏳ Create Docker images
6. ⏳ Deploy backend to Azure Functions
7. ⏳ Deploy frontend to Static Web App

### Week 3: Hardening
1. ⏳ Set up SSL certificates
2. ⏳ Configure rate limiting
3. ⏳ Enable monitoring
4. ⏳ Security audit
5. ⏳ Load testing

### Week 4: Launch
1. ⏳ DNS configuration
2. ⏳ Pre-launch testing
3. ⏳ Team training
4. ⏳ Go live
5. ⏳ Post-launch monitoring

---

## COMMANDS TO GET STARTED

```bash
# 1. Create Azure resources
az group create --name uhambo --location eastus

# 2. Create SQL Database
az sql server create --resource-group uhambo --name uhambo-sql \
  --admin-user sqladmin --admin-password <strong-password>

az sql db create --resource-group uhambo --server uhambo-sql \
  --name uhambo --service-objective S1

# 3. Create Azure Functions app
az functionapp create --resource-group uhambo --consumption-plan-location eastus \
  --runtime node --runtime-version 18 --functions-version 4 \
  --name uhambo-api --storage-account <storage-name>

# 4. Deploy backend
cd azure-functions
func azure functionapp publish uhambo-api

# 5. Apply migrations
sqlcmd -S uhambo-sql.database.windows.net -U sqladmin -P <password> \
  -d uhambo -i 20260509_wave1_schema_stabilization.sql

# 6. Deploy frontend
cd ..
npm run build
az staticwebapp create --name uhambo-app --resource-group uhambo \
  --location eastus --source ./dist
```

---

## SUCCESS CRITERIA

✅ Backend running on Azure Functions  
✅ Database connected with all tables created  
✅ All API endpoints working (not 404)  
✅ OAuth login working (Google, LinkedIn, Apple)  
✅ Grade tracking persisting data  
✅ Flashcards working end-to-end  
✅ HTTPS enabled and SSL cert valid  
✅ Performance metrics < 2s page load  
✅ Error rate < 0.1%  
✅ Uptime > 99.5%  

---

## RISK ASSESSMENT

| Risk | Severity | Mitigation |
|------|----------|-----------|
| Backend not deployed | CRITICAL | Deploy Azure Functions immediately |
| Database not connected | CRITICAL | Apply migrations to provisioned DB |
| OAuth not configured | HIGH | Register OAuth apps before launch |
| No monitoring | HIGH | Enable Application Insights |
| Security vulnerabilities | CRITICAL | Run security audit before launch |
| Bundle too large | MEDIUM | Implement code splitting |
| No error tracking | MEDIUM | Set up Sentry integration |

---

## NEXT STEPS (PRIORITIZED)

1. **TODAY**: Fix Azure Functions backend deployment
2. **THIS WEEK**: Provision Azure SQL Database and apply migrations
3. **THIS WEEK**: Set up OAuth providers
4. **NEXT WEEK**: Configure environment secrets in Key Vault
5. **NEXT WEEK**: Optimize bundle and create Docker images
6. **LAUNCH WEEK**: Full security audit and testing
