// Re-export everything from the email directory module.
// This file exists so the CI generates dist/shared/email.js, overwriting the
// stale flat file left over from before the email module became a directory.
export * from './email/index';
