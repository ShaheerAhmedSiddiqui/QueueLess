const { pool } = require('../../config/database');

// Get services with current counter and waiting-queue totals.
async function getAllServices() {
  const [rows] = await pool.query(`
    SELECT
      s.id,
      s.name,
      s.code,
      s.description,
      s.is_active,
      s.created_at,
      (SELECT COUNT(*)
       FROM counters c
       WHERE c.service_id = s.id) AS counters,
      (SELECT COUNT(*)
       FROM queue_tokens q
       WHERE q.service_id = s.id
       AND q.status = 'WAITING') AS waiting
    FROM services s
    ORDER BY s.id ASC
  `);

  return rows.map(service => ({
    ...service,
    is_active: Boolean(service.is_active),
    counters: Number(service.counters || 0),
    waiting: Number(service.waiting || 0)
  }));
}

async function createService({ name, code, description }) {
  const [result] = await pool.query(
    `INSERT INTO services (name, code, description)
     VALUES (?, ?, ?)`,
    [name, code, description || null]
  );

  return result.insertId;
}

async function updateService(id, { name, code, description }) {
  const [result] = await pool.query(
    `UPDATE services
     SET name = ?, code = ?, description = ?
     WHERE id = ?`,
    [name, code, description || null, id]
  );

  return result.affectedRows > 0;
}

async function updateServiceStatus(id, isActive) {
  const [result] = await pool.query(
    `UPDATE services
     SET is_active = ?
     WHERE id = ?`,
    [isActive ? 1 : 0, id]
  );

  return result.affectedRows > 0;
}

module.exports = {
  getAllServices,
  createService,
  updateService,
  updateServiceStatus
};
