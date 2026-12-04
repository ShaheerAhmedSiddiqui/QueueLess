const Staff = require('../models/models/Staff');
const StaffQueue = require('../models/models/StaffQueue');

// Staff dashboard
async function dashboard(req, res, next) {
    try {
        const assignment = await Staff.getStaffAssignment(req.session.user.id);

        if (!assignment) {
            return res.status(403).json({
                success: false,
                message: 'No active service assignment found'
            });
        }

        const result = await StaffQueue.getServiceQueues(
            req.session.user.id,
            'ALL'
        );

        const counts = {
            waiting: 0,
            called: 0,
            serving: 0,
            completed: 0,
            skipped: 0
        };

        result.queues.forEach(queue => {
            const key = queue.status.toLowerCase();

            if (Object.prototype.hasOwnProperty.call(counts, key)) {
                counts[key]++;
            }
        });

        return res.json({
            success: true,
            staff: {
                id: req.session.user.id,
                name: req.session.user.name,
                service: assignment.service_name,
                counter: assignment.counter_name
            },
            counts
        });
    } catch (error) {
        next(error);
    }
}

// Get queues for the staff member's assigned service
async function listQueues(req, res, next) {
    try {
        const status = String(req.query.status || 'ALL').toUpperCase();

        const result = await StaffQueue.getServiceQueues(
            req.session.user.id,
            status
        );

        return res.json({
            success: true,
            service: result.assignment.service_name,
            count: result.queues.length,
            queues: result.queues
        });
    } catch (error) {
        if (error.message === 'Invalid queue status') {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        if (error.message === 'No active service assignment found') {
            return res.status(403).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
}

// Update queue status
async function updateQueueStatus(req, res, next) {
    try {
        const queueId = Number(req.params.id);
        const action = String(req.body.action || '').toUpperCase();

        if (!Number.isInteger(queueId) || queueId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid queue ID'
            });
        }

        const result = await StaffQueue.updateQueueStatus(
            req.session.user.id,
            queueId,
            action
        );

        return res.json({
            success: true,
            message: 'Queue status updated successfully',
            result
        });
    } catch (error) {
        if (error.message === 'Invalid queue action' ||
            error.message === 'This action is not allowed for the current queue status') {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        if (error.message === 'No active service assignment found' ||
            error.message === 'Queue token not found in your assigned service') {
            return res.status(403).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
}

module.exports = {
    dashboard,
    listQueues,
    updateQueueStatus
};