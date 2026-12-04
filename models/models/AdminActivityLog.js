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
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50));
    const [rows] = await pool.query(
      `SELECT
        log.id,
        log.admin_user_id,
        log.action,
        log.entity_type,
        log.entity_id,
        log.details,
        log.created_at,
        admin.full_name AS admin_name
       FROM admin_activity_logs log
       LEFT JOIN users admin ON admin.id = log.admin_user_id
       ORDER BY log.created_at DESC
       LIMIT ?`,
      [safeLimit]
    );

    return rows;
  }
}

module.exports = AdminActivityLog;
