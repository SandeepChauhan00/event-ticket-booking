const bcrypt = require('bcryptjs');
const { httpError } = require('../middleware/errorHandler');

function validateRegister({ name, email, password }) {
  if (!name || !String(name).trim()) throw httpError(400, 'VALIDATION_ERROR', 'Name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) throw httpError(400, 'VALIDATION_ERROR', 'A valid email is required.');
  if (!password || password.length < 6) throw httpError(400, 'VALIDATION_ERROR', 'Password must be at least 6 characters.');
}

function createAuthService(userRepository) {
  return {
    async register(input) {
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
  };
}
module.exports = { createAuthService };
