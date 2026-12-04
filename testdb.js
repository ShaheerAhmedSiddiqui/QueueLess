require('dotenv').config();

const { pool, testConnection } = require('./config/database');

async function checkDatabase() {
  try {
    await testConnection();
    const [rows] = await pool.query('SELECT 1 AS ok');
    console.log('Database connected:', rows[0].ok === 1);
  } catch (error) {
    console.error('Connection failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

checkDatabase();
