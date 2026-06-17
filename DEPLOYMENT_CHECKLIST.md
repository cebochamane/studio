# 🚀 Production Deployment Checklist

## Phase 1: Infrastructure Setup (Week 1)

### Azure Resources
- [ ] Create Azure SQL Database for production
- [ ] Create Azure Storage Account for blob storage
- [ ] Create Azure Key Vault for secrets management
- [ ] Create Azure Functions app
- [ ] Create Application Insights for monitoring
- [ ] Create Azure App Service for frontend (or use Static Web App)

### Database
- [ ] Provision SQL Database
- [ ] Apply migration: `20260509_wave1_schema_stabilization.sql`
- [ ] Apply migration: `20260510_wave2_grade_intelligence.sql`
- [ ] Apply migration: `20260511_leitner_flashcard_system.sql`
- [ ] Create database backups strategy
- [ ] Set up read replicas for high availability

### Service Configuration
- [ ] Set up Azure AI/OpenAI resource
- [ ] Configure Azure Speech Services
- [ ] Set up Queue Storage for lecture processing
- [ ] Configure Blob Storage for file uploads

## Phase 2: Application Hardening (Week 2)

### Security
- [ ] Generate new JWT_SECRET (strong, random)
- [ ] Configure SSL/TLS certificates
- [ ] Set up HTTPS redirect
- [ ] Enable CORS for production domain only
- [ ] Configure CSRF protection
- [ ] Enable rate limiting on auth endpoints
- [ ] Set up API authentication headers

### Authentication
- [ ] Register Google OAuth app
- [ ] Register LinkedIn OAuth app
- [ ] Register Apple OAuth app
- [ ] Configure OAuth redirect URIs
- [ ] Set up OAuth token refresh strategy
- [ ] Configure session timeout

### Environment Configuration
- [ ] Create `.env.production` with all secrets
- [ ] Store secrets in Azure Key Vault
- [ ] Configure environment variables in Azure Functions
- [ ] Configure frontend environment variables
- [ ] Set up secret rotation schedule

## Phase 3: Code Deployment (Week 2)

### Backend (Azure Functions)
- [ ] Fix Azure Functions deployment (currently non-functional)
- [ ] Deploy to Azure Functions
- [ ] Configure application settings
- [ ] Set up continuous deployment
- [ ] Configure API endpoints

### Frontend
- [ ] Optimize bundle size (currently 705KB)
- [ ] Implement code splitting
- [ ] Build production bundle
- [ ] Deploy to Azure Static Web Apps or App Service
- [ ] Configure CDN for static assets

### AI Engine
- [ ] Build Docker image for AI Engine
- [ ] Deploy to Azure Container Instances or App Service
- [ ] Configure service authentication
- [ ] Set up API rate limiting

## Phase 4: Monitoring & Testing (Week 3)

### Testing
- [ ] Run full E2E test suite
- [ ] Run load testing
- [ ] Security penetration testing
- [ ] Database backup/restore testing
- [ ] Failover testing

### Monitoring Setup
- [ ] Configure Application Insights alerts
- [ ] Set up error tracking (Sentry)
- [ ] Configure log aggregation
- [ ] Set up performance dashboards
- [ ] Configure uptime monitoring

### Documentation
- [ ] Document deployment process
- [ ] Create runbooks for common operations
- [ ] Document scaling procedures
- [ ] Create disaster recovery plan
- [ ] Document API endpoints for third parties

## Phase 5: Launch Preparation (Week 3-4)

### Pre-Launch
- [ ] Conduct security audit
- [ ] Perform penetration testing
- [ ] Test backup and restore procedures
- [ ] Configure DNS records
- [ ] Set up email notifications
- [ ] Create status page

### Launch
- [ ] Blue-green deployment setup
- [ ] Rollback plan prepared
- [ ] Support team trained
- [ ] Communication plan ready
- [ ] Monitoring alerts validated

## Phase 6: Post-Launch (Ongoing)

### Operations
- [ ] Monitor error rates and performance
- [ ] Optimize slow queries
- [ ] Scale resources as needed
- [ ] Rotate secrets quarterly
- [ ] Update dependencies monthly
- [ ] Security patches immediately

---

## Environment Variables Required

```bash
# Frontend (.env.production)
VITE_API_BASE_URL=https://api.uhambo.com/api/

# Backend (Azure Functions - local.settings.json)
AZURE_SQL_CONNECTION_STRING=Server=tcp:prod.database.windows.net,1433;Initial Catalog=uhambo-prod;...
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;AccountName=uhambo;...
JWT_SECRET=<strong-random-secret-from-keyvault>
NODE_ENV=production
AZURE_OPENAI_API_KEY=<from-keyvault>
AZURE_OPENAI_ENDPOINT=https://uhambo-openai.openai.azure.com/
AI_ENGINE_BASE_URL=https://ai-engine.uhambo.com/
FRONTEND_BASE_URL=https://uhambo.com/
GOOGLE_CLIENT_ID=<oauth-client-id>
GOOGLE_CLIENT_SECRET=<from-keyvault>
LINKEDIN_CLIENT_ID=<oauth-client-id>
LINKEDIN_CLIENT_SECRET=<from-keyvault>
```

## Critical Deadlines

- **Database Setup**: Must be complete before backend deployment
- **Environment Secrets**: Must be in Key Vault before any deployment
- **SSL Certificates**: Must be ready before going live
- **Monitoring**: Must be configured before launch
- **Documentation**: Must be complete 48 hours before launch

## Estimated Timeline

- **Week 1**: Infrastructure setup
- **Week 2**: Hardening and deployment
- **Week 3**: Testing and launch prep
- **Week 4**: Launch and stabilization

**Total: 4 weeks to production**
