
const { pool } = require('../config/database');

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

module.exports = {
    getUsers,
    updateUserStatus
};
