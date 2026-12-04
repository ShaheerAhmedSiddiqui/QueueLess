
const express = require('express');

const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const { getDashboard } = require('../controllers/adminController');

const {
    listUsers,
    changeUserStatus,
    createStaff,
    reassignStaff
} = require('../controllers/adminUserController');

const {
    listServices,
    createService,
    editService,
    changeServiceStatus
} = require('../controllers/adminServiceController');

const {
    listQueues,
    showQueueDetails
} = require('../controllers/adminQueueController');

const {
    getQueueSummary,
    getDailyReport,
    getServiceReport
} = require('../controllers/adminReportController');

const router = express.Router();

// Admin authentication and authorization
router.use(requireAuth, requireRole('ADMIN'));

// Dashboard
router.get('/dashboard', getDashboard);

// User Management
router.get('/users', listUsers);
router.post('/users/staff', createStaff);
router.patch('/users/:id/status', changeUserStatus);
router.patch('/users/:id/service', reassignStaff);

// Services Management
router.get('/services', listServices);
router.post('/services', createService);
router.put('/services/:id', editService);
router.patch('/services/:id/status', changeServiceStatus);

// Queue Management
router.get('/queues', listQueues);
router.get('/queues/:id', showQueueDetails);

// Reports & Analytics
router.get('/reports/summary', getQueueSummary);
router.get('/reports/daily', getDailyReport);
router.get('/reports/services', getServiceReport);
const express = require('express');
const adminAccess = require('../middleware/adminAccess');
const adminController = require('../controllers/adminController');


router.use(adminAccess);

router.get('/dashboard', adminController.dashboard);
router.get('/users', adminController.users);
router.get('/services', adminController.services);
router.get('/counters', adminController.counters);
router.get('/staff-assignments', adminController.staffAssignments);
router.get('/queue-monitor', adminController.queueMonitor);
router.get('/reports', adminController.reports);
router.get('/settings', adminController.settings);

module.exports = router;
