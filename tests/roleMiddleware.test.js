const test = require('node:test');
const assert = require('node:assert/strict');
const { requireRole } = require('../middleware/roleMiddleware');

function invoke(role, allowed) {
  let statusCode = null;
  let message = null;
  let nextCalled = false;
  const req = { session: role ? { user: { role } } : {} };
  const res = {
    status(code) { statusCode = code; return this; },
    send(text) { message = text; return this; }
  };

  requireRole(...allowed)(req, res, () => { nextCalled = true; });
  return { statusCode, message, nextCalled };
}

test('requireRole accepts a case-insensitive matching role', () => {
  assert.deepEqual(invoke('STAFF', ['staff']), {
    statusCode: null,
    message: null,
    nextCalled: true
  });
});

test('requireRole rejects an authenticated user with the wrong role', () => {
  const result = invoke('STUDENT', ['ADMIN']);
  assert.equal(result.statusCode, 403);
  assert.equal(result.nextCalled, false);
});

test('requireRole rejects a request without a session user', () => {
  const result = invoke(null, ['STUDENT']);
  assert.equal(result.statusCode, 403);
  assert.equal(result.nextCalled, false);
});
