import jwt from 'jsonwebtoken';

const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET || 'fallback_refresh_secret';
const REFRESH_TOKEN_EXPIRATION = process.env.REFRESH_TOKEN_EXPIRES || '7d';
const CURRENT_KEY_ID = '2026-v1';

export class RefreshTokenService {
  static generate(userId, jti, familyId = null) {
    const payload = {
      sub: userId,
      userId,
      jti,
      ...(familyId && { familyId }),
    };
    return jwt.sign(payload, REFRESH_TOKEN_SECRET, {
      expiresIn: REFRESH_TOKEN_EXPIRATION,
      keyid: CURRENT_KEY_ID,
    });
  }

  static verify(token) {
    try {
      return jwt.verify(token, REFRESH_TOKEN_SECRET, { clockTolerance: 30 });
    } catch (error) {
      return null;
    }
  }
}
