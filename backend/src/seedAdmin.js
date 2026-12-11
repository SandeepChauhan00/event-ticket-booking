// Usage: ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=yourpassword npm run seed:admin
const bcrypt = require('bcryptjs');
const { createDb } = require('./db');
async function seedAdmin(db, email, password) {
  if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in your local .env / environment.');
  const normalized = email.trim().toLowerCase();
  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(normalized);
  if (existing && existing.role === 'admin') { console.log('Admin already exists. Password left unchanged.'); return existing; }
  if (existing) throw new Error('That email belongs to a regular user. Refusing to promote an existing account.');
  const hash = await bcrypt.hash(password, 10);
  const info = db.prepare("INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'admin')").run('Admin', normalized, hash);
  console.log(`Admin created: ${normalized}`);
  return db.prepare('SELECT id,name,email,role FROM users WHERE id = ?').get(info.lastInsertRowid);
}
if (require.main === module) {
  const db = createDb();
  seedAdmin(db, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD)
    .then(() => db.close()).catch((e) => { console.error(e.message); db.close(); process.exit(1); });
}
module.exports = { seedAdmin };
