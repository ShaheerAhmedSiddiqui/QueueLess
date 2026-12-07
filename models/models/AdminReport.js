
const { pool } = require('../../config/database');

// Get overall queue report
async function getQueueSummary() {
    const [rows] = await pool.query(`
        SELECT
            COUNT(*) AS totalQueues,

            SUM(status = 'WAITING') AS waitingQueues,
            SUM(status = 'CALLED') AS calledQueues,
            SUM(status = 'SERVING') AS servingQueues,
            SUM(status = 'COMPLETED') AS completedQueues,
            SUM(status = 'CANCELLED') AS cancelledQueues,
            SUM(status = 'SKIPPED') AS skippedQueues,
            AVG(CASE
              WHEN called_at IS NOT NULL AND called_at > joined_at
              THEN TIMESTAMPDIFF(SECOND, joined_at, called_at)
              ELSE NULL
            END) AS averageWaitSeconds

        FROM queue_tokens
        WHERE joined_at >= CURDATE() - INTERVAL 6 DAY
    `);

    return Object.fromEntries(
        Object.entries(rows[0]).map(([key, value]) => [
            key,
            key === 'averageWaitSeconds' && value === null ? null : Number(value || 0)
        ])
    );
}

// Get daily queue report
async function getDailyQueueReport() {
    const [rows] = await pool.query(`
        SELECT
            DATE_FORMAT(joined_at, '%Y-%m-%d') AS reportDate,
            COUNT(*) AS totalQueues,
            SUM(status = 'COMPLETED') AS completedQueues,
            SUM(status = 'CANCELLED') AS cancelledQueues,
            SUM(status = 'WAITING') AS waitingQueues

        FROM queue_tokens

        WHERE joined_at >= CURDATE() - INTERVAL 6 DAY

        GROUP BY DATE(joined_at)
        ORDER BY reportDate ASC
    `);

    return rows;
}

// Get service-wise queue report
async function getServiceQueueReport() {
    const [rows] = await pool.query(`
        SELECT
            s.id AS serviceId,
            s.name AS serviceName,
            COUNT(q.id) AS totalQueues,
            SUM(q.status = 'COMPLETED') AS completedQueues,
            SUM(q.status = 'CANCELLED') AS cancelledQueues,
            SUM(q.status = 'WAITING') AS waitingQueues

        FROM services s

        LEFT JOIN queue_tokens q
            ON q.service_id = s.id

        GROUP BY s.id, s.name
        ORDER BY totalQueues DESC
    `);

    return rows;
}

module.exports = {
    getQueueSummary,
    getDailyQueueReport,
    getServiceQueueReport
};
