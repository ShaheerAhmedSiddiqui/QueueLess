
const { pool } = require('../../config/database');

class AdminActivityLog {
  static async create({
    adminUserId,
    action,
    entityType,
    entityId = null,
    details = null
  }) {
    const sql = `
      INSERT INTO admin_activity_logs
      (admin_user_id, action, entity_type, entity_id, details)
      VALUES (?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(sql, [
      adminUserId,
      action,
      entityType,
      entityId,
      details
    ]);

    return result;
  }

  static async getRecent(limit = 50) {
    const sql = `
      SELECT
        id,
        admin_user_id,
        action,
        entity_type,
        entity_id,
        details,
        created_at
      FROM admin_activity_logs
      ORDER BY created_at DESC
      LIMIT ?
    `;

    const [rows] = await pool.query(sql, [limit]);
    return rows;
  }
}

module.exports = AdminActivityLog;
