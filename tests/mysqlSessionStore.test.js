'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const MySQLSessionStore = require('../config/mysqlSessionStore');

function createPool(handler = async () => [[], []]) {
  const calls = [];
  return {
    calls,
    async execute(sql, params = []) {
      calls.push({ sql, params });
      return handler(sql, params);
    }
  };
}

test('checks that the persistent sessions table exists before serving requests', async () => {
  const pool = createPool();
  const store = new MySQLSessionStore(pool);

  await store.ensureReady();

  assert.match(pool.calls[0].sql, /SELECT session_id FROM sessions LIMIT 0/);
});

test('stores and retrieves a session using the existing MySQL pool', async () => {
  let saved;
  const pool = createPool(async (sql, params) => {
    if (sql.includes('INSERT INTO sessions')) {
      saved = { sessionId: params[0], expires: params[1], data: params[2] };
      return [{ affectedRows: 1 }, []];
    }

    if (sql.includes('SELECT data')) {
      return saved && saved.sessionId === params[0]
        ? [[{ data: saved.data }], []]
        : [[], []];
    }

    return [[], []];
  });

  const store = new MySQLSessionStore(pool);
  const sessionData = {
    user: { id: 17, role: 'STUDENT' },
    cookie: { expires: new Date(Date.now() + 60_000).toISOString() }
  };

  await store.set('test-session-id', sessionData);
  const restored = await store.get('test-session-id');

  assert.deepEqual(restored, sessionData);
  assert.equal(saved.sessionId, 'test-session-id');
  assert.ok(saved.expires > Math.floor(Date.now() / 1000));
});

test('supports the callback API used by express-session', async () => {
  const pool = createPool();
  const store = new MySQLSessionStore(pool);
  const sessionData = {
    user: { id: 17 },
    cookie: { expires: new Date(Date.now() + 60_000).toISOString() }
  };

  await new Promise((resolve, reject) => {
    store.set('callback-session-id', sessionData, (error) => {
      if (error) return reject(error);
      resolve();
    });
  });
});

test('updates and destroys sessions by session id', async () => {
  const pool = createPool();
  const store = new MySQLSessionStore(pool);

  await store.touch('test-session-id', {
    cookie: { expires: new Date(Date.now() + 60_000).toISOString() }
  });
  await store.destroy('test-session-id');

  assert.match(pool.calls[1].sql, /UPDATE sessions/);
  assert.deepEqual(pool.calls[1].params.slice(1), ['test-session-id']);
  assert.match(pool.calls[2].sql, /DELETE FROM sessions WHERE session_id = \\?/);
});

test('retries the sessions table check after a temporary database failure', async () => {
  let attempts = 0;
  const pool = createPool(async () => {
    attempts += 1;
    if (attempts === 1) throw new Error('temporary database outage');
    return [[], []];
  });
  const store = new MySQLSessionStore(pool);

  await assert.rejects(store.ensureReady(), /sessions table is missing or unavailable/);
  await store.ensureReady();

  assert.equal(attempts, 2);
});

test('reports a clear setup error when the sessions table is unavailable', async () => {
  const pool = createPool(async () => {
    throw new Error("Table 'queueless_db.sessions' doesn't exist");
  });
  const store = new MySQLSessionStore(pool);

  await assert.rejects(
    store.ensureReady(),
    /Apply database\/migrations\/003_create_sessions\.sql/
  );
});
