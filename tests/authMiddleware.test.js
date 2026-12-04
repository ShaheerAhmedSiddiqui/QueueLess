const test = require('node:test');
const assert = require('node:assert/strict');
const { requireAuth } = require('../middleware/authMiddleware');

function makeResponse() {
  return {
    statusCode: null,
    payload: null,
    redirectTo: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.payload = body; return this; },
    redirect(path) { this.redirectTo = path; return this; }
  };
}

test('requireAuth redirects unauthenticated page requests', () => {
  const res = makeResponse();
  requireAuth({ path: '/admin/dashboard', originalUrl: '/admin/dashboard', session: {} }, res, () => {
    assert.fail('next must not be called');
  });
  assert.equal(res.redirectTo, '/login');
});

test('requireAuth returns JSON 401 for unauthenticated API requests', () => {
  const res = makeResponse();
  requireAuth({ path: '/admin/api/users', originalUrl: '/admin/api/users', session: {} }, res, () => {
    assert.fail('next must not be called');
  });
  assert.equal(res.statusCode, 401);
  assert.equal(res.payload.success, false);
});
