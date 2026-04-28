/**
 * Email service for sending verification and password reset emails
 * Uses SendGrid or similar service for production
 */

import { Logger } from './errors';
import { InvocationContext } from '@azure/functions';
import { envConfig } from './env';

export interface EmailConfig {
  fromEmail: string;
  fromName: string;
  sendGridKey?: string;
}

let emailConfig: EmailConfig | null = null;

/**
 * Initialize email service
 */
export function initializeEmailService(config?: Partial<EmailConfig>): void {
  emailConfig = {
    fromEmail: config?.fromEmail || process.env.EMAIL_FROM || 'noreply@uhambo.io',
    fromName: config?.fromName || 'Uhambo',
    sendGridKey: config?.sendGridKey || process.env.SENDGRID_API_KEY
  };
}

/**
 * Send email verification link
 */
export async function sendVerificationEmail(
  email: string,
  userId: string,
  token: string,
  context?: InvocationContext
): Promise<boolean> {
  try {
    if (!emailConfig) {
      initializeEmailService();
    }

    if (!emailConfig) {
      // Email service not configured, log a message
      if (context) {
        Logger.warning(context, 'Email service not configured, skipping verification email');
      } else {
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
      Logger.info(context, `📧 Email would be sent to ${email}`, { verificationUrl, html });
    } else {
      console.log(`📧 Email would be sent to ${email}: ${verificationUrl}`);
    }

    return true;
  } catch (error) {
    if (context) {
      Logger.error(context, 'Failed to send verification email', error);
    } else {
      console.error('Failed to send verification email:', error);
    }
    return false;
  }
}

/**
 * Send password reset email
 */
export async function sendPasswordResetEmail(
  email: string,
  userId: string,
  token: string,
  context?: InvocationContext
): Promise<boolean> {
  try {
    if (!emailConfig) {
      initializeEmailService();
    }

    if (!emailConfig) {
      // Email service not configured, log a message
      if (context) {
        Logger.warning(context, 'Email service not configured, skipping password reset email');
      } else {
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
      Logger.info(context, `📧 Password reset email would be sent to ${email}`, { resetUrl });
    } else {
      console.log(`📧 Password reset email would be sent to ${email}: ${resetUrl}`);
    }

    return true;
  } catch (error) {
    if (context) {
      Logger.error(context, 'Failed to send password reset email', error);
    } else {
      console.error('Failed to send password reset email:', error);
    }
    return false;
  }
}

/**
 * Send email via SendGrid
 */
async function sendWithSendGrid(
  toEmail: string,
  subject: string,
  html: string
): Promise<boolean> {
  try {
    if (!emailConfig?.sendGridKey) {
      return false;
    }

    const sgMail = require('@sendgrid/mail');
    sgMail.setApiKey(emailConfig.sendGridKey);

    const msg = {
      to: toEmail,
      from: {
        email: emailConfig.fromEmail,
        name: emailConfig.fromName
      },
      subject,
      html
    };

    await sgMail.send(msg);
    return true;
  } catch (error) {
    console.error('SendGrid error:', error);
    return false;
  }
}

/**
 * Generate secure token for email verification or password reset
 */
export function generateSecureToken(length: number = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < length; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}
