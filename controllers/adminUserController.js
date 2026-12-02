
const AdminUser = require('../models/AdminUser');

// Get users with optional role filter and search
async function listUsers(req, res, next) {
    try {
        const role = String(req.query.role || 'ALL').toUpperCase();
        const search = String(req.query.search || '');

        const users = await AdminUser.getUsers(role, search);

        return res.json({
            success: true,
            count: users.length,
            users
        });
    } catch (error) {
        if (error.message === 'Invalid user role') {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
}

// Activate or deactivate a user
async function changeUserStatus(req, res, next) {
    try {
        const userId = Number(req.params.id);
        const { isActive } = req.body;

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user ID'
            });
        }

        if (typeof isActive !== 'boolean') {
            return res.status(400).json({
                success: false,
                message: 'isActive must be true or false'
            });
        }

        const updated = await AdminUser.updateUserStatus(userId, isActive);

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: 'Student or staff user not found'
            });
        }

        return res.json({
            success: true,
            message: `User ${isActive ? 'activated' : 'deactivated'} successfully`
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    listUsers,
    changeUserStatus
};
