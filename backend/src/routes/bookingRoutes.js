const express = require('express');
const { requireAuth } = require('../middleware/auth');
function createBookingRoutes(bookingController) {
  const router = express.Router();
  router.get('/bookings/me', requireAuth, bookingController.listMine);
  router.post('/bookings/:id/cancel', requireAuth, bookingController.cancel);
  router.post('/events/:id/book', requireAuth, bookingController.book);
  return router;
}
module.exports = { createBookingRoutes };
