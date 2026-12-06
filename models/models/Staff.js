const { pool } = require('../../config/database');

// Get the logged-in staff member's active service assignment
async function getStaffAssignment(staffId) {
    const [rows] = await pool.query(
        `SELECT
            sa.id AS assignment_id,
            sa.staff_id,
            c.id AS counter_id,
            c.name AS counter_name,
            s.id AS service_id,
            s.name AS service_name,
            s.code AS service_code
         FROM staff_assignments sa
         JOIN counters c ON sa.counter_id = c.id
         JOIN services s ON c.service_id = s.id
         JOIN users staff ON staff.id = sa.staff_id
           AND staff.role = 'STAFF' AND staff.is_active = 1
         WHERE sa.staff_id = ?
         AND sa.is_active = 1
         AND c.is_open = 1
         AND s.is_active = 1
         ORDER BY sa.assigned_at DESC, sa.id DESC
         LIMIT 1`,
        [staffId]
    );

    return rows[0] || null;
}

module.exports = {
    getStaffAssignment
};