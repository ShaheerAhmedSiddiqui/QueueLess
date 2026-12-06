
const { pool } = require('../config/database');
const { calculateQueueTracking } = require('../services/queueMetrics');

// Create a new queue token
async function createToken(studentId, serviceId) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Lock the service row while generating its next token
        const [services] = await connection.query(
            `SELECT code, is_active
             FROM services
             WHERE id = ?
             FOR UPDATE`,
            [serviceId]
        );

        if (!services.length || !services[0].is_active) {
            throw new Error('Service is unavailable');
        }

        // Lock a staffed, open counter while admitting the new token. A service
        // with no active staff must not collect requests that nobody can serve.
        const [staffedCounters] = await connection.query(
            `SELECT c.id
             FROM counters c
             JOIN staff_assignments sa ON sa.counter_id = c.id AND sa.is_active = 1
             JOIN users staff ON staff.id = sa.staff_id
               AND staff.role = 'STAFF' AND staff.is_active = 1
             WHERE c.service_id = ? AND c.is_open = 1
             ORDER BY c.id ASC
             LIMIT 1
             FOR UPDATE`,
            [serviceId]
        );

        if (!staffedCounters.length) {
            throw new Error('Service is unavailable');
        }

        const serviceCode = services[0].code;

        // Prevent duplicate active queues
        const [existing] = await connection.query(
            `SELECT id
             FROM queue_tokens
             WHERE student_id = ?
             AND service_id = ?
             AND status IN ('WAITING', 'CALLED', 'SERVING')
             LIMIT 1`,
            [studentId, serviceId]
        );

        if (existing.length) {
            throw new Error('You already have an active token for this service');
        }

        // Find the last token number for this service
        const [lastTokens] = await connection.query(
            `SELECT token_number
             FROM queue_tokens
             WHERE service_id = ?
             ORDER BY id DESC
             LIMIT 1`,
            [serviceId]
        );

        const lastNumber = lastTokens.length
            ? Number(lastTokens[0].token_number.split('-').pop()) || 0
            : 0;

        const tokenNumber =
            `${serviceCode}-${String(lastNumber + 1).padStart(3, '0')}`;

        // Insert new token
        const [result] = await connection.query(
            `INSERT INTO queue_tokens
             (student_id, service_id, token_number, status)
             VALUES (?, ?, ?, 'WAITING')`,
            [studentId, serviceId, tokenNumber]
        );

        // Record queue history
        await connection.query(
            `INSERT INTO queue_history
             (queue_token_id, actor_user_id, action, notes)
             VALUES (?, ?, 'JOINED', 'Student joined the queue')`,
            [result.insertId, studentId]
        );

        await connection.commit();

        return {
            id: result.insertId,
            token: tokenNumber
        };

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

// Get all active queues of a student
async function getActiveQueues(studentId) {
    const [rows] = await pool.query(
        `SELECT
            q.id,
            q.token_number,
            q.status,
            q.joined_at,
            q.service_id,
            s.name AS service_name,
            c.name AS counter_name,
            (
                SELECT COUNT(*)
                FROM queue_tokens ahead
                WHERE ahead.service_id = q.service_id
                AND ahead.status IN ('WAITING', 'CALLED', 'SERVING')
                AND (
                    ahead.joined_at < q.joined_at
                    OR (
                        ahead.joined_at = q.joined_at
                        AND ahead.id < q.id
                    )
                )
            ) AS ahead
         FROM queue_tokens q
         JOIN services s ON q.service_id = s.id
         LEFT JOIN counters c ON q.counter_id = c.id
         WHERE q.student_id = ?
         AND q.status IN ('WAITING', 'CALLED', 'SERVING')
         ORDER BY q.joined_at DESC`,
        [studentId]
    );

    return rows.map(row => ({
        ...row,
        ahead: Number(row.ahead),
        position: ['WAITING', 'CALLED', 'SERVING'].includes(row.status)
            ? Number(row.ahead) + 1
            : null
    }));
}

// Get completed and cancelled queue history
async function getQueueHistory(studentId) {
    const [rows] = await pool.query(
        `SELECT
            q.id,
            q.token_number,
            q.status,
            q.joined_at,
            q.completed_at,
            s.name AS service_name
         FROM queue_tokens q
         JOIN services s ON q.service_id = s.id
         WHERE q.student_id = ?
         AND q.status IN ('COMPLETED', 'CANCELLED', 'SKIPPED')
         ORDER BY q.joined_at DESC`,
        [studentId]
    );

    return rows;
}

