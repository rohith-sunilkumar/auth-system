import bcrypt from 'bcrypt';
import crypto from 'crypto';

const SALT_ROUNDS = 12;

/**
 * Hashes passwords using bcrypt (Abstracted interface for future Argon2id migration)
 * @param {string} data Plain text password
 * @returns {Promise<string>} Hashed password
 */
export const hashData = async (data) => {
  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  return bcrypt.hash(data, salt);
};

/**
 * Compares plain text password against bcrypt hash
 * @param {string} data Plain text password
 * @param {string} hash Hashed string
 * @returns {Promise<boolean>} Match result
 */
export const compareHash = async (data, hash) => {
  return bcrypt.compare(data, hash);
};

/**
 * Fast SHA-256 hashing for high-entropy Refresh Tokens
 * Fast lookup without high CPU overhead under heavy load
 * @param {string} token Refresh token string
 * @returns {string} SHA-256 hex string
 */
export const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Compare plain token against SHA-256 hash using constant-time comparison
 * Ensures equal buffer lengths to prevent runtime errors and timing attacks
 * @param {string} token Plain token
 * @param {string} hash SHA-256 hash
 * @returns {boolean} Match result
 */
export const compareTokenHash = (token, hash) => {
  const hashedInput = hashToken(token);
  const bufA = Buffer.from(hashedInput, 'hex');
  const bufB = Buffer.from(hash, 'hex');
  
  if (bufA.length !== bufB.length) {
    return false;
  }
  
  return crypto.timingSafeEqual(bufA, bufB);
};
