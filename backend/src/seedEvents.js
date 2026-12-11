// Usage: npm run seed:events  (adds demo events if their codes do not exist yet)
const { createDb } = require('./db');
function seedEvents(db) {
  const day = 24*3600*1000;
  const events = [
    ['JAZZ-DEL-001','Jazz Night','Delhi Arena','concert',5,49900,100],
    ['COM-MUM-001','Comedy Night','Mumbai Hall','theatre',7,29900,80],
    ['TECH-BLR-001','Java Backend Conference','Bengaluru Convention Centre','conference',10,99900,200],
    ['CRICKET-001','City Cricket Final','Meerut Stadium','sports',14,19900,500],
  ];
  const insert = db.prepare(`INSERT OR IGNORE INTO events (code,name,venue,category,start_time,ticket_price,seats_available) VALUES (?,?,?,?,?,?,?)`);
  for (const [code,name,venue,category,days,price,seats] of events)
    insert.run(code,name,venue,category,new Date(Date.now()+days*day).toISOString(),price,seats);
  console.log('Demo events seeded.');
}
if (require.main === module) { const db = createDb(); seedEvents(db); db.close(); }
module.exports = { seedEvents };
