const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const {
    dashboard,
    listQueues,
    updateQueueStatus
} = require('../controllers/staffController');

// All staff routes require login and STAFF role
router.use(requireAuth, requireRole('STAFF'));

// Staff dashboard
router.get('/dashboard', dashboard);

// Assigned service queues
router.get('/queues', listQueues);

// Queue actions
router.patch('/queues/:id/status', updateQueueStatus);

module.exports = router;
const staffAccess = require('../middleware/staffAccess');
const staffController = require('../controllers/staffController');


router.use(staffAccess);

router.get('/dashboard', staffController.dashboard);
router.get('/queue-management', staffController.queueManagement);
router.get('/queue-history', staffController.queueHistory);
router.get('/profile', staffController.profile);

module.exports = router;
