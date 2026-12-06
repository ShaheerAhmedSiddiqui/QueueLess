const test = require('node:test');
const assert = require('node:assert/strict');
const { pool } = require('../config/database');
const Staff = require('../models/models/Staff');
const StaffQueue = require('../models/models/StaffQueue');

test('staff queue listing is scoped to the assigned service and counter', async () => {
  const originalQuery = pool.query;
  const originalAssignment = Staff.getStaffAssignment;
  try {
    let capturedSql = '';
    let capturedParams = null;
    Staff.getStaffAssignment = async () => ({ service_id: 4, counter_id: 19, service_name: 'Examination Office' });
    pool.query = async (sql, params) => {
      capturedSql = sql;
      capturedParams = params;
      return [[], []];
    };

    await StaffQueue.getServiceQueues(51, 'ALL');

    assert.match(capturedSql, /WHERE q\\.service_id = \\?/);
    assert.match(capturedSql, /q\\.counter_id IS NULL OR q\\.counter_id = \\?/);
    assert.deepEqual(capturedParams, [4, 19]);
  } finally {
    pool.query = originalQuery;
    Staff.getStaffAssignment = originalAssignment;
  }
});

function makeConnection({ tokenRows = [{ id: 101, status: 'WAITING', counter_id: null }], activeRows = [] } = {}) {
  const queries = [];
  let committed = false;
  let rolledBack = false;
  const connection = {
    queries,
    get committed() { return committed; },
    get rolledBack() { return rolledBack; },
    async beginTransaction() {},
    async commit() { committed = true; },
    async rollback() { rolledBack = true; },
    release() {},
    async query(sql, params) {
      queries.push({ sql, params });
      if (sql.includes('FROM staff_assignments sa')) return [[{ counter_id: 19, service_id: 4 }], []];
      if (sql.includes('SELECT id FROM counters')) return [[{ id: 19 }], []];
      if (sql.includes('SELECT id, status, counter_id')) return [tokenRows, []];
      if (sql.includes('WHERE counter_id = ?') && sql.includes("status IN ('CALLED', 'SERVING')")) return [activeRows, []];
      if (sql.includes('UPDATE queue_tokens')) return [{ affectedRows: 1 }, []];
      return [{ affectedRows: 1 }, []];
    }
  };
  return connection;
}

test('staff cannot transition a token outside the assigned service', async () => {
  const originalGetConnection = pool.getConnection;
  try {
    const connection = makeConnection({ tokenRows: [] });
    pool.getConnection = async () => connection;

    await assert.rejects(
      StaffQueue.updateQueueStatus(51, 999, 'CALL'),
      /Queue token not found in your assigned service/
    );
    assert.equal(connection.committed, false);
    assert.equal(connection.rolledBack, true);
    assert.equal(connection.queries.some(query => query.sql.includes('UPDATE queue_tokens')), false);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('counter refuses a second active called or serving token', async () => {
  const originalGetConnection = pool.getConnection;
  try {
    const connection = makeConnection({ activeRows: [{ id: 88 }] });
    pool.getConnection = async () => connection;

    await assert.rejects(
      StaffQueue.updateQueueStatus(51, 101, 'CALL'),
      /Counter already has an active token/
    );
    assert.equal(connection.committed, false);
    assert.equal(connection.rolledBack, true);
    assert.equal(connection.queries.some(query => query.sql.includes('UPDATE queue_tokens')), false);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});
