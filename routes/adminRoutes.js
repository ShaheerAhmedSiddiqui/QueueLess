const express = require('express');
const adminAccess = require('../middleware/adminAccess');
const adminController = require('../controllers/adminController');

const router = express.Router();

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
