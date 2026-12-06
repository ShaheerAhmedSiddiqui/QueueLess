const express = require('express');

const staffAccess = require('../middleware/staffAccess');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const requireActiveAccount = require('../middleware/activeAccount');
const staffController = require('../controllers/staffController');

const router = express.Router();
const api = express.Router();

api.use(requireAuth, requireActiveAccount, requireRole('STAFF'));
api.get('/dashboard', staffController.dashboardApi);
api.get('/queues', staffController.listQueuesApi);
api.patch('/queues/:id/status', staffController.updateQueueStatusApi);

router.use('/api', api);

// Server-rendered staff pages.
router.use(staffAccess);
router.get('/dashboard', staffController.dashboardPage);
router.get('/queue-management', staffController.queueManagementPage);
router.get('/queue-history', staffController.queueHistoryPage);
router.get('/profile', staffController.profilePage);

module.exports = router;
