const { httpError } = require('../middleware/errorHandler');
function validateEvent(e) {
  for (const f of ['code','name','venue','category','start_time']) if (typeof e[f] !== 'string' || !e[f].trim()) throw httpError(400,'VALIDATION_ERROR',`${f} is required.`);
  if (Number.isNaN(Date.parse(e.start_time))) throw httpError(400,'VALIDATION_ERROR','start_time must be a valid date-time.');
  if (!Number.isInteger(e.ticket_price) || e.ticket_price < 0) throw httpError(400,'VALIDATION_ERROR','ticket_price must be a non-negative integer (paise).');
  if (e.seats_available !== undefined && (!Number.isInteger(e.seats_available) || e.seats_available < 0)) throw httpError(400,'VALIDATION_ERROR','seats_available must be a non-negative whole number.');
}
const nowIso = () => new Date().toISOString();
function parseSearch(q) {
  const filters = {};
  for (const [k,v] of Object.entries(q)) if (typeof v !== 'string') throw httpError(400,'VALIDATION_ERROR',`${k} must be a single value.`);
  for (const f of ['name','venue','category']) if (q[f]) filters[f] = q[f];
  for (const f of ['from','to']) if (q[f]) {
    if (Number.isNaN(Date.parse(q[f]))) throw httpError(400,'VALIDATION_ERROR',`${f} must be a valid date-time.`);
    filters[f] = new Date(q[f]).toISOString();
  }
  if (filters.from && filters.to && filters.from > filters.to) throw httpError(400,'VALIDATION_ERROR','from must be before to.');
  for (const f of ['min_price','max_price']) if (q[f] !== undefined && q[f] !== '') {
    const v = Number(q[f]);
    if (!Number.isInteger(v) || v < 0) throw httpError(400,'VALIDATION_ERROR',`${f} must be a non-negative integer (paise).`);
    filters[f] = v;
  }
  if (filters.min_price !== undefined && filters.max_price !== undefined && filters.min_price > filters.max_price)
    throw httpError(400,'VALIDATION_ERROR','min_price must not exceed max_price.');
  return filters;
}
function createEventService(eventRepository) {
  const normalize = (input) => ({ ...input, code: input.code.trim(), start_time: new Date(input.start_time).toISOString() });
  return {
    create(input) {
      validateEvent(input);
      if (input.seats_available === undefined) throw httpError(400,'VALIDATION_ERROR','seats_available is required.');
      try { return eventRepository.create(normalize(input)); }
      catch (e) { if (String(e.code).includes('SQLITE_CONSTRAINT')) throw httpError(409,'EVENT_CODE_EXISTS','An event with this code already exists.'); throw e; }
    },
    list: () => eventRepository.listUpcoming(nowIso()),
    search: (query) => eventRepository.search(parseSearch(query), nowIso()),
    update(id, input) {
      if (!eventRepository.findById(id)) throw httpError(404,'EVENT_NOT_FOUND','Event not found.');
      validateEvent(input);
      try { return eventRepository.updateDetails(id, normalize(input)); }
      catch (e) { if (String(e.code).includes('SQLITE_CONSTRAINT')) throw httpError(409,'EVENT_CODE_EXISTS','An event with this code already exists.'); throw e; }
    },
    remove(id) {
      if (!eventRepository.findById(id)) throw httpError(404,'EVENT_NOT_FOUND','Event not found.');
      if (eventRepository.countBookings(id) > 0) throw httpError(409,'EVENT_HAS_BOOKINGS','Cannot delete an event with booking history.');
      eventRepository.deleteById(id);
    },
    addSeats(id, seats) {
      if (!Number.isInteger(seats) || seats < 1) throw httpError(400,'VALIDATION_ERROR','seats must be a positive whole number.');
      const event = eventRepository.addSeats(id, seats);
      if (!event) throw httpError(404,'EVENT_NOT_FOUND','Event not found.');
      return event;
    },
  };
}
module.exports = { createEventService, validateEvent };
