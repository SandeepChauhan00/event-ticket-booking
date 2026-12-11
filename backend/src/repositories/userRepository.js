function createUserRepository(db) {
  return {
    findByEmail: (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(email),
    create: ({ name, email, passwordHash, role = 'user' }) => {
      const info = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)').run(name, email, passwordHash, role);
      return db.prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?').get(info.lastInsertRowid);
    },
  };
}
module.exports = { createUserRepository };
