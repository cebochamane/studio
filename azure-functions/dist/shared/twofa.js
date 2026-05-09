"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPreAuthToken = exports.verifyTotpCode = exports.generateBackupCodes = exports.decryptTwoFAValue = exports.encryptTwoFAValue = void 0;
const crypto = __importStar(require("crypto"));
const speakeasy = __importStar(require("speakeasy"));
const env_1 = require("./env");
function getDerivedKey() {
    const secret = env_1.envConfig.get('jwtSecret');
    return crypto.createHash('sha256').update(secret).digest();
}
function encryptTwoFAValue(plainText) {
    const key = getDerivedKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(plainText, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const tag = cipher.getAuthTag().toString('hex');
    return `${iv.toString('hex')}:${tag}:${encrypted}`;
}
exports.encryptTwoFAValue = encryptTwoFAValue;
function decryptTwoFAValue(cipherText) {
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
exports.decryptTwoFAValue = decryptTwoFAValue;
function generateBackupCodes(count = 8) {
    return Array.from({ length: count }, () => crypto.randomBytes(4).toString('hex').toUpperCase());
}
exports.generateBackupCodes = generateBackupCodes;
function verifyTotpCode(secretBase32, code) {
    return speakeasy.totp.verify({
        secret: secretBase32,
        encoding: 'base32',
        token: code,
        window: 2
    });
}
exports.verifyTotpCode = verifyTotpCode;
function createPreAuthToken(userId, email) {
    return crypto
        .createHmac('sha256', env_1.envConfig.get('jwtSecret'))
        .update(`${userId}:${email}:${Date.now()}:${crypto.randomBytes(8).toString('hex')}`)
        .digest('hex');
}
exports.createPreAuthToken = createPreAuthToken;
//# sourceMappingURL=twofa.js.map