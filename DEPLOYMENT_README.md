# Staging Deployment README

This file explains how to configure the GitHub Actions workflow and run staging migrations safely.

## Secrets used by the workflow
- `AZURE_SQL_SERVER` — fully qualified server name (e.g. `my-staging-server.database.windows.net`).
- `AZURE_SQL_DB` — database name (e.g. `studio_staging`).
- `AZURE_SQL_USER` — SQL username for migrations.
- `AZURE_SQL_PASSWORD` — SQL password (store as secret).
- `AZURE_CREDENTIALS` — optional: Azure service principal JSON for `azure/login` action (if deploying to Azure). Format: `{"clientId":"...","clientSecret":"...","subscriptionId":"...","tenantId":"..."}`.

Add these as repository secrets (Settings → Secrets → Actions) or use organization secrets.

## How the workflow works
The workflow `.github/workflows/staging-deploy.yml` triggers on pushes to the `staging` branch and does the following:
1. Checks out the code
2. Installs Node.js and dependencies
3. Runs tests (`npm run test`)
4. Builds the project (`npm run build`)
5. Runs `scripts/run_staging_migrations.ps1` to apply `.sql` files in `azure-functions/migrations/` (uses `sqlcmd`)
6. (Optional) Logs into Azure via `azure/login`
7. Placeholder for your deployment step (replace with your service-specific action)

## Running migrations locally (Windows PowerShell)
1. Ensure `sqlcmd` is installed and available on PATH.
2. Run the script and provide credentials via environment variables or prompt:

```powershell
$env:DB_SERVER = 'my-staging-server.database.windows.net'
$env:DB_NAME = 'studio_staging'
$env:DB_USER = 'deployuser'
.\scripts\run_staging_migrations.ps1
```

Or pass parameters interactively:

```powershell
pwsh ./scripts/run_staging_migrations.ps1 -Server 'my-staging-server.database.windows.net' -Database 'studio_staging' -User 'deployuser'
# The script will prompt for the password
```

## Adding a concrete Azure deployment step
Below are two example GitHub Actions steps you can paste into `.github/workflows/staging-deploy.yml` after migration step.

### Example: Deploy to Azure Web App (Linux or Windows container)
Requires `AZURE_CREDENTIALS` secret.

```yaml
- name: Deploy to Azure Web App
  uses: azure/webapps-deploy@v2
  with:
    app-name: 'your-staging-app-name'      # replace
    publish-profile: ${{ secrets.AZURE_PUBLISH_PROFILE }}
    package: '.'
```

> Alternative: If using service principal JSON, use `azure/login` then `az webapp deploy` in a shell step.

### Example: Deploy Azure Functions (zip deploy)

```yaml
- name: Azure Login
  uses: azure/login@v1
  with:
    creds: ${{ secrets.AZURE_CREDENTIALS }}

- name: Deploy Azure Function App
  run: |
    az functionapp deployment source config-zip --resource-group myResourceGroup --name myFunctionApp --src ./azure-functions/dist/package.zip
```

Replace `myResourceGroup`, `myFunctionApp`, and path to your built artifact.

## CI safety recommendations
- Always run `npm run test` and `npm run build` before running migrations in CI.
- Keep migrations idempotent (use `IF NOT EXISTS` / `IF COL_LENGTH`) — our `azure-functions/migrations` follow that pattern.
- Use a read-only staging snapshot when possible before applying migrations.
- Use feature flags or gradual rollout for risky schema changes.

## Rollback strategy
- Keep DB backups or automated snapshots of the staging database before running migrations.
- If a migration fails, abort deployment and restore from the snapshot.
- For destructive migrations, consider two-step deploys where schema is backward-compatible, then remove old code in a later deploy.

## Next steps you may want me to do
- Add concrete Azure deployment steps tailored to your infrastructure (App Service, Functions, or containers).
- Create a GitHub Actions approval gate (manual review) before running migrations.
- Add integration/E2E smoke tests to run after deployment.

If you want a specific deploy step added to the workflow, tell me which target (Azure Web App, Azure Functions, container registry + AKS, or other) and I’ll add the exact actions and required secrets.