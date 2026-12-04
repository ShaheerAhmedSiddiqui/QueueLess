
const AdminQueue = require('../models/models/AdminQueue');

// Get all queues with optional status filter
async function listQueues(req, res, next) {
    try {
        const status = String(req.query.status || 'ALL').toUpperCase();

        const queues = await AdminQueue.getAllQueues(status);

        return res.json({
            success: true,
            count: queues.length,
            queues
        });
    } catch (error) {
        if (error.message === 'Invalid queue status') {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
}

// Get details of a specific queue
async function showQueueDetails(req, res, next) {
    try {
        const queueId = Number(req.params.id);

        if (!Number.isInteger(queueId) || queueId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid queue ID'
            });
        }

        const queue = await AdminQueue.getQueueById(queueId);

        if (!queue) {
            return res.status(404).json({
                success: false,
                message: 'Queue token not found'
            });
        }

        return res.json({
            success: true,
            queue
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    listQueues,
    showQueueDetails
};
