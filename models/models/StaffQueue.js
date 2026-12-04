const { pool } = require('../../config/database');
const Staff = require('./Staff');

const ALLOWED_ACTIONS = {
    CALL: {
        from: ['WAITING'],
        to: 'CALLED',
        timestamp: 'called_at',
        history: 'CALLED'
    },
    START_SERVING: {
        from: ['CALLED'],
        to: 'SERVING',
        timestamp: 'service_started_at',
        history: 'SERVING'
    },
    COMPLETE: {
        from: ['SERVING'],
        to: 'COMPLETED',
        timestamp: 'completed_at',
        history: 'COMPLETED'
    },
    SKIP: {
        from: ['WAITING', 'CALLED'],
        to: 'SKIPPED',
        timestamp: null,
        history: 'SKIPPED'
    }
};

// Get queues belonging only to the staff member's assigned service
async function getServiceQueues(staffId, status = 'ALL') {
    const allowedStatuses = [
        'ALL', 'WAITING', 'CALLED', 'SERVING',
        'COMPLETED', 'CANCELLED', 'SKIPPED'
    ];

    if (!allowedStatuses.includes(status)) {
        throw new Error('Invalid queue status');
    }

    const assignment = await Staff.getStaffAssignment(staffId);

    if (!assignment) {
        throw new Error('No active service assignment found');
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
        WHERE q.service_id = ?
    `;

    const params = [assignment.service_id];

    if (status !== 'ALL') {
        query += ' AND q.status = ?';
        params.push(status);
    }

    query += ' ORDER BY q.joined_at ASC';

    const [rows] = await pool.query(query, params);

    return {
        assignment,
        queues: rows
    };
}

// Update a queue token and record the staff action atomically
async function updateQueueStatus(staffId, queueId, action) {
    const actionConfig = ALLOWED_ACTIONS[action];

    if (!actionConfig) {
        throw new Error('Invalid queue action');
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Verify the staff member's active service assignment
        const [assignments] = await connection.query(
            `SELECT c.id AS counter_id, c.service_id
             FROM staff_assignments sa
             JOIN counters c ON sa.counter_id = c.id
             JOIN services s ON c.service_id = s.id
             WHERE sa.staff_id = ?
             AND sa.is_active = 1
             AND c.is_open = 1
             AND s.is_active = 1
             LIMIT 1
             FOR UPDATE`,
            [staffId]
        );

        if (!assignments.length) {
            throw new Error('No active service assignment found');
        }

        const assignment = assignments[0];

        // Lock the token and verify it belongs to this staff member's service
        const [tokens] = await connection.query(
            `SELECT id, status
             FROM queue_tokens
             WHERE id = ?
             AND service_id = ?
             FOR UPDATE`,
            [queueId, assignment.service_id]
        );

        if (!tokens.length) {
            throw new Error('Queue token not found in your assigned service');
        }

        const token = tokens[0];

        if (!actionConfig.from.includes(token.status)) {
            throw new Error('This action is not allowed for the current queue status');
        }

        let updateQuery = `
            UPDATE queue_tokens
            SET status = ?
        `;

        const updateParams = [actionConfig.to];

        if (actionConfig.timestamp) {
            updateQuery += `, ${actionConfig.timestamp} = CURRENT_TIMESTAMP`;
        }

        updateQuery += ' WHERE id = ? AND service_id = ?';
        updateParams.push(queueId, assignment.service_id);

        await connection.query(updateQuery, updateParams);

        await connection.query(
            `INSERT INTO queue_history
             (queue_token_id, actor_user_id, action, notes)
             VALUES (?, ?, ?, ?)`,
            [
                queueId,
                staffId,
                actionConfig.history,
                `Staff changed queue status to ${actionConfig.to}`
            ]
        );

        await connection.commit();

        return {
            queueId,
            previousStatus: token.status,
            newStatus: actionConfig.to
        };

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    getServiceQueues,
    updateQueueStatus
};