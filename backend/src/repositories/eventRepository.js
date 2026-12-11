function createEventRepository(db) {
  return {
    create: (e) => {
      const info = db.prepare(`INSERT INTO events (code,name,venue,category,start_time,ticket_price,seats_available) VALUES (?,?,?,?,?,?,?)`)
        .run(e.code, e.name, e.venue, e.category, e.start_time, e.ticket_price, e.seats_available);
      return db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid);
    },
    findById: (id) => db.prepare('SELECT * FROM events WHERE id = ?').get(id),
  };
}
module.exports = { createEventRepository };
