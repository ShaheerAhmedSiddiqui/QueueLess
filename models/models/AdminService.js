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
      (SELECT COUNT(DISTINCT c.id)
       FROM counters c
       JOIN staff_assignments sa ON sa.counter_id = c.id AND sa.is_active = 1
       JOIN users staff ON staff.id = sa.staff_id
         AND staff.role = 'STAFF' AND staff.is_active = 1
       WHERE c.service_id = s.id AND c.is_open = 1) AS staffed_open_counters,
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
    staffed_open_counters: Number(service.staffed_open_counters || 0),
    available: Boolean(service.is_active) && Number(service.staffed_open_counters || 0) > 0,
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
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [services] = await connection.query(
      'SELECT id FROM services WHERE id = ? FOR UPDATE',
      [id]
    );

    if (!services.length) {
      await connection.commit();
      return false;
    }

    if (!isActive) {
      const [activeTokens] = await connection.query(
        `SELECT id
         FROM queue_tokens
         WHERE service_id = ?
           AND status IN ('WAITING', 'CALLED', 'SERVING')
         LIMIT 1
         FOR UPDATE`,
        [id]
      );

      if (activeTokens.length) {
        throw new Error('Cannot deactivate a service while active queue tokens remain.');
      }
    }

    const [result] = await connection.query(
      'UPDATE services SET is_active = ? WHERE id = ?',
      [isActive ? 1 : 0, id]
    );

    await connection.commit();
    return result.affectedRows > 0;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  getAllServices,
  createService,
  updateService,
  updateServiceStatus
};
