import RefreshTokenRepository from '../../repositories/refreshToken.repository.js';
import { AuditLogger } from '../security/AuditLogger.js';

export class SessionService {
  static async getActiveSessions(userId) {
    return RefreshTokenRepository.findAllActiveByUserId(userId);
  }

  static async revokeSession(userId, sessionId) {
    await RefreshTokenRepository.revokeByIdAndUserId(sessionId, userId);
    AuditLogger.log('SESSION_REVOKED', { userId, details: `Revoked session ${sessionId}` });
  }

  static async revokeAllSessions(userId) {
    await RefreshTokenRepository.revokeAllByUserId(userId);
    AuditLogger.log('ALL_SESSIONS_REVOKED', { userId });
  }

  static async revokeFamilySessions(familyId) {
    await RefreshTokenRepository.revokeAllByFamilyId(familyId);
    AuditLogger.log('FAMILY_SESSIONS_REVOKED', { details: `Revoked family ${familyId}` });
  }
}
