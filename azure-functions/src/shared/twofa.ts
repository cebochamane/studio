import * as crypto from 'crypto';
import * as speakeasy from 'speakeasy';
import { envConfig } from './env';

function getDerivedKey(): Buffer {
  const secret = envConfig.get('jwtSecret');
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptTwoFAValue(plainText: string): string {
  const key = getDerivedKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');

  return `${iv.toString('hex')}:${tag}:${encrypted}`;
}

export function decryptTwoFAValue(cipherText: string): string {
  const [ivHex, tagHex, dataHex] = cipherText.split(':');
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error('Invalid encrypted payload format');
  }

  const key = getDerivedKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

  let decrypted = decipher.update(dataHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

export function generateBackupCodes(count = 8): string[] {
  return Array.from({ length: count }, () => crypto.randomBytes(4).toString('hex').toUpperCase());
}

export function verifyTotpCode(secretBase32: string, code: string): boolean {
  return speakeasy.totp.verify({
    secret: secretBase32,
    encoding: 'base32',
    token: code,
    window: 2
  });
}

export function createPreAuthToken(userId: string, email: string): string {
  return crypto
    .createHmac('sha256', envConfig.get('jwtSecret'))
    .update(`${userId}:${email}:${Date.now()}:${crypto.randomBytes(8).toString('hex')}`)
    .digest('hex');
}
