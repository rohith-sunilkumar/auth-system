import crypto from 'crypto';
import UserRepository from '../repositories/user.repository.js';
import RefreshTokenRepository from '../repositories/refreshToken.repository.js';
import { hashData, compareHash, hashToken, compareTokenHash } from '../utils/hash.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import TOKEN_CONSTANTS from '../constants/token.constants.js';
import { auditLog } from '../helpers/audit.logger.js';
import { sequelize } from '../config/database.js';

const ABSOLUTE_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000; // 30 days absolute session cap

class AuthService {
  /**
   * Register a new user
   */
  static async registerUser({ name, email, password }) {
    const existingUser = await UserRepository.findByEmail(email);
    if (existingUser) {
      auditLog('REGISTER_FAILED', { email, details: 'Email already exists' });
      const error = new Error('Email is already registered.');
      error.statusCode = 409;
      throw error;
    }

    const hashedPassword = await hashData(password);

    const user = await UserRepository.create({
      name,
      email,
      password: hashedPassword,
      role: 'user',
    });

    auditLog('REGISTER_SUCCESS', { userId: user.id, email: user.email });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
    };
  }

  /**
   * Login user and issue Access + Refresh Token pair
   * Initializes a new Token Family ID (family_id) and Absolute Expiration timestamp (30 days)
   */
  static async loginUser({ email, password, userAgent, ipAddress }) {
    const user = await UserRepository.findByEmail(email);
    if (!user) {
      auditLog('LOGIN_FAILED', { email, ip: ipAddress, userAgent, details: 'Invalid email' });
      const error = new Error('Invalid email or password.');
      error.statusCode = 401;
      throw error;
    }

    const isPasswordValid = await compareHash(password, user.password);
    if (!isPasswordValid) {
      auditLog('LOGIN_FAILED', { userId: user.id, email, ip: ipAddress, userAgent, details: 'Invalid password' });
      const error = new Error('Invalid email or password.');
      error.statusCode = 401;
      throw error;
    }

    const transaction = await sequelize.transaction();

    try {
      if (userAgent) {
        const RefreshTokenModel = (await import('../models/RefreshToken.js')).default;
        await RefreshTokenModel.update(
          { revoked: true },
          { where: { user_id: user.id, user_agent: userAgent, revoked: false }, transaction }
        );
      }

      // Generate Cryptographic Identifiers
      const jti = crypto.randomUUID();
      const familyId = crypto.randomUUID(); // OAuth 2.0 Token Family ID
      const accessToken = generateAccessToken(user);
      const refreshToken = generateRefreshToken(user.id, jti, familyId);

      const tokenHash = hashToken(refreshToken);
      const expiresAt = new Date(Date.now() + TOKEN_CONSTANTS.REFRESH_TOKEN_TTL_MS); // 7-day idle timeout
      const absoluteExpiresAt = new Date(Date.now() + ABSOLUTE_LIFETIME_MS); // 30-day absolute session cap

      await RefreshTokenRepository.create({
        user_id: user.id,
        family_id: familyId,
        jti,
        token_hash: tokenHash,
        expires_at: expiresAt,
        absolute_expires_at: absoluteExpiresAt,
        revoked: false,
        replaced_by: null,
        user_agent: userAgent || null,
        device_name: userAgent ? userAgent.split(' ')[0] : 'Unknown Device',
        ip_address: ipAddress || null,
        last_used_at: new Date(),
        last_rotated_at: new Date(),
      }, { transaction });

      await transaction.commit();

      auditLog('LOGIN_SUCCESS', { userId: user.id, email: user.email, ip: ipAddress, userAgent });

      return {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      };
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  }

  /**
   * Refresh Token with Pessimistic Row Locking, Token Family Rotation & Grace Period Idempotency
   */
  static async refreshToken({ refreshTokenString, userAgent, ipAddress }) {
    if (!refreshTokenString) {
      const error = new Error('Refresh token cookie missing.');
      error.statusCode = 401;
      throw error;
    }

    const decoded = verifyRefreshToken(refreshTokenString);
    if (!decoded || !decoded.jti || !decoded.userId) {
      auditLog('REFRESH_FAILED', { ip: ipAddress, details: 'JWT signature invalid or expired' });
      const error = new Error('Invalid or expired refresh token.');
      error.statusCode = 401;
      throw error;
    }

    const { userId, jti } = decoded;

    // ATOMIC ACID TRANSACTION WITH PESSIMISTIC ROW LOCK (SELECT ... FOR UPDATE)
    const transaction = await sequelize.transaction();

    try {
      // 1. Fetch token record with pessimistic row lock to block concurrent requests
      const tokenRecord = await RefreshTokenRepository.findByJtiWithLock(jti, transaction);

      // 2. REUSE DETECTION & IDEMPOTENCY GRACE PERIOD CHECK
      if (!tokenRecord || tokenRecord.revoked) {
        // SAFE IDEMPOTENCY GRACE PERIOD (Network retries within 10 seconds):
        if (tokenRecord && tokenRecord.revoked && tokenRecord.replaced_by && tokenRecord.last_rotated_at) {
          const isHashValid = compareTokenHash(refreshTokenString, tokenRecord.token_hash);
          const timeSinceRotation = Date.now() - new Date(tokenRecord.last_rotated_at).getTime();

          if (isHashValid && timeSinceRotation <= 10000) {
            const replacementRecord = await RefreshTokenRepository.findByJti(tokenRecord.replaced_by, { transaction });
            if (replacementRecord && !replacementRecord.revoked) {
              const user = await UserRepository.findById(userId);
              const accessToken = generateAccessToken(user);
              await transaction.commit();
              auditLog('REFRESH_IDEMPOTENT_RETRY', { userId, jti, details: 'Grace period idempotency served safely' });
              return {
                newAccessToken: accessToken,
                newRefreshToken: null, // Keep existing active rotated cookie intact
                user: { id: user.id, name: user.name, email: user.email, role: user.role },
              };
            }
          }
        }

        auditLog('TOKEN_REUSE_DETECTED', {
          userId,
          ip: ipAddress,
          userAgent,
          details: `Reused JTI: ${jti}. Revoking Token Family ID: ${tokenRecord?.family_id || 'Unknown'}`,
        });

        // Revoke entire Token Family ID if present, or all user tokens
        if (tokenRecord?.family_id) {
          await RefreshTokenRepository.revokeAllByFamilyId(tokenRecord.family_id, { transaction });
        } else {
          await RefreshTokenRepository.revokeAllByUserId(userId, { transaction });
        }

        await transaction.commit();
        const error = new Error('Security alert: Refresh token reuse detected. Token family revoked. Please log in again.');
        error.statusCode = 403;
        throw error;
      }

      // 3. Verify token hash match using timing-safe comparison
      const isHashValid = compareTokenHash(refreshTokenString, tokenRecord.token_hash);
      if (!isHashValid) {
        await tokenRecord.update({ revoked: true }, { transaction });
        await transaction.commit();
        auditLog('REFRESH_HASH_MISMATCH', { userId, jti });
        const error = new Error('Invalid refresh token signature.');
        error.statusCode = 403;
        throw error;
      }

      const now = new Date();

      // 4. Check Idle Timeout (7 days)
      if (now > new Date(tokenRecord.expires_at)) {
        await tokenRecord.update({ revoked: true }, { transaction });
        await transaction.commit();
        const error = new Error('Refresh token expired (Idle timeout). Please log in again.');
        error.statusCode = 401;
        throw error;
      }

      // 5. Check Absolute Lifetime Cap (30 days)
      if (now > new Date(tokenRecord.absolute_expires_at)) {
        await tokenRecord.update({ revoked: true }, { transaction });
        await transaction.commit();
        auditLog('ABSOLUTE_LIFETIME_EXPIRED', { userId, jti, details: '30-day session cap reached' });
        const error = new Error('Session expired (Absolute 30-day limit reached). Please log in again.');
        error.statusCode = 401;
        throw error;
      }

      const user = await UserRepository.findById(userId);
      if (!user) {
        await transaction.rollback();
        const error = new Error('User not found.');
        error.statusCode = 404;
        throw error;
      }

      // 6. ATOMIC TOKEN ROTATION
      const newJti = crypto.randomUUID();

      // Mark old token as revoked with replaced_by audit reference
      await tokenRecord.update({
        revoked: true,
        replaced_by: newJti,
        last_used_at: now,
        last_rotated_at: now,
      }, { transaction });

      // Issue new token pair (inherits family_id and absolute_expires_at)
      const newAccessToken = generateAccessToken(user);
      const newRefreshToken = generateRefreshToken(user.id, newJti, tokenRecord.family_id);

      const newTokenHash = hashToken(newRefreshToken);
      const expiresAt = new Date(Date.now() + TOKEN_CONSTANTS.REFRESH_TOKEN_TTL_MS);

      await RefreshTokenRepository.create({
        user_id: user.id,
        family_id: tokenRecord.family_id,
        jti: newJti,
        token_hash: newTokenHash,
        expires_at: expiresAt,
        absolute_expires_at: tokenRecord.absolute_expires_at,
        revoked: false,
        replaced_by: null,
        user_agent: userAgent || null,
        device_name: userAgent ? userAgent.split(' ')[0] : 'Unknown Device',
        ip_address: ipAddress || null,
        last_used_at: now,
        last_rotated_at: now,
      }, { transaction });

      await transaction.commit();

      auditLog('REFRESH_SUCCESS', { userId: user.id, email: user.email, details: `Rotated ${jti} -> ${newJti} (Family: ${tokenRecord.family_id})` });

      return {
        newAccessToken,
        newRefreshToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      };
    } catch (err) {
      if (transaction && !transaction.finished) {
        await transaction.rollback();
      }
      throw err;
    }
  }

  /**
   * Logout single device by revoking the refresh token
   */
  static async logoutUser({ refreshTokenString }) {
    if (!refreshTokenString) return;

    const decoded = verifyRefreshToken(refreshTokenString);
    if (decoded && decoded.jti) {
      const tokenRecord = await RefreshTokenRepository.findByJti(decoded.jti);
      if (tokenRecord) {
        await tokenRecord.update({ revoked: true, last_used_at: new Date() });
        auditLog('LOGOUT_SUCCESS', { userId: decoded.userId, details: `Revoked JTI ${decoded.jti}` });
      }
    }
  }

  /**
   * Logout from all devices for a specific user
   */
  static async logoutAllDevices({ userId }) {
    await RefreshTokenRepository.revokeAllByUserId(userId);
    auditLog('LOGOUT_ALL_SUCCESS', { userId, details: 'Revoked all user tokens' });
  }

  /**
   * Get Current Authenticated User Details
   */
  static async getCurrentUser({ userId }) {
    const user = await UserRepository.findById(userId);

    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }

    return user;
  }

  /**
   * Change user password and invalidate all active sessions across all devices
   */
  static async changePassword({ userId, oldPassword, newPassword }) {
    const user = await UserRepository.findById(userId);
    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }

    const User = (await import('../models/User.js')).default;
    const fullUser = await User.findByPk(userId);

    const isOldPasswordValid = await compareHash(oldPassword, fullUser.password);
    if (!isOldPasswordValid) {
      auditLog('PASSWORD_CHANGE_FAILED', { userId, details: 'Invalid current password' });
      const error = new Error('Current password is incorrect.');
      error.statusCode = 401;
      throw error;
    }

    const newHashedPassword = await hashData(newPassword);
    await fullUser.update({ password: newHashedPassword });

    // SECURITY INVALIDATION: Revoke every active refresh token across all devices
    await RefreshTokenRepository.revokeAllByUserId(userId);

    auditLog('PASSWORD_CHANGED_SUCCESS', { userId, details: 'Password updated. Revoked all device sessions.' });

    return { success: true, message: 'Password updated successfully. Please log in again on all devices.' };
  }

  /**
   * Get active user sessions for session management dashboard
   */
  static async getUserSessions({ userId }) {
    const sessions = await RefreshTokenRepository.findAllActiveByUserId(userId);
    return sessions;
  }

  /**
   * Revoke specific user session by session ID
   */
  static async revokeUserSession({ userId, sessionId }) {
    await RefreshTokenRepository.revokeByIdAndUserId(sessionId, userId);
    auditLog('SESSION_REVOKED', { userId, details: `Revoked session ID ${sessionId}` });
  }

  /**
   * Scheduled cleanup job: Purges expired token records after expires_at or absolute_expires_at
   */
  static async revokeExpiredTokens() {
    const deletedCount = await RefreshTokenRepository.deleteExpiredOrRevoked();
    auditLog('CLEANUP_JOB_COMPLETED', { details: `Purged ${deletedCount} expired token records past expires_at / absolute_expires_at` });
    return deletedCount;
  }
}

export default AuthService;
