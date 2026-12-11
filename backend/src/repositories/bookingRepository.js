function createBookingRepository(db) {
  return {
    // Atomic: conditional decrement + booking insert in one synchronous transaction.
    // If the insert fails, the decrement rolls back. Seats can never go negative.
    bookAtomically({ userId, eventId, tickets, nowIso }) {
      const tx = db.transaction(() => {
        const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
        if (!event) return { error: 'not_found' };
        const info = db.prepare(
          'UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ? AND start_time > ?'
        ).run(tickets, eventId, tickets, nowIso);
        if (info.changes === 0) {
          if (event.start_time <= nowIso) return { error: 'started' };
          return { error: 'insufficient', seats: event.seats_available };
        }
        const total = event.ticket_price * tickets;
        const ins = db.prepare(
          "INSERT INTO bookings (user_id,event_id,tickets,total_price,status) VALUES (?,?,?,?,'confirmed')"
        ).run(userId, eventId, tickets, total);
        return { booking: db.prepare('SELECT * FROM bookings WHERE id = ?').get(ins.lastInsertRowid) };
      });
      return tx();
    },
    listForUser: (userId) => db.prepare(
      `SELECT b.*, e.name AS event_name, e.venue, e.start_time
       FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.user_id = ? ORDER BY b.id DESC`).all(userId),
    findById: (id) => db.prepare('SELECT * FROM bookings WHERE id = ?').get(id),
    // Atomic state transition: seats return only if exactly one confirmed->cancelled change happens.
    cancelAtomically({ bookingId, userId, nowIso }) {
      const tx = db.transaction(() => {
        const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
        if (!booking) return { error: 'not_found' };
        if (booking.user_id !== userId) return { error: 'forbidden' };
        const info = db.prepare(
          `UPDATE bookings SET status = 'cancelled'
           WHERE id = ? AND user_id = ? AND status = 'confirmed'
             AND (SELECT start_time FROM events WHERE events.id = bookings.event_id) > ?`
        ).run(bookingId, userId, nowIso);
        if (info.changes === 0) return { error: 'conflict' };
        db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?')
          .run(booking.tickets, booking.event_id);
        return { booking: db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) };
      });
      return tx();
    },
  };
}
module.exports = { createBookingRepository };
