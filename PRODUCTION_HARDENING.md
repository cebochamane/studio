# Production Hardening Checklist - UHAMBO

## Environment & Secrets Management

### 1. Azure Key Vault Setup
- [ ] Create Azure Key Vault resource in Azure Portal
- [ ] Store all secrets:
  - Database connection strings (production vs development)
  - OpenAI API keys
  - Azure AI Search admin keys
  - Azure Speech Synthesis API keys
  - Session encryption keys
  - JWT secret keys
- [ ] Configure managed identities for Azure Functions to access Key Vault
- [ ] Enable purge protection and soft delete

### 2. Environment Variables
Create `.env.production` with Key Vault references:
```
DATABASE_URL=@Microsoft.KeyVault(SecretUri=https://your-vault.vault.azure.net/secrets/db-connection/)
OPENAI_API_KEY=@Microsoft.KeyVault(SecretUri=...)
AI_SEARCH_ADMIN_KEY=@Microsoft.KeyVault(SecretUri=...)
JWT_SECRET=@Microsoft.KeyVault(SecretUri=...)
```

## Backend Hardening

### 3. Azure Functions Configuration
- [ ] Set function app to HTTPS only
- [ ] Enable authentication (Azure AD, API keys)
- [ ] Configure CORS properly (whitelist domains)
- [ ] Set appropriate function timeout values
- [ ] Enable Application Insights for monitoring
- [ ] Configure managed identities (avoid connection strings in app settings)

### 4. Database Security
- [ ] Use Azure SQL Database with firewall rules
- [ ] Enable Transparent Data Encryption (TDE)
- [ ] Configure SQL Auditing
- [ ] Use Azure SQL Defender for threat detection
- [ ] Implement network isolation (VNet service endpoints)
- [ ] Regular backups (automatic + point-in-time restore)
- [ ] Encrypt database connections (enforce SSL)

### 5. Error Handling & Logging
- [ ] All errors logged to Application Insights
- [ ] Sensitive data stripped from logs (passwords, keys, PII)
- [ ] Error tracking with unique error IDs for user support
- [ ] Structured logging with correlation IDs
- [ ] Alert thresholds configured for critical errors

### 6. API Security
- [ ] Rate limiting per user and IP
- [ ] Request validation on all endpoints
- [ ] CORS properly configured
- [ ] API versioning strategy
- [ ] Request size limits
- [ ] SQL injection prevention (parameterized queries - already implemented)
- [ ] XSS protection headers

## Frontend Hardening

### 7. Security Headers
- [ ] Content-Security-Policy (CSP)
- [ ] X-Content-Type-Options: nosniff
- [ ] X-Frame-Options: DENY
- [ ] Strict-Transport-Security (HSTS)
- [ ] X-XSS-Protection
- [ ] Referrer-Policy

### 8. Dependencies & Vulnerabilities
- [ ] Regular `npm audit` and `npm audit fix`
- [ ] Automated dependency updates (Dependabot)
- [ ] Security scanning in CI/CD
- [ ] Remove unused dependencies

### 9. Code Security
- [ ] Remove console.log statements from production builds
- [ ] Secure storage of auth tokens (httpOnly cookies preferred)
- [ ] Implement CSRF protection
- [ ] Input validation on all forms
- [ ] URL parameter validation
- [ ] Avoid eval() and dynamic code execution

## Deployment & Operations

### 10. CI/CD Pipeline
- [ ] Automated tests in pipeline
- [ ] Security scanning (SAST)
- [ ] Build artifacts signing
- [ ] Deployment approvals for production
- [ ] Rollback procedures documented
- [ ] Blue-green or canary deployment strategy

### 11. Monitoring & Alerting
- [ ] Application Insights configured
- [ ] Custom metrics for business logic
- [ ] Alerts for:
  - Error rate > 1%
  - Response time > 2s
  - Database connection failures
  - Authentication failures
  - Unusual API patterns
- [ ] Dashboards for real-time monitoring

### 12. Scaling & Performance
- [ ] Azure Functions auto-scaling configured
- [ ] Database query optimization (indexes)
- [ ] API response caching strategy
- [ ] CDN for static assets
- [ ] Load testing before production
- [ ] Resource allocation for concurrent users

## Compliance & Data Protection

### 13. Data Privacy
- [ ] User data encryption at rest
- [ ] User data encryption in transit
- [ ] GDPR compliance (if applicable):
  - Right to deletion implemented
  - User consent tracking
  - Data portability endpoints
- [ ] Regular security audits
- [ ] Privacy policy and terms of service

### 14. Backup & Disaster Recovery
- [ ] Automated daily backups
- [ ] Backup verification (restore tests)
- [ ] Cross-region replication for critical data
- [ ] RTO/RPO targets defined
- [ ] Disaster recovery runbook

## Deployment Commands

### Deploy to Production
```bash
# Test build
npm run build

# Deploy backend
cd azure-functions
npm run build
func azure functionapp publish <FunctionAppName>

# Deploy frontend (assuming Azure Static Web Apps)
# Files in /dist are deployed automatically

# Or manual blob storage upload
az storage blob upload-batch -d '$web' -s ./dist --account-name <StorageAccount>
```

### Verify Deployment
```bash
# Check function health
curl https://<FunctionAppName>.azurewebsites.net/api/health

# Check HTTPS enforcement
curl -I https://<Your Domain>

# Verify security headers
curl -I https://<Your Domain> | grep -E 'Strict-Transport-Security|X-Content-Type|Content-Security-Policy'
```

## Post-Deployment

### 15. Ongoing Maintenance
- [ ] Monthly security patches for all dependencies
- [ ] Quarterly penetration testing
- [ ] Log retention policies
- [ ] Cost optimization review
- [ ] Performance optimization review
- [ ] User feedback monitoring
- [ ] Incident response procedures

## Monitoring Queries (Application Insights)

### Error Tracking
```kusto
traces
| where severityLevel == 3
| summarize count() by operation_Name
| order by count_ desc
```

### Slow Requests
```kusto
requests
| where duration > 2000
| summarize count(), avg(duration) by name
```

### Failed Authentications
```kusto
traces
| where message contains "authentication failed"
| summarize count() by client_IP
```

---

**Last Updated**: May 2026  
**Owner**: UHAMBO Dev Team  
**Next Review**: June 2026
