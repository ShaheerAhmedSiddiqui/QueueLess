
const Admin = require('../models/models/Admin');

// Display admin dashboard
async function getDashboard(req, res, next) {
    try {
        const stats = await Admin.getDashboardStats();

        return res.render('admin/dashboard', {
            title: 'Admin Dashboard',
            stats
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    getDashboard
};
