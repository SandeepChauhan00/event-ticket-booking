const { httpError } = require('../middleware/errorHandler');
function validateEvent(e) {
  for (const f of ['code','name','venue','category','start_time']) if (!e[f] || !String(e[f]).trim()) throw httpError(400,'VALIDATION_ERROR',`${f} is required.`);
  if (Number.isNaN(Date.parse(e.start_time))) throw httpError(400,'VALIDATION_ERROR','start_time must be a valid date-time.');
  if (!Number.isInteger(e.ticket_price) || e.ticket_price < 0) throw httpError(400,'VALIDATION_ERROR','ticket_price must be a non-negative integer (paise).');
  if (!Number.isInteger(e.seats_available) || e.seats_available < 0) throw httpError(400,'VALIDATION_ERROR','seats_available must be a non-negative whole number.');
}
function createEventService(eventRepository) {
  return {
    create(input) {
      validateEvent(input);
      const event = { ...input, code: input.code.trim(), start_time: new Date(input.start_time).toISOString() };
      try { return eventRepository.create(event); }
      catch (e) {
        if (String(e.code).includes('SQLITE_CONSTRAINT')) throw httpError(409,'EVENT_CODE_EXISTS','An event with this code already exists.');
        throw e;
      }
    },
  };
}
module.exports = { createEventService, validateEvent };
