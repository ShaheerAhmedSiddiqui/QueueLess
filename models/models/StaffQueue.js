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

// Waiting tokens remain in the shared service queue until a counter calls them.
// Once assigned, only that counter's staff can see and process the token.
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
      (SELECT MAX(history.created_at)
       FROM queue_history history
       WHERE history.queue_token_id = q.id AND history.action = 'SKIPPED') AS skipped_at,
      q.counter_id,
      u.full_name AS student_name,
      u.student_id,
      s.name AS service_name,
      c.name AS counter_name
    FROM queue_tokens q
    JOIN users u ON q.student_id = u.id
    JOIN services s ON q.service_id = s.id
    LEFT JOIN counters c ON q.counter_id = c.id
    WHERE q.service_id = ?
      AND (q.counter_id IS NULL OR q.counter_id = ?)
  `;

  const params = [assignment.service_id, assignment.counter_id];

  if (status !== 'ALL') {
    query += ' AND q.status = ?';
    params.push(status);
  }

  query += ' ORDER BY q.joined_at ASC, q.id ASC';

  const [rows] = await pool.query(query, params);
  return { assignment, queues: rows };
}

// Claim and transition a token atomically. The first CALL (or SKIP) claims
// an unassigned waiting token for this operator's counter.
async function updateQueueStatus(staffId, queueId, action) {
  const actionConfig = ALLOWED_ACTIONS[action];
  if (!actionConfig) {
    throw new Error('Invalid queue action');
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [assignments] = await connection.query(
      `SELECT
         c.id AS counter_id,
         c.service_id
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
       LIMIT 1
       FOR UPDATE`,
      [staffId]
    );

    if (!assignments.length) {
      throw new Error('No active service assignment found');
    }

    const assignment = assignments[0];

    // Lock the counter row so staff sharing a counter cannot call two tokens
    // concurrently, even when they have separate assignment rows.
    const [openCounters] = await connection.query(
      'SELECT id FROM counters WHERE id = ? AND is_open = 1 FOR UPDATE',
      [assignment.counter_id]
    );
    if (!openCounters.length) {
      throw new Error('No active service assignment found');
    }

    const [tokens] = await connection.query(
      `SELECT id, status, counter_id
       FROM queue_tokens
       WHERE id = ?
         AND service_id = ?
         AND (counter_id IS NULL OR counter_id = ?)
       FOR UPDATE`,
      [queueId, assignment.service_id, assignment.counter_id]
    );

    if (!tokens.length) {
      throw new Error('Queue token not found in your assigned service');
    }

    const token = tokens[0];
    if (!actionConfig.from.includes(token.status)) {
      throw new Error('This action is not allowed for the current queue status');
    }

    if (action === 'CALL' || action === 'START_SERVING') {
      const [activeTokens] = await connection.query(
        `SELECT id
         FROM queue_tokens
         WHERE counter_id = ?
           AND status IN ('CALLED', 'SERVING')
           AND id <> ?
         LIMIT 1
         FOR UPDATE`,
        [assignment.counter_id, queueId]
      );
      if (activeTokens.length) {
        throw new Error('Counter already has an active token');
      }
    }

    let updateQuery = `
      UPDATE queue_tokens
      SET status = ?,
          counter_id = COALESCE(counter_id, ?)
    `;
    const updateParams = [actionConfig.to, assignment.counter_id];

    if (actionConfig.timestamp) {
      updateQuery += `, ${actionConfig.timestamp} = CURRENT_TIMESTAMP`;
    }

    updateQuery += `
      WHERE id = ?
        AND service_id = ?
        AND (counter_id IS NULL OR counter_id = ?)
    `;
    updateParams.push(
      queueId,
      assignment.service_id,
      assignment.counter_id
    );

    const [updateResult] = await connection.query(updateQuery, updateParams);
    if (!updateResult.affectedRows) {
      throw new Error('Queue token changed before the update could be saved');
    }

    await connection.query(
      `INSERT INTO queue_history
       (queue_token_id, actor_user_id, action, notes)
       VALUES (?, ?, ?, ?)`,
      [
        queueId,
        staffId,
        actionConfig.history,
        `Staff changed queue status to ${actionConfig.to} at counter ${assignment.counter_id}`
      ]
    );

    await connection.commit();

    return {
      queueId,
      counterId: assignment.counter_id,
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
