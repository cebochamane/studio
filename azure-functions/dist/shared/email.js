"use strict";
/**
 * Email service for sending verification and password reset emails
 * Uses SendGrid for production
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateSecureToken = exports.sendPasswordResetEmail = exports.sendVerificationEmail = exports.initializeEmailService = void 0;
const errors_1 = require("./errors");
let sgMail = null;
/**
 * Lazy-load SendGrid client only if API key is present
 */
function getSendGridClient() {
    if (sgMail)
        return sgMail;
    const apiKey = process.env.SENDGRID_API_KEY;
    if (!apiKey)
        return null;
    try {
        sgMail = require('@sendgrid/mail');
        sgMail.setApiKey(apiKey);
        return sgMail;
    }
    catch (err) {
        console.error('Failed to load SendGrid:', err);
        return null;
    }
}
let emailConfig = null;
/**
 * Initialize email service
 */
function initializeEmailService(config) {
    emailConfig = {
        fromEmail: config?.fromEmail || process.env.EMAIL_FROM || 'noreply@uhambo.io',
        fromName: config?.fromName || 'Uhambo',
        sendGridKey: config?.sendGridKey || process.env.SENDGRID_API_KEY
    };
}
exports.initializeEmailService = initializeEmailService;
/**
 * Send email verification link
 */
async function sendVerificationEmail(email, userId, token, context) {
    try {
        if (!emailConfig) {
            initializeEmailService();
        }
        if (!emailConfig) {
            // Email service not configured, log a message
            if (context) {
                errors_1.Logger.warn(context, 'Email service not configured, skipping verification email');
            }
            else {
                console.warn('Email service not configured, skipping verification email');
            }
            return true;
        }
        const verificationUrl = `${process.env.FRONTEND_URL || 'https://uhambo.io'}/verify-email?token=${token}&userId=${userId}`;
        const html = `
      <h2>Welcome to Uhambo!</h2>
      <p>Please verify your email address to get started.</p>
      <p><a href="${verificationUrl}" style="background-color: #0066cc; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
        Verify Email
      </a></p>
      <p>Or copy this link: ${verificationUrl}</p>
      <p>This link expires in 24 hours.</p>
    `;
        // For production, integrate with SendGrid or similar service
        if (emailConfig.sendGridKey) {
            return await sendWithSendGrid(email, 'Verify your Uhambo email', html);
        }
        // Development: log to console
        if (context) {
            errors_1.Logger.info(context, `📧 Email would be sent to ${email}`, { verificationUrl, html });
        }
        else {
            console.log(`📧 Email would be sent to ${email}: ${verificationUrl}`);
        }
        return true;
    }
    catch (error) {
        if (context) {
            errors_1.Logger.error(context, 'Failed to send verification email', error);
        }
        else {
            console.error('Failed to send verification email:', error);
        }
        return false;
    }
}
exports.sendVerificationEmail = sendVerificationEmail;
/**
 * Send password reset email
 */
async function sendPasswordResetEmail(email, userId, token, context) {
    try {
        if (!emailConfig) {
            initializeEmailService();
        }
        if (!emailConfig) {
            // Email service not configured, log a message
            if (context) {
                errors_1.Logger.warn(context, 'Email service not configured, skipping password reset email');
            }
            else {
                console.warn('Email service not configured, skipping password reset email');
            }
            return true;
        }
        const resetUrl = `${process.env.FRONTEND_URL || 'https://uhambo.io'}/reset-password?token=${token}&userId=${userId}`;
        const html = `
      <h2>Reset Your Password</h2>
      <p>Click the link below to reset your password. This link expires in 1 hour.</p>
      <p><a href="${resetUrl}" style="background-color: #0066cc; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
        Reset Password
      </a></p>
      <p>Or copy this link: ${resetUrl}</p>
      <p>If you didn't request this, you can safely ignore this email.</p>
    `;
        // For production, integrate with SendGrid or similar service
        if (emailConfig.sendGridKey) {
            return await sendWithSendGrid(email, 'Reset your Uhambo password', html);
        }
        // Development: log to console
        if (context) {
            errors_1.Logger.info(context, `📧 Password reset email would be sent to ${email}`, { resetUrl });
        }
        else {
            console.log(`📧 Password reset email would be sent to ${email}: ${resetUrl}`);
        }
        return true;
    }
    catch (error) {
        if (context) {
            errors_1.Logger.error(context, 'Failed to send password reset email', error);
        }
        else {
            console.error('Failed to send password reset email:', error);
        }
        return false;
    }
}
exports.sendPasswordResetEmail = sendPasswordResetEmail;
/**
 * Send email via SendGrid
 */
async function sendWithSendGrid(toEmail, subject, html) {
    try {
        const client = getSendGridClient();
        if (!client) {
            console.warn('SendGrid not configured, skipping email send');
            return false;
        }
        if (!emailConfig) {
            return false;
        }
        const msg = {
            to: toEmail,
            from: {
                email: emailConfig.fromEmail,
                name: emailConfig.fromName
            },
            subject,
            html,
            trackingSettings: {
                clickTracking: { enabled: true },
                openTracking: { enabled: true }
            }
        };
        await client.send(msg);
        console.log(`✅ Email sent to ${toEmail}`);
        return true;
    }
    catch (error) {
        console.error('SendGrid error:', error);
        return false;
    }
}
/**
 * Generate secure token for email verification or password reset
 */
function generateSecureToken(length = 32) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let token = '';
    for (let i = 0; i < length; i++) {
        token += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return token;
}
exports.generateSecureToken = generateSecureToken;
//# sourceMappingURL=email.js.map