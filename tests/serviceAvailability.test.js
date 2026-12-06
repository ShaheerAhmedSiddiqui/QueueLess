const test = require('node:test');
const assert = require('node:assert/strict');
const { isServiceAcceptingRequests } = require('../services/serviceAvailability');

test('active service with an active staffed counter accepts queue requests', () => {
  assert.equal(isServiceAcceptingRequests(1, 1), true);
});

test('inactive service cannot accept requests even when a counter is staffed', () => {
  assert.equal(isServiceAcceptingRequests(0, 2), false);
});

test('service without an open staffed counter cannot accept requests', () => {
  assert.equal(isServiceAcceptingRequests(1, 0), false);
});
