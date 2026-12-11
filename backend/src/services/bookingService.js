const { httpError } = require('../middleware/errorHandler');
const nowIso = () => new Date().toISOString();
function createBookingService(bookingRepository) {
  return {
    book(userId, eventId, tickets) {
      if (!Number.isInteger(tickets) || tickets < 1)
        throw httpError(400, 'VALIDATION_ERROR', 'tickets must be a positive whole number.');
      const result = bookingRepository.bookAtomically({ userId, eventId: Number(eventId), tickets, nowIso: nowIso() });
      if (result.error === 'not_found') throw httpError(404, 'EVENT_NOT_FOUND', 'Event not found.');
      if (result.error === 'started') throw httpError(409, 'EVENT_STARTED', 'Event has already started.');
      if (result.error === 'insufficient')
        throw httpError(409, 'INSUFFICIENT_SEATS', result.seats === 0 ? 'Sold out.' : `Only ${result.seats} seats available.`);
      return result.booking;
    },
    listMine: (userId) => bookingRepository.listForUser(userId),
    cancel(userId, bookingId) {
      const result = bookingRepository.cancelAtomically({ bookingId: Number(bookingId), userId, nowIso: nowIso() });
      if (result.error === 'not_found') throw httpError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
      if (result.error === 'forbidden') throw httpError(403, 'FORBIDDEN', 'You can only cancel your own booking.');
      if (result.error === 'conflict') throw httpError(409, 'CANNOT_CANCEL', 'Booking cannot be cancelled (already cancelled or event has started).');
      return result.booking;
    },
  };
}
module.exports = { createBookingService };
