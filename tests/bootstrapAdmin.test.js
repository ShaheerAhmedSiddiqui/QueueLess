'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateBootstrapInput } = require('../database/bootstrapAdmin');

const validInput = {
  NODE_ENV: 'production',
  BOOTSTRAP_ADMIN_CONFIRM: 'CREATE_INITIAL_ADMIN',
  BOOTSTRAP_ADMIN_NAME: 'QueueLess Administrator',
  BOOTSTRAP_ADMIN_EMAIL: 'Admin@Example.com',
  BOOTSTRAP_ADMIN_PASSWORD: 'A-Strong-Unique-Password'
};

test('validates and normalizes initial administrator details', () => {
  assert.deepEqual(validateBootstrapInput(validInput), {
    fullName: 'QueueLess Administrator',
    email: 'admin@example.com',
    password: 'A-Strong-Unique-Password'
  });
});

test('requires explicit production confirmation before bootstrap', () => {
  assert.throws(
    () => validateBootstrapInput({ ...validInput, NODE_ENV: 'development' }),
    /Set NODE_ENV=production/
  );
  assert.throws(
    () => validateBootstrapInput({ ...validInput, BOOTSTRAP_ADMIN_CONFIRM: '' }),
    /CREATE_INITIAL_ADMIN/
  );
});

test('rejects invalid admin names and email addresses', () => {
  assert.throws(
    () => validateBootstrapInput({ ...validInput, BOOTSTRAP_ADMIN_NAME: ' ' }),
    /BOOTSTRAP_ADMIN_NAME/
  );
  assert.throws(
    () => validateBootstrapInput({ ...validInput, BOOTSTRAP_ADMIN_EMAIL: 'not-an-email' }),
    /BOOTSTRAP_ADMIN_EMAIL/
  );
});

test('requires a 12-character initial administrator password', () => {
  assert.throws(
    () => validateBootstrapInput({ ...validInput, BOOTSTRAP_ADMIN_PASSWORD: 'short' }),
    /at least 12 characters/
  );
});
