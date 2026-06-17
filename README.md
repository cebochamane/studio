# Uhambo Local Test Setup

This workspace is set up for temporary local testing of the Uhambo app.

## Local temp mode

Copy `.env.example` to `.env` and keep these values local:

- `VITE_API_BASE_URL=http://localhost:7071/api`
- `VITE_OAUTH_REDIRECT_URL=http://localhost:8080/oauth/callback`
- `VITE_APP_URL=http://localhost:8080`
- `JWT_SECRET=...`

Start the temp backend and frontend, then use the login, signup, course creation, file upload, and grade tracking flows in the browser.

## Production secrets

Store OAuth client secrets and the JWT secret in Azure Key Vault for deployment. Inject them into the Function App or runtime environment instead of hardcoding them in source.
