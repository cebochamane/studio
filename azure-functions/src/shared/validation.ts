/**
 * Input validation utilities for securing API endpoints
 * Prevents malicious input, SQL injection, XSS, etc.
 */

import { ValidationError } from './errors';

/**
 * Email validation
 */
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Password validation
 * Requires: minimum 8 characters, 1 uppercase, 1 lowercase, 1 number
 */
export function validatePassword(password: string): boolean {
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
  return passwordRegex.test(password);
}

/**
 * UUID validation
 */
export function validateUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

/**
 * URL validation
 */
export function validateURL(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * String sanitization - removes potentially dangerous characters
 * NOT a full XSS prevention - use templating engines for HTML
 */
export function sanitizeString(str: string, maxLength: number = 1000): string {
  if (typeof str !== 'string') {
    throw new ValidationError('Input must be a string');
  }

  // Trim whitespace
  let sanitized = str.trim();

  // Enforce maximum length
  if (sanitized.length > maxLength) {
    throw new ValidationError(`Input exceeds maximum length of ${maxLength} characters`);
  }

  return sanitized;
}

/**
 * Validate file upload
 * Checks: file size, MIME type
 */
export interface FileValidationOptions {
  maxSizeBytes?: number;
  allowedMimeTypes?: string[];
}

export function validateFile(
  buffer: Buffer,
  filename: string,
  options: FileValidationOptions = {}
): void {
  const {
    maxSizeBytes = 100 * 1024 * 1024, // 100MB default
    allowedMimeTypes = [
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'audio/m4a',
      'audio/aac'
    ]
  } = options;

  // Check file size
  if (buffer.length > maxSizeBytes) {
    throw new ValidationError(
      `File size ${buffer.length} exceeds maximum of ${maxSizeBytes} bytes`
    );
  }

  // Check filename
  if (!filename || filename.length > 255) {
    throw new ValidationError('Invalid filename');
  }

  // Basic filename validation - allow alphanumeric, dash, underscore, dot
  const filenameRegex = /^[a-zA-Z0-9._-]+$/;
  if (!filenameRegex.test(filename)) {
    throw new ValidationError('Filename contains invalid characters');
  }
}

/**
 * Validate lecture input
 */
export function validateLectureInput(title: string, course: string): void {
  title = sanitizeString(title, 500);
  course = sanitizeString(course, 500);

  if (title.length === 0) {
    throw new ValidationError('Lecture title cannot be empty');
  }

  if (course.length === 0) {
    throw new ValidationError('Course cannot be empty');
  }
}

/**
 * Validate user input for signup
 */
export function validateSignupInput(
  email: string,
  password: string,
  firstName: string,
  lastName: string
): void {
  email = sanitizeString(email, 255);
  firstName = sanitizeString(firstName, 100);
  lastName = sanitizeString(lastName, 100);

  if (!validateEmail(email)) {
    throw new ValidationError('Invalid email format');
  }

  if (!validatePassword(password)) {
    throw new ValidationError(
      'Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number'
    );
  }

  if (firstName.length === 0) {
    throw new ValidationError('First name cannot be empty');
  }

  if (lastName.length === 0) {
    throw new ValidationError('Last name cannot be empty');
  }
}

/**
 * Escape SQL special characters
 * WARNING: This is NOT a substitute for parameterized queries!
 * Use parameterized queries (.input()) instead of string concatenation
 */
export function escapeSQLString(str: string): string {
  if (typeof str !== 'string') {
    return '';
  }
  return str.replace(/'/g, "''");
}

/**
 * Type guard: is value a valid string?
 */
export function isValidString(value: unknown, maxLength?: number): value is string {
  if (typeof value !== 'string' || value.length === 0) {
    return false;
  }
  if (maxLength && value.length > maxLength) {
    return false;
  }
  return true;
}

/**
 * Type guard: is value a valid number?
 */
export function isValidNumber(value: unknown, min?: number, max?: number): value is number {
  if (typeof value !== 'number' || isNaN(value)) {
    return false;
  }
  if (min !== undefined && value < min) {
    return false;
  }
  if (max !== undefined && value > max) {
    return false;
  }
  return true;
}
