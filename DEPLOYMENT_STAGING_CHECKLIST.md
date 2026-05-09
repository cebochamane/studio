# Staging Deployment Checklist

This checklist covers the steps to deploy backend endpoints and database migrations to the staging environment.

## Pre-deploy checks
- [ ] Ensure feature branch is merged into the `staging` branch (or the branch used for staging).
- [ ] Run the full test suite locally and ensure all tests pass:

```bash
npm ci
npm run test
```

- [ ] Build frontend and backend artifacts locally to verify no build-time issues:

```bash
# Frontend
npm run build
# Backend (if applicable)
# e.g. cd azure-functions && npm run build
```

- [ ] Verify migrations are present and idempotent in `azure-functions/migrations/` (use `IF NOT EXISTS` / `IF COL_LENGTH`).
- [ ] Prepare staging environment variables (copy from staging secrets manager) and confirm values for:
  - Database connection string
  - OAuth client IDs/secrets for Google/LinkedIn/Apple (staging values)
  - Email provider credentials
  - Any third-party API keys

## Database migration
- [ ] Backup staging database snapshot (if supported).
- [ ] Run migrations in a non-blocking mode on staging (test run first):

```powershell
# Example for running .sql migrations against Azure SQL
sqlcmd -S <staging-server> -d <db> -U <user> -P <password> -i azure-functions/migrations/20260506_add_email_verified_to_users.sql
# Or use your CI migration runner
```

- [ ] Verify the new columns/tables exist and that no data was lost.

## Deploy services
- [ ] Push container images or artifacts to staging registry (if using containerized deploy).
- [ ] Deploy backend services (Azure Functions / App Service) using your pipeline.
- [ ] Deploy frontend to staging static host (Vercel / Netlify / Azure Static Web Apps) or server.

## Post-deploy verification
- [ ] Smoke-test critical flows:
  - Signup / Login / Password reset
  - OAuth login flows (Google/LinkedIn/Apple)
  - 2FA flow
  - Profile update and account linking
- [ ] Run end-to-end basic smoke tests via automated scripts or Postman collection.
- [ ] Check logs for errors and health metrics: latency, error rate, CPU/memory.
- [ ] Validate that migrations applied correctly (sample some DB rows).

## Rollback plan
- [ ] If critical issues found, rollback to previous staging artifact and restore DB from snapshot if necessary.

## Notes
- Always run migrations in a way that is safe for production (idempotent, non-destructive where possible).
- Coordinate scheduled downtime with QA and stakeholders if schema changes are not backwards compatible.
