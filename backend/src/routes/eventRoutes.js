const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
function createEventRoutes(eventController) {
  const router = express.Router();
  router.post('/', requireAuth, requireAdmin, eventController.create);
  return router;
}
module.exports = { createEventRoutes };
