
const { pool } = require('../../config/database');

// Get all queue tokens for admin monitoring
async function getAllQueues(status = 'ALL') {
    const allowedStatuses = [
        'ALL',
        'WAITING',
        'CALLED',
        'SERVING',
        'COMPLETED',
        'CANCELLED',
        'SKIPPED'
    ];

    if (!allowedStatuses.includes(status)) {
        throw new Error('Invalid queue status');
    }

    let query = `
        SELECT
            q.id,
            q.token_number,
            q.status,
            q.joined_at,
            q.called_at,
            q.service_started_at,
            q.completed_at,
            u.full_name AS student_name,
            u.student_id,
            s.name AS service_name,
            c.name AS counter_name
        FROM queue_tokens q
        JOIN users u ON q.student_id = u.id
        JOIN services s ON q.service_id = s.id
        LEFT JOIN counters c ON q.counter_id = c.id
    `;

    const params = [];

    if (status !== 'ALL') {
        query += ' WHERE q.status = ?';
        params.push(status);
    }

    query += ' ORDER BY q.joined_at DESC';

    const [rows] = await pool.query(query, params);

    return rows;
}

// Get details of one queue token
async function getQueueById(id) {
    const [rows] = await pool.query(
        `SELECT
            q.*,
            u.full_name AS student_name,
            u.student_id,
            s.name AS service_name,
            c.name AS counter_name
         FROM queue_tokens q
         JOIN users u ON q.student_id = u.id
         JOIN services s ON q.service_id = s.id
         LEFT JOIN counters c ON q.counter_id = c.id
         WHERE q.id = ?
         LIMIT 1`,
        [id]
    );

    return rows[0] || null;
}

module.exports = {
    getAllQueues,
    getQueueById
};
