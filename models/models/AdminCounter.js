const { pool } = require('../../config/database');

async function getAllCounters() {
  const [rows] = await pool.query(`
    SELECT
      c.id, c.name, c.service_id, c.is_open,
      s.name AS service_name,
      GROUP_CONCAT(DISTINCT staff.full_name ORDER BY staff.full_name SEPARATOR ', ') AS staff_names
    FROM counters c
    JOIN services s ON s.id = c.service_id
    LEFT JOIN staff_assignments sa ON sa.counter_id = c.id AND sa.is_active = 1
    LEFT JOIN users staff ON staff.id = sa.staff_id
      AND staff.role = 'STAFF' AND staff.is_active = 1
    GROUP BY c.id, c.name, c.service_id, c.is_open, s.name
    ORDER BY s.name ASC, c.name ASC
  `);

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

async function updateCounter(id, { name, serviceId }) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [counters] = await connection.query(
      'SELECT id, service_id FROM counters WHERE id = ? FOR UPDATE',
      [id]
    );

    if (!counters.length) {
      await connection.rollback();
      return false;
    }

    const [services] = await connection.query(
      'SELECT id FROM services WHERE id = ? AND is_active = 1 LIMIT 1',
      [serviceId]
    );

    if (!services.length) throw new Error('Active service not found');

    if (Number(counters[0].service_id) !== Number(serviceId)) {
      const [assignments] = await connection.query(
        'SELECT id FROM staff_assignments WHERE counter_id = ? AND is_active = 1 LIMIT 1 FOR UPDATE',
        [id]
      );

      const [tokens] = await connection.query(
        `SELECT id FROM queue_tokens
         WHERE counter_id = ?
         AND status IN ('WAITING', 'CALLED', 'SERVING')
         LIMIT 1 FOR UPDATE`,
        [id]
      );

      if (assignments.length) {
        throw new Error('Reassign staff before changing this counter service.');
      }

      if (tokens.length) {
        throw new Error('This counter has active queue tokens. Finish or move them before changing its service.');
      }
    }

    const [result] = await connection.query(
      'UPDATE counters SET name = ?, service_id = ? WHERE id = ?',
      [name, serviceId, id]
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

async function updateCounterStatus(id, isOpen) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [counters] = await connection.query(
      'SELECT id, service_id FROM counters WHERE id = ? FOR UPDATE',
      [id]
    );

    if (!counters.length) {
      await connection.commit();
      return false;
    }

    if (!isOpen) {
      const [activeTokens] = await connection.query(
        `SELECT id FROM queue_tokens
         WHERE counter_id = ? AND status IN ('CALLED', 'SERVING')
         LIMIT 1 FOR UPDATE`,
        [id]
      );

      if (activeTokens.length) {
        throw new Error('Cannot close a counter while a token is called or being served.');
      }

      const [targetStaff] = await connection.query(
        `SELECT sa.id FROM staff_assignments sa
         JOIN users staff ON staff.id = sa.staff_id
           AND staff.role = 'STAFF' AND staff.is_active = 1
         WHERE sa.counter_id = ? AND sa.is_active = 1
         LIMIT 1`,
        [id]
      );

      if (targetStaff.length) {
        const [otherStaffedCounters] = await connection.query(
          `SELECT COUNT(DISTINCT c.id) AS total
           FROM counters c
           JOIN staff_assignments sa ON sa.counter_id = c.id AND sa.is_active = 1
           JOIN users staff ON staff.id = sa.staff_id
             AND staff.role = 'STAFF' AND staff.is_active = 1
           WHERE c.service_id = ? AND c.is_open = 1 AND c.id <> ?`,
          [counters[0].service_id, id]
        );

        if (Number(otherStaffedCounters[0]?.total || 0) === 0) {
          const [waitingTokens] = await connection.query(
            `SELECT id FROM queue_tokens
             WHERE service_id = ? AND status = 'WAITING'
             LIMIT 1 FOR UPDATE`,
            [counters[0].service_id]
          );

          if (waitingTokens.length) {
            throw new Error('Cannot close the last staffed counter while students are waiting.');
          }
        }
      }
    }

    const [result] = await connection.query(
      'UPDATE counters SET is_open = ? WHERE id = ?',
      [isOpen ? 1 : 0, id]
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
  getAllCounters,
  createCounter,
  updateCounter,
  updateCounterStatus
};
