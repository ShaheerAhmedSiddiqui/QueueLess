const test = require('node:test');
const assert = require('node:assert/strict');
const { pool } = require('../config/database');
const AdminCounter = require('../models/models/AdminCounter');
const AdminService = require('../models/models/AdminService');

const originalGetConnection = pool.getConnection;

test.afterEach(() => {
  pool.getConnection = originalGetConnection;
});

function fakeConnection(queryHandler) {
  let rolledBack = false;
  let committed = false;

  return {
    get rolledBack() { return rolledBack; },
    get committed() { return committed; },
    async beginTransaction() {},
    async commit() { committed = true; },
    async rollback() { rolledBack = true; },
    release() {},
    async query(sql, params) {
      return queryHandler(sql, params);
    }
  };
}

test('admin cannot close a counter while its token is called or being served', async () => {
  const connection = fakeConnection(async sql => {
    if (sql.includes('SELECT id, service_id FROM counters')) return [[{ id: 4, service_id: 2 }], []];
    if (sql.includes("status IN ('CALLED', 'SERVING')")) return [[{ id: 71 }], []];
    assert.fail('Unexpected query: ' + sql);
  });
  pool.getConnection = async () => connection;

  await assert.rejects(
    AdminCounter.updateCounterStatus(4, false),
    /Cannot close a counter while a token is called or being served/
  );
  assert.equal(connection.rolledBack, true);
  assert.equal(connection.committed, false);
});

test('admin cannot deactivate a service while active queue tokens remain', async () => {
  const connection = fakeConnection(async sql => {
    if (sql.includes('SELECT id FROM services')) return [[{ id: 2 }], []];
    if (sql.includes("status IN ('WAITING', 'CALLED', 'SERVING')")) return [[{ id: 88 }], []];
    assert.fail('Unexpected query: ' + sql);
  });
  pool.getConnection = async () => connection;

  await assert.rejects(
    AdminService.updateServiceStatus(2, false),
    /Cannot deactivate a service while active queue tokens remain/
  );
  assert.equal(connection.rolledBack, true);
  assert.equal(connection.committed, false);
});
