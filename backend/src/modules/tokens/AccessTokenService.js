import jwt from 'jsonwebtoken';

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || 'fallback_access_secret';
const ACCESS_TOKEN_EXPIRATION = process.env.ACCESS_TOKEN_EXPIRES || '15m';
const CURRENT_KEY_ID = '2026-v1';

export class AccessTokenService {
  static generate(user) {
    const payload = {
      sub: user.id,
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    return jwt.sign(payload, ACCESS_TOKEN_SECRET, {
      expiresIn: ACCESS_TOKEN_EXPIRATION,
      keyid: CURRENT_KEY_ID,
    });
  }

  static verify(token) {
    try {
      return jwt.verify(token, ACCESS_TOKEN_SECRET, { clockTolerance: 30 });
    } catch (error) {
      return null;
    }
  }
}
