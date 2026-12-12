const bcrypt = require('bcryptjs');
const { httpError } = require('../middleware/errorHandler');
const jwt = require('jsonwebtoken');
const { SECRET } = require('../middleware/auth');

function validateRegister({ name, email, password }) {
  if (typeof name !== 'string' || !name.trim()) throw httpError(400, 'VALIDATION_ERROR', 'Name is required.');
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, 'VALIDATION_ERROR', 'A valid email is required.');
  if (typeof password !== 'string' || password.length < 6) throw httpError(400, 'VALIDATION_ERROR', 'Password must be at least 6 characters.');
}

function createAuthService(userRepository) {
  return {
    async register(input) {
      if ('role' in input) throw httpError(400, 'VALIDATION_ERROR', 'Role cannot be set during registration.');
      validateRegister(input);
      const email = input.email.trim().toLowerCase();
      if (userRepository.findByEmail(email)) throw httpError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
      const passwordHash = await bcrypt.hash(input.password, 10);
      try {
        return userRepository.create({ name: input.name.trim(), email, passwordHash });
      } catch (e) {
        if (String(e.code).includes('SQLITE_CONSTRAINT')) throw httpError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
        throw e;
      }
    },
    async login(input) {
      const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
      const user = userRepository.findByEmail(email);
      if (!user || !(await bcrypt.compare(typeof input.password === 'string' ? input.password : '', user.password_hash)))
        throw httpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, SECRET(), { expiresIn: '1d' });
      return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
    },
  };
}
module.exports = { createAuthService };
