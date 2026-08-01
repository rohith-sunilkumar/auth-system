import RefreshToken from '../models/RefreshToken.js';
import { Op } from 'sequelize';

class RefreshTokenRepository {
  static async create(tokenData, options = {}) {
    return RefreshToken.create(tokenData, options);
  }

  static async findByJti(jti, options = {}) {
    return RefreshToken.findOne({ where: { jti }, ...options });
  }

  /**
   * Pessimistic row-level lock (SELECT ... FOR UPDATE) to prevent concurrency race conditions
   */
  static async findByJtiWithLock(jti, transaction) {
    if (!transaction) {
      return this.findByJti(jti);
    }
    return RefreshToken.findOne({
      where: { jti },
      transaction,
      lock: transaction.LOCK.UPDATE, // Enforces SELECT ... FOR UPDATE in MySQL
    });
  }

  static async findAllActiveByUserId(userId) {
    return RefreshToken.findAll({
      where: { user_id: userId, revoked: false },
      attributes: ['id', 'jti', 'family_id', 'user_agent', 'device_name', 'ip_address', 'last_used_at', 'created_at'],
      order: [['last_used_at', 'DESC']],
    });
  }

  static async revokeByIdAndUserId(id, userId) {
    return RefreshToken.update({ revoked: true }, { where: { id, user_id: userId } });
  }

  static async revokeAllByFamilyId(familyId, options = {}) {
    return RefreshToken.update({ revoked: true }, { where: { family_id: familyId }, ...options });
  }

  static async deleteByJti(jti) {
    return RefreshToken.destroy({ where: { jti } });
  }

  static async revokeAllByUserId(userId, options = {}) {
    return RefreshToken.update({ revoked: true }, { where: { user_id: userId }, ...options });
  }

  static async deleteAllByUserId(userId) {
    return RefreshToken.destroy({ where: { user_id: userId } });
  }

  static async deleteExpiredOrRevoked() {
    return RefreshToken.destroy({
      where: {
        [Op.or]: [
          { expires_at: { [Op.lt]: new Date() } },
          { absolute_expires_at: { [Op.lt]: new Date() } },
        ],
      },
    });
  }
}

export default RefreshTokenRepository;
