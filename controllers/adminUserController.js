const AdminUser = require('../models/models/AdminUser');
const bcrypt = require('bcrypt');
const { recordAdminActivity } = require('../services/adminAuditService');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function listUsers(req, res, next) {
  try {
    const role = String(req.query.role || 'ALL').toUpperCase();
    const search = String(req.query.search || '');
    const users = await AdminUser.getUsers(role, search);

    return res.json({ success: true, count: users.length, users });
  } catch (error) {
    if (error.message === 'Invalid user role') {
      return res.status(400).json({ success: false, message: error.message });
    }
    next(error);
  }
}

async function changeUserStatus(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const { isActive } = req.body;

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive must be true or false' });
    }

    const updated = await AdminUser.updateUserStatus(userId, isActive);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Student or staff user not found' });
    }

    await recordAdminActivity(req, {
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'USER',
      entityId: userId,
      details: 'Account status changed to ' + (isActive ? 'active' : 'inactive')
    });

    return res.json({
      success: true,
      message: 'User ' + (isActive ? 'activated' : 'deactivated') + ' successfully'
    });
  } catch (error) {
    next(error);
  }
}

async function createStaff(req, res, next) {
  try {
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const serviceId = Number(req.body.serviceId);

    if (!fullName || !email || !password || !req.body.serviceId) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }
    if (fullName.length > 120 || email.length > 190) {
      return res.status(400).json({ success: false, message: 'Name or email exceeds the allowed length' });
    }
    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    }
    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid service ID' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const staffId = await AdminUser.createStaff({
      fullName,
      email,
      passwordHash,
      serviceId
    });

    await recordAdminActivity(req, {
      action: 'STAFF_CREATED',
      entityType: 'USER',
      entityId: staffId,
      details: 'Staff account created and assigned to service ' + serviceId
    });

    return res.status(201).json({
      success: true,
      message: 'Staff created and assigned successfully',
      staffId
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'Email already exists or assignment already exists'
      });
    }
    if (error.message === 'No active counter found for this service') {
      return res.status(400).json({ success: false, message: error.message });
    }
    next(error);
  }
}

async function reassignStaff(req, res, next) {
  try {
    const staffId = Number(req.params.id);
    const counterId = Number(req.body.counterId);

    if (!Number.isInteger(staffId) || staffId <= 0 ||
        !Number.isInteger(counterId) || counterId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid staff ID or counter ID.'
      });
    }

    await AdminUser.reassignStaffCounter(staffId, counterId);

    await recordAdminActivity(req, {
      action: 'STAFF_REASSIGNED',
      entityType: 'USER',
      entityId: staffId,
      details: 'Staff member assigned to counter ' + counterId
    });

    return res.json({
      success: true,
      message: 'Staff counter assignment updated successfully.'
    });
  } catch (error) {
    if (error.message === 'Active staff account not found') {
      return res.status(404).json({ success: false, message: error.message });
    }
    if (error.message === 'Open counter with active service not found') {
      return res.status(400).json({ success: false, message: error.message });
    }
    if (error.message === 'Cannot assign staff to a counter while a token is called or being served.' ||
        error.message === 'Finish the staff member current service before reassigning.') {
      return res.status(409).json({ success: false, message: error.message });
    }
    next(error);
  }
}
module.exports = {
  listUsers,
  changeUserStatus,
  createStaff,
  reassignStaff
};
