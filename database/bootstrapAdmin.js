'use strict';

require('dotenv').config();

const bcrypt = require('bcrypt');
const { pool } = require('../config/database');

const BOOTSTRAP_LOCK = 'queueless_initial_admin_bootstrap';

function validateBootstrapInput(env) {
  if (env.NODE_ENV !== 'production') {
    throw new Error('Set NODE_ENV=production and connect to the hosted production database before running this command.');
  }

  if (env.BOOTSTRAP_ADMIN_CONFIRM !== 'CREATE_INITIAL_ADMIN') {
    throw new Error('Set BOOTSTRAP_ADMIN_CONFIRM=CREATE_INITIAL_ADMIN to confirm this one-time operation.');
  }

  const fullName = typeof env.BOOTSTRAP_ADMIN_NAME === 'string'
    ? env.BOOTSTRAP_ADMIN_NAME.trim()
    : '';
  const email = typeof env.BOOTSTRAP_ADMIN_EMAIL === 'string'
    ? env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase()
    : '';
  const password = typeof env.BOOTSTRAP_ADMIN_PASSWORD === 'string'
    ? env.BOOTSTRAP_ADMIN_PASSWORD
    : '';

  if (!fullName || fullName.length > 120) {
    throw new Error('BOOTSTRAP_ADMIN_NAME is required and must be at most 120 characters.');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) {
    throw new Error('BOOTSTRAP_ADMIN_EMAIL must be a valid email address of at most 190 characters.');
  }

  if (password.length < 12) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters.');
  }

  return { fullName, email, password };
}

async function bootstrapAdmin(env = process.env) {
  const input = validateBootstrapInput(env);
  const passwordHash = await bcrypt.hash(input.password, 12);
  const connection = await pool.getConnection();
  let lockAcquired = false;

  try {
    const [lockRows] = await connection.query(
      'SELECT GET_LOCK(?, 10) AS acquired',
      [BOOTSTRAP_LOCK]
    );

    lockAcquired = Number(lockRows[0]?.acquired) === 1;
    if (!lockAcquired) {
      throw new Error('Could not acquire the administrator bootstrap lock. Try again once other database setup work has finished.');
    }

    await connection.beginTransaction();

    try {
      const [admins] = await connection.query(
        "SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1 FOR UPDATE"
      );

      if (admins.length) {
        throw new Error('An administrator account already exists. Bootstrap is one-time and will not create another admin.');
      }

      const [result] = await connection.execute(
        `INSERT INTO users (full_name, email, password_hash, role, is_active)
         VALUES (?, ?, ?, 'ADMIN', TRUE)`,
        [input.fullName, input.email, passwordHash]
      );

      await connection.commit();
      return { id: result.insertId, email: input.email };
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  } finally {
    if (lockAcquired) {
      try {
        await connection.query('SELECT RELEASE_LOCK(?)', [BOOTSTRAP_LOCK]);
      } catch (error) {
        // The connection is still released below; MySQL also releases named
        // locks automatically when the connection closes.
      }
    }
    connection.release();
  }
}

if (require.main === module) {
  bootstrapAdmin()
    .then(({ id, email }) => {
      console.log('Initial administrator created successfully.');
      console.log('Admin ID: ' + id);
      console.log('Admin email: ' + email);
      console.log('Sign in, then create staff accounts and assign them to counters.');
    })
    .catch((error) => {
      console.error('Unable to bootstrap initial administrator:', error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}

module.exports = { bootstrapAdmin, validateBootstrapInput };
