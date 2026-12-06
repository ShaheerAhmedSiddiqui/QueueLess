const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const requireActiveAccount = require('../middleware/activeAccount');

function makeRequest(user, originalUrl = '/staff/api/queues') {
  return {
    originalUrl,
    path: originalUrl,
    session: {
      user,
      destroy(callback) {
        this.destroyed = true;
        callback();
      }
    }
  };
}

function makeResponse() {
  return {
    statusCode: null,
    payload: null,
    redirectTo: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; },
    redirect(path) { this.redirectTo = path; return this; }
  };
}

test('active accounts with the same database role may continue', async () => {
  const original = User.getAuthState;
  try {
    User.getAuthState = async id => ({ id, role: 'STAFF', is_active: 1 });
    const req = makeRequest({ id: 17, role: 'STAFF' });
    const res = makeResponse();
    let nextCalled = false;

    await requireActiveAccount(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, true);
    assert.equal(res.statusCode, null);
  } finally {
    User.getAuthState = original;
  }
});

test('inactive accounts lose their API session', async () => {
  const original = User.getAuthState;
  try {
    User.getAuthState = async id => ({ id, role: 'STAFF', is_active: 0 });
    const req = makeRequest({ id: 17, role: 'STAFF' });
    const res = makeResponse();

    await requireActiveAccount(req, res, () => assert.fail('next must not be called'));

    assert.equal(req.session.destroyed, true);
    assert.equal(res.statusCode, 401);
    assert.equal(res.payload.success, false);
  } finally {
    User.getAuthState = original;
  }
});

test('changed database roles invalidate the existing session', async () => {
  const original = User.getAuthState;
  try {
    User.getAuthState = async id => ({ id, role: 'STUDENT', is_active: 1 });
    const req = makeRequest({ id: 17, role: 'STAFF' }, '/staff/dashboard');
    const res = makeResponse();

    await requireActiveAccount(req, res, () => assert.fail('next must not be called'));

    assert.equal(req.session.destroyed, true);
    assert.equal(res.redirectTo, '/login?status=account-disabled');
  } finally {
    User.getAuthState = original;
  }
});
