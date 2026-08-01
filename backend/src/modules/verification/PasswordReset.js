import crypto from 'crypto';
import { PasswordHasher } from '../security/PasswordHasher.js';

export class PasswordReset {
  static generateToken() {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = PasswordHasher.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins
    return { rawToken, tokenHash, expiresAt };
  }
}
