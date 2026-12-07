require('dotenv').config();

const mysql = require('mysql2/promise');

const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
const requiredProductionValues = [
  'DB_HOST',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME'
];

if (isProduction) {
  const missing = requiredProductionValues.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(
      'Missing required production database environment variables: ' +
      missing.join(', ')
    );
  }
}

const dbPort = Number(process.env.DB_PORT || (isProduction ? 3306 : 3307));
const connectionLimit = Number(
  process.env.DB_CONNECTION_LIMIT || (isProduction ? 3 : 10)
);
const connectTimeout = Number(process.env.DB_CONNECT_TIMEOUT_MS || 10000);

if (!Number.isInteger(dbPort) || dbPort < 1 || dbPort > 65535) {
  throw new Error('DB_PORT must be a valid TCP port number.');
}

if (!Number.isInteger(connectionLimit) || connectionLimit < 1) {
  throw new Error('DB_CONNECTION_LIMIT must be a positive integer.');
}

if (!Number.isInteger(connectTimeout) || connectTimeout < 1000) {
  throw new Error('DB_CONNECT_TIMEOUT_MS must be an integer of at least 1000.');
}

const ssl = process.env.DB_SSL === 'true'
  ? {
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
      ...(process.env.DB_SSL_CA
        ? { ca: process.env.DB_SSL_CA.replace(/\\n/g, '\n') }
        : {})
    }
  : undefined;

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: dbPort,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'queueless_db',
  waitForConnections: true,
  connectionLimit,
  maxIdle: connectionLimit,
  idleTimeout: 60000,
  connectTimeout,
  queueLimit: 0,
  enableKeepAlive: true,
  ...(ssl ? { ssl } : {})
});

async function testConnection() {
  const connection = await pool.getConnection();

  try {
    await connection.ping();
    return true;
  } finally {
    connection.release();
  }
}

module.exports = { pool, testConnection };
