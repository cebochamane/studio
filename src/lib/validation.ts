/**
 * Shared input validation utilities for the frontend.
 * Rules are intentionally aligned with the backend validation
 * in azure-functions/src/shared/validation.ts to prevent
 * frontend/backend mismatch errors.
 */

/**
 * Password requirements (must match backend validatePassword):
 * - Minimum 8 characters
 * - At least 1 uppercase letter
 * - At least 1 lowercase letter
 * - At least 1 digit
 * - Only letters, digits, and @$!%*?& special characters
 */
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;

export const PASSWORD_RULES_MESSAGE =
  'Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number';

export function validatePassword(password: string): boolean {
  return PASSWORD_REGEX.test(password);
}

/**
 * Email validation (matches backend pattern)
 */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}
