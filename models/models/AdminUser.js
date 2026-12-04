
const { pool } = require('../../config/database');

// Get students and staff for admin management
async function getUsers(role = 'ALL', search = '') {
    const allowedRoles = ['ALL', 'STUDENT', 'STAFF'];

    if (!allowedRoles.includes(role)) {
        throw new Error('Invalid user role');
    }

    let query = `
        SELECT
            id,
            full_name,
            email,
            student_id,
            role,
            is_active,
            created_at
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
            AND (
                full_name LIKE ?
                OR email LIKE ?
                OR student_id LIKE ?
            )
        `;

        const searchTerm = `%${search.trim()}%`;
        params.push(searchTerm, searchTerm, searchTerm);
    }

    query += ' ORDER BY created_at DESC';

    const [rows] = await pool.query(query, params);

    return rows.map(user => ({
        ...user,
        is_active: Boolean(user.is_active)
    }));
}

// Activate or deactivate a student/staff account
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



// Create staff account and assign one service atomically
async function createStaff({
    fullName,
    email,
    passwordHash,
    serviceId
}) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [counters] = await connection.query(
            `SELECT id FROM counters
             WHERE service_id = ? AND is_open = 1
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
            `INSERT INTO staff_assignments (staff_id, counter_id)
             VALUES (?, ?)`,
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

// Reassign an existing staff member to another service
async function reassignStaffService(staffId, serviceId) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Verify and lock the staff account
        const [users] = await connection.query(
            `SELECT id
             FROM users
             WHERE id = ?
             AND role = 'STAFF'
             AND is_active = 1
             FOR UPDATE`,
            [staffId]
        );

        if (!users.length) {
            throw new Error('Active staff account not found');
        }

        // Find an available counter for the new service
        const [counters] = await connection.query(
            `SELECT c.id
             FROM counters c
             JOIN services s ON c.service_id = s.id
             WHERE c.service_id = ?
             AND c.is_open = 1
             AND s.is_active = 1
             LIMIT 1
             FOR UPDATE`,
            [serviceId]
        );

        if (!counters.length) {
            throw new Error('No active counter found for this service');
        }

        const counterId = counters[0].id;

        // Deactivate the previous assignment
        await connection.query(
            `UPDATE staff_assignments
             SET is_active = 0
             WHERE staff_id = ?
             AND is_active = 1`,
            [staffId]
        );

        // Check whether this staff-counter assignment existed before
        const [existing] = await connection.query(
            `SELECT id
             FROM staff_assignments
             WHERE staff_id = ?
             AND counter_id = ?
             LIMIT 1`,
            [staffId, counterId]
        );

        if (existing.length) {
            await connection.query(
                `UPDATE staff_assignments
                 SET is_active = 1
                 WHERE id = ?`,
                [existing[0].id]
            );
        } else {
            await connection.query(
                `INSERT INTO staff_assignments
                 (staff_id, counter_id)
                 VALUES (?, ?)`,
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
    updateUserStatus,
    createStaff,
    reassignStaffService
};
