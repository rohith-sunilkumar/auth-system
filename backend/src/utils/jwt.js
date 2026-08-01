import jwt from 'jsonwebtoken';

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || 'fallback_access_secret';
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET || 'fallback_refresh_secret';
const ACCESS_TOKEN_EXPIRATION = process.env.ACCESS_TOKEN_EXPIRES || '15m';
const REFRESH_TOKEN_EXPIRATION = process.env.REFRESH_TOKEN_EXPIRES || '7d';
const CURRENT_KEY_ID = '2026-v1'; // Key ID for clean secret rotation

/**
 * Generate Access Token conforming to RFC 7519 JWT standard claims
 * Payload: { sub (userId), userId, email, role, iat, exp }
 */
export const generateAccessToken = (user) => {
  const payload = {
    sub: user.id, // RFC 7519 Subject claim for user identifier
    userId: user.id,
    email: user.email,
    role: user.role,
  };
  return jwt.sign(payload, ACCESS_TOKEN_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRATION,
    keyid: CURRENT_KEY_ID,
  });
};

/**
 * Generate Refresh Token conforming to RFC 7519 JWT standard claims
 * Payload: { sub (userId), userId, jti, familyId, iat, exp }
 */
export const generateRefreshToken = (userId, jti, familyId = null) => {
  const payload = {
    sub: userId, // RFC 7519 Subject claim
    userId,
    jti,
    ...(familyId && { familyId }),
  };
  return jwt.sign(payload, REFRESH_TOKEN_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRATION,
    keyid: CURRENT_KEY_ID,
  });
};

/**
 * Verify Access Token (with 30 seconds clock skew tolerance)
 */
export const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, ACCESS_TOKEN_SECRET, { clockTolerance: 30 });
  } catch (error) {
    return null;
  }
};

/**
 * Verify Refresh Token (with 30 seconds clock skew tolerance)
 */
export const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, REFRESH_TOKEN_SECRET, { clockTolerance: 30 });
  } catch (error) {
    return null;
  }
};
