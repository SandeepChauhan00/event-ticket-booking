const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
function createEventRoutes(eventController) {
  const router = express.Router();
  router.get('/search', requireAuth, eventController.search);
  router.get('/', requireAuth, eventController.list);
  router.post('/', requireAuth, requireAdmin, eventController.create);
  router.put('/:id', requireAuth, requireAdmin, eventController.update);
  router.delete('/:id', requireAuth, requireAdmin, eventController.remove);
  router.post('/:id/add-seats', requireAuth, requireAdmin, eventController.addSeats);
  return router;
}
module.exports = { createEventRoutes };
