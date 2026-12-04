const AdminActivityLog = require('../models/models/AdminActivityLog');

async function recordAdminActivity(req, {
  action,
  entityType,
  entityId = null,
  details = null
}) {
  const adminUserId = req.session?.user?.id;
  if (!adminUserId) return;

  try {
    await AdminActivityLog.create({
      adminUserId,
      action,
      entityType,
      entityId,
      details: details ? String(details).slice(0, 500) : null
    });
  } catch (error) {
    // Audit-log failure must not undo an already successful admin operation.
    console.error('Unable to record admin activity:', error.message);
  }
}

module.exports = { recordAdminActivity };
