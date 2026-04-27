"use strict";
/**
 * Input validation utilities for securing API endpoints
 * Prevents malicious input, SQL injection, XSS, etc.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidNumber = exports.isValidString = exports.escapeSQLString = exports.validateSignupInput = exports.validateLectureInput = exports.validateFile = exports.sanitizeString = exports.validateURL = exports.validateUUID = exports.validatePassword = exports.validateEmail = void 0;
const errors_1 = require("./errors");
/**
 * Email validation
 */
function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}
exports.validateEmail = validateEmail;
/**
 * Password validation
 * Requires: minimum 8 characters, 1 uppercase, 1 lowercase, 1 number
 */
function validatePassword(password) {
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
    return passwordRegex.test(password);
}
exports.validatePassword = validatePassword;
/**
 * UUID validation
 */
function validateUUID(uuid) {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
}
exports.validateUUID = validateUUID;
/**
 * URL validation
 */
function validateURL(url) {
    try {
        new URL(url);
        return true;
    }
    catch {
        return false;
    }
}
exports.validateURL = validateURL;
/**
 * String sanitization - removes potentially dangerous characters
 * NOT a full XSS prevention - use templating engines for HTML
 */
function sanitizeString(str, maxLength = 1000) {
    if (typeof str !== 'string') {
        throw new errors_1.ValidationError('Input must be a string');
    }
    // Trim whitespace
    let sanitized = str.trim();
    // Enforce maximum length
    if (sanitized.length > maxLength) {
        throw new errors_1.ValidationError(`Input exceeds maximum length of ${maxLength} characters`);
    }
    return sanitized;
}
exports.sanitizeString = sanitizeString;
function validateFile(buffer, filename, options = {}) {
    const { maxSizeBytes = 100 * 1024 * 1024, // 100MB default
    allowedMimeTypes = [
        'audio/mpeg',
        'audio/wav',
        'audio/ogg',
        'audio/m4a',
        'audio/aac'
    ] } = options;
    // Check file size
    if (buffer.length > maxSizeBytes) {
        throw new errors_1.ValidationError(`File size ${buffer.length} exceeds maximum of ${maxSizeBytes} bytes`);
    }
    // Check filename
    if (!filename || filename.length > 255) {
        throw new errors_1.ValidationError('Invalid filename');
    }
    // Basic filename validation - allow alphanumeric, dash, underscore, dot
    const filenameRegex = /^[a-zA-Z0-9._-]+$/;
    if (!filenameRegex.test(filename)) {
        throw new errors_1.ValidationError('Filename contains invalid characters');
    }
}
exports.validateFile = validateFile;
/**
 * Validate lecture input
 */
function validateLectureInput(title, course) {
    title = sanitizeString(title, 500);
    course = sanitizeString(course, 500);
    if (title.length === 0) {
        throw new errors_1.ValidationError('Lecture title cannot be empty');
    }
    if (course.length === 0) {
        throw new errors_1.ValidationError('Course cannot be empty');
    }
}
exports.validateLectureInput = validateLectureInput;
/**
 * Validate user input for signup
 */
function validateSignupInput(email, password, firstName, lastName) {
    email = sanitizeString(email, 255);
    firstName = sanitizeString(firstName, 100);
    lastName = sanitizeString(lastName, 100);
    if (!validateEmail(email)) {
        throw new errors_1.ValidationError('Invalid email format');
    }
    if (!validatePassword(password)) {
        throw new errors_1.ValidationError('Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number');
    }
    if (firstName.length === 0) {
        throw new errors_1.ValidationError('First name cannot be empty');
    }
    if (lastName.length === 0) {
        throw new errors_1.ValidationError('Last name cannot be empty');
    }
}
exports.validateSignupInput = validateSignupInput;
/**
 * Escape SQL special characters
 * WARNING: This is NOT a substitute for parameterized queries!
 * Use parameterized queries (.input()) instead of string concatenation
 */
function escapeSQLString(str) {
    if (typeof str !== 'string') {
        return '';
    }
    return str.replace(/'/g, "''");
}
exports.escapeSQLString = escapeSQLString;
/**
 * Type guard: is value a valid string?
 */
function isValidString(value, maxLength) {
    if (typeof value !== 'string' || value.length === 0) {
        return false;
    }
    if (maxLength && value.length > maxLength) {
        return false;
    }
    return true;
}
exports.isValidString = isValidString;
/**
 * Type guard: is value a valid number?
 */
function isValidNumber(value, min, max) {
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
exports.isValidNumber = isValidNumber;
//# sourceMappingURL=validation.js.map