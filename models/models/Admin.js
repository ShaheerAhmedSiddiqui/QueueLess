
const { pool } = require('../../config/database');

// Get statistics for the admin dashboard
async function getDashboardStats() {
    const [rows] = await pool.query(`
        SELECT
            (SELECT COUNT(*)
             FROM users
             WHERE role = 'STUDENT') AS totalStudents,

            (SELECT COUNT(*)
             FROM users
             WHERE role = 'STAFF') AS totalStaff,

            (SELECT COUNT(*)
             FROM services) AS totalServices,

            (SELECT COUNT(*)
             FROM services
             WHERE is_active = 1) AS activeServices,

            (SELECT COUNT(*)
             FROM queue_tokens
             WHERE status = 'WAITING') AS waitingQueues,

            (SELECT COUNT(*)
             FROM queue_tokens
             WHERE status = 'CALLED') AS calledQueues,

            (SELECT COUNT(*)
             FROM queue_tokens
             WHERE status = 'SERVING') AS servingQueues,

            (SELECT COUNT(*)
             FROM queue_tokens
             WHERE status = 'COMPLETED') AS completedQueues,

            (SELECT COUNT(*)
             FROM queue_tokens
             WHERE status = 'CANCELLED') AS cancelledQueues
    `);

    const stats = rows[0];

    // Convert database count values into numbers
    return Object.fromEntries(
        Object.entries(stats).map(([key, value]) => [
            key,
            Number(value)
        ])
    );
}

module.exports = {
    getDashboardStats
};
