const { pool } = require('../../config/database');

async function getUsers(role = 'ALL', search = '') {
  const allowedRoles = ['ALL', 'STUDENT', 'STAFF'];

  if (!allowedRoles.includes(role)) {
    throw new Error('Invalid user role');
  }

  let query = `
    SELECT id, full_name, email, student_id, role, is_active, created_at
    FROM users
    WHERE role IN ('STUDENT', 'STAFF')
  `;

  const params = [];

  if (role !== 'ALL') {
    query += ' AND role = ?';
    params.push(role);
  }

  if (search.trim()) {
    query += `
      AND (full_name LIKE ? OR email LIKE ? OR student_id LIKE ?)
    `;
    const searchTerm = '%' + search.trim() + '%';
    params.push(searchTerm, searchTerm, searchTerm);
  }

  query += ' ORDER BY created_at DESC';

  const [rows] = await pool.query(query, params);
  return rows.map(user => ({
    ...user,
    is_active: Boolean(user.is_active)
  }));
}

async function getStaffAssignments() {
  const [rows] = await pool.query(`
    SELECT
      sa.id AS assignment_id,
      sa.staff_id,
      sa.is_active,
      u.full_name,
      u.email,
      u.is_active AS staff_is_active,
      c.id AS counter_id,
      c.name AS counter_name,
      s.id AS service_id,
      s.name AS service_name
    FROM staff_assignments sa
    JOIN users u ON u.id = sa.staff_id AND u.role = 'STAFF'
    JOIN counters c ON c.id = sa.counter_id
    JOIN services s ON s.id = c.service_id
    WHERE sa.is_active = 1
    ORDER BY u.full_name ASC
  `);

  return rows.map(row => ({
    ...row,
    is_active: Boolean(row.is_active),
    staff_is_active: Boolean(row.staff_is_active)
  }));
}

async function updateUserStatus(userId, isActive) {
  const [result] = await pool.query(
    `UPDATE users
     SET is_active = ?
     WHERE id = ?
     AND role IN ('STUDENT', 'STAFF')`,
    [isActive ? 1 : 0, userId]
  );

  return result.affectedRows > 0;
}

async function createStaff({ fullName, email, passwordHash, serviceId }) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [counters] = await connection.query(
      `SELECT c.id
       FROM counters c
       JOIN services s ON s.id = c.service_id
       WHERE c.service_id = ?
       AND c.is_open = 1
       AND s.is_active = 1
       ORDER BY c.id ASC
       LIMIT 1
       FOR UPDATE`,
      [serviceId]
    );

    if (!counters.length) {
      throw new Error('No active counter found for this service');
    }

    const [userResult] = await connection.query(
      `INSERT INTO users
       (full_name, email, password_hash, role)
       VALUES (?, ?, ?, 'STAFF')`,
      [fullName, email, passwordHash]
    );

    await connection.query(
      'INSERT INTO staff_assignments (staff_id, counter_id) VALUES (?, ?)',
      [userResult.insertId, counters[0].id]
    );

    await connection.commit();
    return userResult.insertId;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function reassignStaffCounter(staffId, counterId) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [users] = await connection.query(
      `SELECT id FROM users
       WHERE id = ? AND role = 'STAFF' AND is_active = 1
       FOR UPDATE`,
      [staffId]
    );

    if (!users.length) throw new Error('Active staff account not found');

    const [counters] = await connection.query(
      `SELECT c.id, c.service_id
       FROM counters c
       JOIN services s ON s.id = c.service_id AND s.is_active = 1
       WHERE c.id = ? AND c.is_open = 1
       FOR UPDATE`,
      [counterId]
    );

    if (!counters.length) throw new Error('Open counter with active service not found');

    const [activeTokens] = await connection.query(
      `SELECT id FROM queue_tokens
       WHERE counter_id = ?
       AND status IN ('CALLED', 'SERVING')
       LIMIT 1 FOR UPDATE`,
      [counterId]
    );

    if (activeTokens.length) {
      throw new Error('Cannot assign staff to a counter while a token is called or being served.');
    }

    const [current] = await connection.query(
      `SELECT sa.counter_id
       FROM staff_assignments sa
       WHERE sa.staff_id = ? AND sa.is_active = 1
       LIMIT 1 FOR UPDATE`,
      [staffId]
    );

    if (current.length && Number(current[0].counter_id) !== counterId) {
      const [currentTokens] = await connection.query(
        `SELECT id FROM queue_tokens
         WHERE counter_id = ?
         AND status IN ('CALLED', 'SERVING')
         LIMIT 1 FOR UPDATE`,
        [current[0].counter_id]
      );

      if (currentTokens.length) {
        throw new Error('Finish the staff member current service before reassigning.');
      }
    }

    await connection.query(
      'UPDATE staff_assignments SET is_active = 0 WHERE staff_id = ? AND is_active = 1',
      [staffId]
    );

    const [existing] = await connection.query(
      'SELECT id FROM staff_assignments WHERE staff_id = ? AND counter_id = ? LIMIT 1',
      [staffId, counterId]
    );

    if (existing.length) {
      await connection.query(
        'UPDATE staff_assignments SET is_active = 1 WHERE id = ?',
        [existing[0].id]
      );
    } else {
      await connection.query(
        'INSERT INTO staff_assignments (staff_id, counter_id) VALUES (?, ?)',
        [staffId, counterId]
      );
    }

    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
module.exports = {
  getUsers,
  getStaffAssignments,
  updateUserStatus,
  createStaff,
  reassignStaffCounter
};
