function createEventRepository(db) {
  return {
    create: (e) => {
      const info = db.prepare(`INSERT INTO events (code,name,venue,category,start_time,ticket_price,seats_available) VALUES (?,?,?,?,?,?,?)`)
        .run(e.code, e.name, e.venue, e.category, e.start_time, e.ticket_price, e.seats_available);
      return db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid);
    },
    findById: (id) => db.prepare('SELECT * FROM events WHERE id = ?').get(id),
    listUpcoming: (nowIso) => db.prepare('SELECT * FROM events WHERE start_time > ? ORDER BY start_time ASC, id ASC').all(nowIso),
    search: (filters, nowIso) => {
      const where = ['start_time > ?']; const params = [nowIso];
      if (filters.name) { where.push('LOWER(name) LIKE ?'); params.push(`%${filters.name.toLowerCase()}%`); }
      if (filters.venue) { where.push('LOWER(venue) LIKE ?'); params.push(`%${filters.venue.toLowerCase()}%`); }
      if (filters.category) { where.push('category = ?'); params.push(filters.category); }
      if (filters.from) { where.push('start_time >= ?'); params.push(filters.from); }
      if (filters.to) { where.push('start_time <= ?'); params.push(filters.to); }
      if (filters.min_price !== undefined) { where.push('ticket_price >= ?'); params.push(filters.min_price); }
      if (filters.max_price !== undefined) { where.push('ticket_price <= ?'); params.push(filters.max_price); }
      return db.prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY start_time ASC, id ASC`).all(...params);
    },
    // Detail edits deliberately exclude seats_available: only booking/cancel/add-seats change the balance.
    updateDetails: (id, e) => {
      db.prepare(`UPDATE events SET code=?,name=?,venue=?,category=?,start_time=?,ticket_price=? WHERE id=?`)
        .run(e.code, e.name, e.venue, e.category, e.start_time, e.ticket_price, id);
      return db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    },
    deleteById: (id) => db.prepare('DELETE FROM events WHERE id = ?').run(id).changes,
    countBookings: (id) => db.prepare('SELECT COUNT(*) AS c FROM bookings WHERE event_id = ?').get(id).c,
    addSeats: (id, seats) => {
      const info = db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(seats, id);
      return info.changes ? db.prepare('SELECT * FROM events WHERE id = ?').get(id) : null;
    },
  };
}
module.exports = { createEventRepository };
