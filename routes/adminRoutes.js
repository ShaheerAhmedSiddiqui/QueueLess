const express = require('express');

const adminAccess = require('../middleware/adminAccess');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const requireActiveAccount = require('../middleware/activeAccount');

const adminController = require('../controllers/adminController');
const adminCounterController = require('../controllers/adminCounterController');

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
const api = express.Router();

api.use(requireAuth, requireActiveAccount, requireRole('ADMIN'));

api.get('/users', listUsers);
api.post('/users/staff', createStaff);
api.patch('/users/:id/status', changeUserStatus);
api.patch('/users/:id/counter', reassignStaff);

api.get('/services', listServices);
api.post('/services', createService);
api.put('/services/:id', editService);
api.patch('/services/:id/status', changeServiceStatus);

api.get('/counters', adminCounterController.listCounters);
api.post('/counters', adminCounterController.createCounter);
api.patch('/counters/:id/status', adminCounterController.changeCounterStatus);
api.put('/counters/:id', adminCounterController.editCounter);

api.get('/queues', listQueues);
api.get('/queues/:id', showQueueDetails);

api.get('/reports/summary', getQueueSummary);
api.get('/reports/daily', getDailyReport);
api.get('/reports/services', getServiceReport);

router.use('/api', api);

// Server-rendered administration pages.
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
