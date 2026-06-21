# Uhambo Security Review

> **Date:** June 17, 2026  
> **Auditor:** Staff Software Engineer  
> **Status:** Issues identified, mitigations proposed

---

## Executive Summary

This security review covers the Uhambo platform's authentication, data storage, API security, and deployment configuration. The platform has a solid foundation with JWT auth, 2FA support, rate limiting, and field-level encryption. However, several critical and high-severity issues need to be addressed before production deployment.

---

## Findings

### Critical

#### S1: JWT Stored in sessionStorage (XSS Risk)

**Location:** `src/lib/api.ts:28`  
**Severity:** Critical  
**Status:** Open

**Issue:** The JWT token is stored in `sessionStorage`, making it accessible to any JavaScript running on the same origin. An XSS vulnerability would allow an attacker to steal the token.

**Mitigation:**
- Migrate to httpOnly + Secure + SameSite=Strict cookies set by the backend
- The frontend should not handle tokens directly
- This is acknowledged in a TODO comment at `api.ts:17-24`

**Priority:** HIGH — Implement before production

#### S2: No CSRF Protection

**Location:** All API endpoints  
**Severity:** Critical  
**Status:** Open

**Issue:** No anti-CSRF tokens are implemented. While the platform uses JWT in sessionStorage (not cookies), OAuth callbacks and future cookie-based auth would be vulnerable.

**Mitigation:**
- Implement CSRF tokens for state-changing operations
- Use SameSite=Strict cookies when migrating to cookie-based auth
- Validate Origin/Referer headers on sensitive endpoints

---

### High

#### S3: Prompt Injection Risk

**Location:** `azure-functions/src/shared/ai.ts`  
**Severity:** High  
**Status:** Open

**Issue:** User input is directly interpolated into AI system prompts without sanitization. A malicious user could inject instructions to override the system prompt.

**Example vulnerable pattern:**
```typescript
content: `Generate ${cardCount} flashcards from this course content:${weakTopicHint}\n\n${content.slice(0, 6000)}`
```

**Mitigation:**
- Implement input sanitization for AI prompts
- Use a separate, validated context field for user content
- Add prompt injection detection
- Never allow user content in system messages

#### S4: In-Memory Rate Limiting

**Location:** `azure-functions/src/shared/rateLimiter.ts:19`  
**Severity:** High  
**Status:** Open

**Issue:** Rate limiting uses an in-memory `Map<string, RateLimitEntry>`. This resets on every function cold start and doesn't work across multiple instances.

**Mitigation:**
- Migrate to distributed rate limiting (Redis or Azure Cache for Redis)
- Use Azure Functions built-in rate limiting where possible
- Implement IP-based rate limiting at the API Gateway level

#### S5: No File Upload Validation

**Location:** `azure-functions/src/shared/blob.ts`  
**Severity:** High  
**Status:** Open

**Issue:** The blob upload function accepts any buffer without MIME type validation, size limits, or virus scanning.

**Mitigation:**
- Validate MIME type before upload
- Enforce maximum file size (e.g., 50MB)
- Implement virus scanning for uploaded files
- Use Azure Defender for Storage

#### S6: Azure Functions Auth Level Set to 'anonymous'

**Location:** All function definitions (e.g., `login/index.ts:234`)  
**Severity:** High  
**Status:** Open

**Issue:** All Azure Functions are registered with `authLevel: 'anonymous'`. Authentication is handled in code via JWT verification, but this means the Functions host itself doesn't enforce any authentication.

**Mitigation:**
- Use Azure Functions Easy Auth (App Service Authentication) as defense in depth
- Set appropriate auth levels for different function tiers
- Implement API Management (APIM) layer with authentication policies

---

### Medium

#### S7: Missing Security Headers

**Location:** Backend responses  
**Severity:** Medium  
**Status:** Open

**Issue:** No Content-Security-Policy, HSTS, X-Frame-Options, or X-Content-Type-Options headers are set on backend responses.

**Mitigation:**
- Add security headers middleware to the backend
- Implement CSP with strict policies
- Enable HSTS for production

#### S8: No Request Size Limiting

**Location:** Backend  
**Severity:** Medium  
**Status:** Open

**Issue:** No middleware limits request body size, making the platform vulnerable to resource exhaustion attacks.

**Mitigation:**
- Implement request size limits (e.g., 10MB for API calls, 100MB for uploads)
- Configure Azure Functions `functionTimeout` and `maxRequestBodySize`

#### S9: Error Details in Responses

**Location:** `azure-functions/src/shared/errors.ts`  
**Severity:** Medium  
**Status:** Open

**Issue:** Some error responses may leak internal details (stack traces, configuration info).

**Mitigation:**
- Ensure production error responses are generic
- Log detailed errors server-side only
- Use a consistent error response format

#### S10: No Audit Logging

**Location:** Backend  
**Severity:** Medium  
**Status:** Open

**Issue:** No centralized audit trail for sensitive operations (login, profile changes, data access).

**Mitigation:**
- Implement audit logging for all sensitive operations
- Log to Azure Application Insights or a dedicated audit table
- Include user ID, action, timestamp, and IP address

---

## Environment Variables Audit

### Secrets Found in Code

| Location | Issue | Status |
|----------|-------|--------|
| `docker-compose.yml:13` | `MSSQL_SA_PASSWORD` passed as env var | ✅ Uses `${}` syntax, no hardcoded value |
| `docker-compose.yml:43` | SQL connection string built from env vars | ✅ No hardcoded secrets |
| `azure-functions/src/shared/env.ts` | All secrets from env vars | ✅ Proper pattern |
| `.env.example` | Template only, no real values | ✅ Safe |

**No hardcoded secrets found.** All credentials are properly sourced from environment variables.

### Missing Environment Variables

| Variable | Purpose | Priority |
|----------|---------|----------|
| `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT` | Document Intelligence service | HIGH |
| `AZURE_DOCUMENT_INTELLIGENCE_KEY` | Document Intelligence API key | HIGH |
| `AZURE_REDIS_CONNECTION_STRING` | Distributed rate limiting | MEDIUM |
| `AZURE_APPLICATION_INSIGHTS_KEY` | Telemetry | MEDIUM |
| `CORS_ORIGINS` | Explicit CORS configuration | MEDIUM |

---

## Recommendations

### Immediate (Before Production)
1. Migrate JWT storage from sessionStorage to httpOnly cookies
2. Implement distributed rate limiting with Redis
3. Add file upload validation (MIME type, size, virus scan)
4. Add security headers middleware
5. Implement audit logging

### Short-term (Next Sprint)
6. Add CSRF protection
7. Implement prompt injection sanitization
8. Add request size limiting
9. Configure Azure Functions Easy Auth
10. Set up Azure Application Insights

### Long-term (Backlog)
11. Implement API Management (APIM) layer
12. Add penetration testing to CI/CD
13. Implement data encryption at rest for all storage
14. Set up automated security scanning (Dependabot, Snyk)
15. Implement rate limiting per-user (not just per-IP)

---

## Compliance Considerations

For South African educational data, consider:
- **POPIA** (Protection of Personal Information Act) compliance
- Data retention policies for student information
- Consent management for data processing
- Data breach notification procedures
- Student data access and deletion rights

---

*End of Security Review*