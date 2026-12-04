require('dotenv').config();

const bcrypt = require('bcrypt');
const { pool } = require('../config/database');

async function seedUsers() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The development seed script cannot run in production.');
  }

  const password = process.env.SEED_DEFAULT_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error('Set SEED_DEFAULT_PASSWORD (at least 8 characters) in .env before seeding.');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await pool.query(
    `INSERT IGNORE INTO users (full_name, email, password_hash, role)
     VALUES (?, ?, ?, 'ADMIN'), (?, ?, ?, 'STAFF')`,
    [
      'Admin User',
      'admin@queueless.local',
      passwordHash,
      'Staff User',
      'staff@queueless.local',
      passwordHash
    ]
  );

  const [[staff]] = await pool.query(
    "SELECT id FROM users WHERE email = 'staff@queueless.local' AND role = 'STAFF' LIMIT 1"
  );
  const [[service]] = await pool.query(
    'SELECT id FROM services WHERE is_active = 1 ORDER BY id ASC LIMIT 1'
  );

  if (staff && service) {
    let [[counter]] = await pool.query(
      'SELECT id FROM counters WHERE service_id = ? AND is_open = 1 ORDER BY id ASC LIMIT 1',
      [service.id]
    );

    if (!counter) {
      const [result] = await pool.query(
        'INSERT INTO counters (service_id, name) VALUES (?, ?)',
        [service.id, 'Counter 01']
      );
      counter = { id: result.insertId };
    }

    await pool.query(
      'INSERT IGNORE INTO staff_assignments (staff_id, counter_id) VALUES (?, ?)',
      [staff.id, counter.id]
    );
  }

  console.log('Development admin/staff users are ready.');
}

seedUsers()
  .catch(error => {
    console.error('Unable to seed development users:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