// Find a student's token using its token number
async function getTokenByNumber(tokenNumber, studentId) {
    const [rows] = await pool.query(
        `SELECT id, token_number, status, joined_at, service_id
         FROM queue_tokens
         WHERE token_number = ?
         AND student_id = ?
         LIMIT 1`,
        [tokenNumber, studentId]
    );

    return rows[0] || null;
}

// Get position of a particular token
async function getQueuePosition(tokenId, studentId) {
    const [rows] = await pool.query(
        `SELECT
            q.id,
            q.status,
            (
                SELECT COUNT(*)
                FROM queue_tokens ahead
                WHERE ahead.service_id = q.service_id
                  AND ahead.status IN ('WAITING', 'CALLED', 'SERVING')
                  AND (
                    ahead.joined_at < q.joined_at
                    OR (ahead.joined_at = q.joined_at AND ahead.id < q.id)
                  )
            ) AS ahead,
            (
                SELECT COUNT(DISTINCT c.id)
                FROM counters c
                JOIN staff_assignments sa ON sa.counter_id = c.id AND sa.is_active = 1
                JOIN users staff ON staff.id = sa.staff_id
                  AND staff.role = 'STAFF' AND staff.is_active = 1
                WHERE c.service_id = q.service_id AND c.is_open = 1
            ) AS active_counters,
            (
                SELECT COUNT(*)
                FROM queue_tokens completed
                WHERE completed.service_id = q.service_id
                  AND completed.status = 'COMPLETED'
                  AND completed.service_started_at IS NOT NULL
                  AND completed.completed_at > completed.service_started_at
                  AND completed.completed_at >= NOW() - INTERVAL 30 DAY
            ) AS completed_samples,
            (
                SELECT AVG(TIMESTAMPDIFF(SECOND, completed.service_started_at, completed.completed_at))
                FROM queue_tokens completed
                WHERE completed.service_id = q.service_id
                  AND completed.status = 'COMPLETED'
                  AND completed.service_started_at IS NOT NULL
                  AND completed.completed_at > completed.service_started_at
                  AND completed.completed_at >= NOW() - INTERVAL 30 DAY
            ) AS average_service_seconds,
            (
                SELECT GROUP_CONCAT(serving.token_number ORDER BY serving.counter_id ASC SEPARATOR ', ')
                FROM queue_tokens serving
                WHERE serving.service_id = q.service_id
                  AND serving.status IN ('CALLED', 'SERVING')
            ) AS now_serving_tokens,
            (
                SELECT next_token.token_number
                FROM queue_tokens next_token
                WHERE next_token.service_id = q.service_id
                  AND next_token.status = 'WAITING'
                ORDER BY next_token.joined_at ASC, next_token.id ASC
                LIMIT 1
            ) AS next_token_number
         FROM queue_tokens q
         WHERE q.id = ? AND q.student_id = ?
         LIMIT 1`,
        [tokenId, studentId]
    );

    if (!rows.length) return null;

    const row = rows[0];
    const tracking = calculateQueueTracking({
        status: row.status,
        ahead: row.ahead,
        activeCounters: row.active_counters,
        completedSamples: row.completed_samples,
        averageServiceSeconds: row.average_service_seconds
    });

    return {
        status: row.status,
        ...tracking,
        activeCounters: Number(row.active_counters || 0),
        completedSamples: Number(row.completed_samples || 0),
        nowServingTokens: row.now_serving_tokens || null,
        nextTokenNumber: row.next_token_number || null
    };
}

// Cancel a student's waiting token
async function cancelToken(tokenId, studentId) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [result] = await connection.query(
            `UPDATE queue_tokens
             SET status = 'CANCELLED'
             WHERE id = ?
             AND student_id = ?
             AND status = 'WAITING'`,
            [tokenId, studentId]
        );

        if (result.affectedRows) {
            await connection.query(
                `INSERT INTO queue_history
                 (queue_token_id, actor_user_id, action, notes)
                 VALUES (?, ?, 'CANCELLED', 'Student cancelled the queue')`,
                [tokenId, studentId]
            );
        }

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
    createToken,
    getActiveQueues,
    getQueueHistory,
    getQueuePosition,
    getTokenByNumber,
    cancelToken
};
