'use strict';

const session = require('express-session');

const DEFAULT_SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const TABLE_NAME = 'sessions';

/**
 * A small express-session store backed by the application's existing MySQL pool.
 *
 * New installations get the sessions table from database/schema.sql.
 * Existing installations must apply migration 003 before production traffic.
 * The table check is lazy and retries after a failure, so one temporary
 * database outage does not permanently poison a warm serverless instance.
 */
class MySQLSessionStore extends session.Store {
  constructor(pool) {
    super();

    if (!pool || typeof pool.execute !== 'function') {
      throw new TypeError('MySQLSessionStore requires a mysql2/promise pool.');
    }

    this.pool = pool;
    this.ready = null;
  }

  ensureReady() {
    if (!this.ready) {
      this.ready = Promise.resolve()
        .then(() => this.pool.execute(`SELECT session_id FROM ${TABLE_NAME} LIMIT 0`))
        .then(() => true)
        .catch((error) => {
          this.ready = null;

          const wrapped = new Error(
            'The MySQL sessions table is missing or unavailable. ' +
            'Apply database/migrations/003_create_sessions.sql to the deployment database. ' +
            'Original error: ' + error.message
          );
          wrapped.cause = error;
          throw wrapped;
        });
    }

    return this.ready;
  }

  _run(callback, operation) {
    const promise = this.ensureReady().then(operation);

    if (typeof callback === 'function') {
      promise.then(
        (result) => callback(null, result),
        (error) => callback(error)
      );
    }

    return promise;
  }

  get(sessionId, callback) {
    return this._run(callback, async () => {
      const [rows] = await this.pool.execute(
        `SELECT data
           FROM ${TABLE_NAME}
          WHERE session_id = ?
            AND expires > ?
          LIMIT 1`,
        [sessionId, Math.floor(Date.now() / 1000)]
      );

      if (!rows.length) return null;

      try {
        return JSON.parse(rows[0].data);
      } catch (error) {
        await this.pool.execute(
          `DELETE FROM ${TABLE_NAME} WHERE session_id = ?`,
          [sessionId]
        );
        return null;
      }
    });
  }

  set(sessionId, sessionData, callback) {
    return this._run(callback, async () => {
      const serialized = JSON.stringify(sessionData);
      const expires = getSessionExpiry(sessionData);

      await this.pool.execute(
        `INSERT INTO ${TABLE_NAME} (session_id, expires, data)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           expires = VALUES(expires),
           data = VALUES(data)`,
        [sessionId, expires, serialized]
      );
    });
  }

  destroy(sessionId, callback) {
    return this._run(callback, async () => {
      await this.pool.execute(
        `DELETE FROM ${TABLE_NAME} WHERE session_id = ?`,
        [sessionId]
      );
    });
  }

  touch(sessionId, sessionData, callback) {
    return this._run(callback, async () => {
      await this.pool.execute(
        `UPDATE ${TABLE_NAME}
            SET expires = ?
          WHERE session_id = ?`,
        [getSessionExpiry(sessionData), sessionId]
      );
    });
  }

  length(callback) {
    return this._run(callback, async () => {
      const [rows] = await this.pool.execute(
        `SELECT COUNT(*) AS count FROM ${TABLE_NAME} WHERE expires > ?`,
        [Math.floor(Date.now() / 1000)]
      );
      return Number(rows[0]?.count || 0);
    });
  }

  clear(callback) {
    return this._run(callback, async () => {
      await this.pool.execute(`DELETE FROM ${TABLE_NAME}`);
    });
  }
}

function getSessionExpiry(sessionData) {
  const cookie = sessionData?.cookie || {};

  if (cookie.expires) {
    const expiry = Math.floor(new Date(cookie.expires).getTime() / 1000);
    if (Number.isFinite(expiry)) return expiry;
  }

  const maxAge = Number(cookie.originalMaxAge ?? cookie.maxAge);
  const ttl = Number.isFinite(maxAge) && maxAge >= 0
    ? maxAge
    : DEFAULT_SESSION_TTL_MS;

  return Math.floor((Date.now() + ttl) / 1000);
}

module.exports = MySQLSessionStore;
module.exports.getSessionExpiry = getSessionExpiry;
