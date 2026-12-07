const test = require('node:test');
const assert = require('node:assert/strict');
const { parsePositiveInteger } = require('../services/inputValidation');

test('parses ordinary positive integer ids', () => {
  assert.equal(parsePositiveInteger('6'), 6);
  assert.equal(parsePositiveInteger(12), 12);
});

test('normalizes accidental surrounding quotes from form values', () => {
  assert.equal(parsePositiveInteger('"6"'), 6);
  assert.equal(parsePositiveInteger("'6'"), 6);
  assert.equal(parsePositiveInteger('  "42"  '), 42);
});

test('rejects missing, malformed, zero, negative, and unsafe ids', () => {
  for (const value of ['', null, undefined, '"six"', '0', '-2', '1.5', '1e2', '9007199254740992']) {
    assert.equal(parsePositiveInteger(value), null, String(value));
  }
});
