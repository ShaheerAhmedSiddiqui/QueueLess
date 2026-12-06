const { pool } = require('../../config/database');

async function getAllCounters() {
  const [rows] = await pool.query(
    `
      SELECT
        c.id,
        c.name,
        c.service_id,
        c.is_open,
        s.name AS service_name,
        GROUP_CONCAT(DISTINCT staff.full_name ORDER BY staff.full_name SEPARATOR ', ') AS staff_names
      FROM counters c
      JOIN services s ON s.id = c.service_id
      LEFT JOIN staff_assignments sa
        ON sa.counter_id = c.id AND sa.is_active = 1
      LEFT JOIN users staff
        ON staff.id = sa.staff_id
        AND staff.role = 'STAFF'
        AND staff.is_active = 1
      GROUP BY c.id, c.name, c.service_id, c.is_open, s.name
      ORDER BY s.name ASC, c.name ASC
    `
  );

  return rows.map(counter => ({
    ...counter,
    is_open: Boolean(counter.is_open)
  }));
}

async function createCounter({ name, serviceId }) {
  const [services] = await pool.query(
    'SELECT id FROM services WHERE id = ? AND is_active = 1 LIMIT 1',
    [serviceId]
  );

  if (!services.length) throw new Error('Active service not found');

  const [result] = await pool.query(
    'INSERT INTO counters (service_id, name) VALUES (?, ?)',
    [serviceId, name]
  );

  return result.insertId;
}

async function updateCounterStatus(id, isOpen) {
  const [result] = await pool.query(
    'UPDATE counters SET is_open = ? WHERE id = ?',
    [isOpen ? 1 : 0, id]
  );

  return result.affectedRows > 0;
}

module.exports = { getAllCounters, createCounter, updateCounterStatus };
