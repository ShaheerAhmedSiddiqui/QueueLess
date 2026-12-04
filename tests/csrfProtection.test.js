const test = require('node:test');
const assert = require('node:assert/strict');
const csrfProtection = require('../middleware/csrfProtection');

function makeResponse() {
  return {
    locals: {},
    statusCode: null,
    payload: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.payload = body; return this; },
    send(body) { this.payload = body; return this; }
  };
}

function makeRequest({ method = 'GET', path = '/', token = '', sessionToken = 'csrf-token' } = {}) {
  return {
    method,
    path,
    session: { csrfToken: sessionToken },
    body: {},
    get(name) {
      return name.toLowerCase() === 'x-csrf-token' ? token : undefined;
    }
  };
}

test('safe requests pass and expose the session token to templates', () => {
  const req = makeRequest();
  const res = makeResponse();
  let nextCalled = false;

  csrfProtection(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);
  assert.equal(res.locals.csrfToken, 'csrf-token');
});

test('a valid CSRF header passes a state-changing request', () => {
  const req = makeRequest({ method: 'PATCH', path: '/staff/api/queues/1/status', token: 'csrf-token' });
  const res = makeResponse();
  let nextCalled = false;

  csrfProtection(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);
});

test('an invalid API CSRF token returns a JSON 403 response', () => {
  const req = makeRequest({ method: 'POST', path: '/admin/api/services', token: '' });
  const res = makeResponse();

  csrfProtection(req, res, () => assert.fail('next must not be called'));

  assert.equal(res.statusCode, 403);
  assert.equal(res.payload.success, false);
  assert.match(res.payload.message, /security token/i);
});

test('an invalid form CSRF token returns a 403 response', () => {
  const req = makeRequest({ method: 'POST', path: '/register' });
  const res = makeResponse();

  csrfProtection(req, res, () => assert.fail('next must not be called'));

  assert.equal(res.statusCode, 403);
  assert.match(res.payload, /security token/i);
});
