const AdminCounter = require('../models/models/AdminCounter');
const { recordAdminActivity } = require('../services/adminAuditService');

async function listCounters(req, res, next) {
  try {
    const counters = await AdminCounter.getAllCounters();
    return res.json({ success: true, count: counters.length, counters });
  } catch (error) {
    next(error);
  }
}

async function createCounter(req, res, next) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const serviceId = Number(req.body.serviceId);

    if (!name || name.length > 80 ||
        !Number.isInteger(serviceId) || serviceId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'A counter name (maximum 80 characters) and valid service are required.'
      });
    }

    const counterId = await AdminCounter.createCounter({ name, serviceId });
    await recordAdminActivity(req, {
      action: 'COUNTER_CREATED',
      entityType: 'COUNTER',
      entityId: counterId,
      details: 'Created counter ' + name + ' for service ' + serviceId
    });

    return res.status(201).json({
      success: true,
      message: 'Counter created successfully.',
      counterId
    });
  } catch (error) {
    if (error.message === 'Active service not found') {
      return res.status(404).json({ success: false, message: error.message });
    }
    next(error);
  }
}

async function changeCounterStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { isOpen } = req.body;

    if (!Number.isInteger(id) || id <= 0 || typeof isOpen !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'A valid counter ID and boolean isOpen value are required.'
      });
    }

    const updated = await AdminCounter.updateCounterStatus(id, isOpen);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Counter not found.' });
    }

    await recordAdminActivity(req, {
      action: isOpen ? 'COUNTER_OPENED' : 'COUNTER_CLOSED',
      entityType: 'COUNTER',
      entityId: id,
      details: 'Counter ' + (isOpen ? 'opened' : 'closed')
    });

    return res.json({
      success: true,
      message: isOpen ? 'Counter opened successfully.' : 'Counter closed successfully.'
    });
  } catch (error) {
    if (error.message === 'Cannot close a counter while a token is called or being served.' ||
        error.message === 'Cannot close the last staffed counter while students are waiting.') {
      return res.status(409).json({ success: false, message: error.message });
    }
    next(error);
  }
}


async function editCounter(req, res, next) {
  try {
    const id = Number(req.params.id);
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const serviceId = Number(req.body.serviceId);

    if (!Number.isInteger(id) || id <= 0 || !name || name.length > 80 ||
        !Number.isInteger(serviceId) || serviceId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'A valid counter ID, name (maximum 80 characters), and service are required.'
      });
    }

    const updated = await AdminCounter.updateCounter(id, { name, serviceId });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Counter not found.' });
    }

    await recordAdminActivity(req, {
      action: 'COUNTER_UPDATED',
      entityType: 'COUNTER',
      entityId: id,
      details: 'Updated counter ' + name + ' for service ' + serviceId
    });

    return res.json({ success: true, message: 'Counter updated successfully.' });
  } catch (error) {
    if (error.message === 'Active service not found') {
      return res.status(404).json({ success: false, message: error.message });
    }
    if (error.message === 'Reassign staff before changing this counter service.' ||
        error.message === 'This counter has active queue tokens. Finish or move them before changing its service.') {
      return res.status(409).json({ success: false, message: error.message });
    }
    next(error);
  }
}

module.exports = {
  listCounters,
  createCounter,
  changeCounterStatus,
  editCounter
};
