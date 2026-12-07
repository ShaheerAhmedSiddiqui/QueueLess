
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
             FROM services s
             WHERE s.is_active = 1
               AND EXISTS (
                 SELECT 1
                 FROM counters c
                 JOIN staff_assignments sa ON sa.counter_id = c.id AND sa.is_active = 1
                 JOIN users staff ON staff.id = sa.staff_id
                   AND staff.role = 'STAFF' AND staff.is_active = 1
                 WHERE c.service_id = s.id AND c.is_open = 1
               )) AS activeServices,

            (SELECT AVG(TIMESTAMPDIFF(SECOND, joined_at, called_at))
             FROM queue_tokens
             WHERE called_at IS NOT NULL AND called_at >= NOW() - INTERVAL 30 DAY) AS averageWaitSeconds,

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
             WHERE status = 'COMPLETED'
               AND completed_at >= CURDATE()
               AND completed_at < CURDATE() + INTERVAL 1 DAY) AS completedQueues,

            (SELECT COUNT(*)
             FROM queue_tokens
             WHERE status = 'CANCELLED') AS cancelledQueues
    `);

    const stats = rows[0];

    // Convert database count values into numbers
    return Object.fromEntries(
        Object.entries(stats).map(([key, value]) => [
            key,
            value === null ? null : Number(value)
        ])
    );
}

module.exports = {
    getDashboardStats
};
