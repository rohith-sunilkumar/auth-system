import User from '../models/User.js';

class UserRepository {
  static async findByEmail(email) {
    return User.findOne({ where: { email } });
  }

  static async findById(id) {
    return User.findByPk(id, {
      attributes: ['id', 'name', 'email', 'role', 'created_at', 'updated_at'],
    });
  }

  static async create(userData) {
    return User.create(userData);
  }
}

export default UserRepository;
