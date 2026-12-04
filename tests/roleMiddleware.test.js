const test = require('node:test');
const assert = require('node:assert/strict');
const { requireRole } = require('../middleware/roleMiddleware');

function invoke(role, allowed, path = '/') {
  let statusCode = null;
  let message = null;
  let payload = null;
  let nextCalled = false;
  const req = {
    originalUrl: path,
    path,
    session: role ? { user: { role } } : {}
  };
  const res = {
    status(code) { statusCode = code; return this; },
    send(text) { message = text; return this; },
    json(body) { payload = body; return this; }
  };

  requireRole(...allowed)(req, res, () => { nextCalled = true; });
  return { statusCode, message, payload, nextCalled };
}

test('requireRole accepts a case-insensitive matching role', () => {
  assert.equal(invoke('STAFF', ['staff']).nextCalled, true);
});

test('requireRole rejects an authenticated user with the wrong role', () => {
  const result = invoke('STUDENT', ['ADMIN']);
  assert.equal(result.statusCode, 403);
  assert.equal(result.nextCalled, false);
  assert.match(result.message, /not allowed/i);
});

test('requireRole rejects an API request with a JSON 403', () => {
  const result = invoke('STUDENT', ['ADMIN'], '/admin/api/users');
  assert.equal(result.statusCode, 403);
  assert.equal(result.payload.success, false);
});

test('requireRole rejects a request without a session user', () => {
  const result = invoke(null, ['STUDENT']);
  assert.equal(result.statusCode, 403);
  assert.equal(result.nextCalled, false);
});
