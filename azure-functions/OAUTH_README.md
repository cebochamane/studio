OAuth configuration
===================

This file documents the environment variables required to enable social sign-in flows.

Environment variables (development / production):

- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` - OAuth client for Google
- `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET` - OAuth client for LinkedIn
- `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` - Apple Sign In config; `APPLE_PRIVATE_KEY` must contain the PEM private key (newline escaped if stored in single line)
- `FRONTEND_BASE_URL` - (optional) URL to redirect back to after social auth (defaults to origin)

Notes:
- After creating apps in provider consoles, set the provider redirect URI to `https://<your-backend-host>/api/oauth/<provider>/callback`.
- For development, you can set `VITE_API_BASE_URL` in the frontend to point at your backend (e.g. `http://localhost:7071/api`).
- Apple requires generating a key with your Apple Developer account and storing the private key in `APPLE_PRIVATE_KEY`.

Security:
- Store client secrets and private keys in Key Vault / secure secrets store in production. Do not check secrets into source control.
