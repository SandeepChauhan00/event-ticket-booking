const express = require('express');
function createAuthRoutes(authController) {
  const router = express.Router();
  const rateLimit = require('express-rate-limit');
  const authLimiter = rateLimit({ windowMs: 15*60*1000, max: 100, standardHeaders: true, legacyHeaders: false });
  router.post('/register', authLimiter, authController.register);
  router.post('/login', authLimiter, authController.login);
  return router;
}
module.exports = { createAuthRoutes };
