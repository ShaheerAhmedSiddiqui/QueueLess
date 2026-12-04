const express = require('express');
const staffAccess = require('../middleware/staffAccess');
const staffController = require('../controllers/staffController');

const router = express.Router();

router.use(staffAccess);

router.get('/dashboard', staffController.dashboard);
router.get('/queue-management', staffController.queueManagement);
router.get('/queue-history', staffController.queueHistory);
router.get('/profile', staffController.profile);

module.exports = router;
