const AdminUser = require('../models/models/AdminUser');
const bcrypt = require('bcrypt');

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

async function createStaff(req, res, next) {
    try {
        const { fullName, email, password, serviceId } = req.body;

        if (!fullName?.trim() || !email?.trim() || !password || !serviceId) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 8 characters'
            });
        }

        const parsedServiceId = Number(serviceId);

        if (!Number.isInteger(parsedServiceId) || parsedServiceId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid service ID'
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const staffId = await AdminUser.createStaff({
            fullName: fullName.trim(),
            email: email.trim().toLowerCase(),
            passwordHash,
            serviceId: parsedServiceId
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

        next(error);
    }
}

// Reassign staff member to another service
async function reassignStaff(req, res, next) {
    try {
        const staffId = Number(req.params.id);
        const serviceId = Number(req.body.serviceId);

        if (!Number.isInteger(staffId) || staffId <= 0 ||
            !Number.isInteger(serviceId) || serviceId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid staff ID or service ID'
            });
        }

        await AdminUser.reassignStaffService(staffId, serviceId);

        return res.json({
            success: true,
            message: 'Staff service reassigned successfully'
        });
    } catch (error) {
        if (error.message === 'Active staff account not found') {
            return res.status(404).json({
                success: false,
                message: error.message
            });
        }

        if (error.message === 'No active counter found for this service') {
            return res.status(400).json({
                success: false,
                message: error.message
            });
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