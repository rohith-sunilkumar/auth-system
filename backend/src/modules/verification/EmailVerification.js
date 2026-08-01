import crypto from 'crypto';
import { PasswordHasher } from '../security/PasswordHasher.js';

export class EmailVerification {
  static generateToken() {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = PasswordHasher.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    return { rawToken, tokenHash, expiresAt };
  }
}
