const AdminService = require('../models/models/AdminService');
const { recordAdminActivity } = require('../services/adminAuditService');

function validateServiceInput({ name, code, description }) {
  if (typeof name !== 'string' || !name.trim() ||
      typeof code !== 'string' || !code.trim()) {
    return 'Service name and code are required';
  }
  if (name.trim().length > 120 || code.trim().length > 12) {
    return 'Service name is limited to 120 characters and code to 12 characters';
  }
  if (description != null && (typeof description !== 'string' || description.length > 500)) {
    return 'Description cannot exceed 500 characters';
  }
  return null;
}

async function listServices(req, res, next) {
  try {
    const services = await AdminService.getAllServices();
    return res.json({ success: true, count: services.length, services });
  } catch (error) {
    next(error);
  }
}

async function createService(req, res, next) {
  try {
    const { name, code, description } = req.body;
    const validationError = validateServiceInput({ name, code, description });
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const serviceId = await AdminService.createService({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: typeof description === 'string' ? description.trim() : null
    });

    await recordAdminActivity(req, {
      action: 'SERVICE_CREATED',
      entityType: 'SERVICE',
      entityId: serviceId,
      details: 'Created service ' + name.trim()
    });

    return res.status(201).json({ success: true, message: 'Service created successfully', serviceId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Service name or code already exists' });
    }
    next(error);
  }
}

async function editService(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { name, code, description } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid service ID' });
    }

    const validationError = validateServiceInput({ name, code, description });
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const updated = await AdminService.updateService(id, {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: typeof description === 'string' ? description.trim() : null
    });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    await recordAdminActivity(req, {
      action: 'SERVICE_UPDATED',
      entityType: 'SERVICE',
      entityId: id,
      details: 'Updated service ' + name.trim()
    });

    return res.json({ success: true, message: 'Service updated successfully' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Service name or code already exists' });
    }
    next(error);
  }
}

async function changeServiceStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { isActive } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid service ID' });
    }
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive must be true or false' });
    }

    const updated = await AdminService.updateServiceStatus(id, isActive);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    await recordAdminActivity(req, {
      action: isActive ? 'SERVICE_ACTIVATED' : 'SERVICE_DEACTIVATED',
      entityType: 'SERVICE',
      entityId: id,
      details: 'Service status changed to ' + (isActive ? 'active' : 'inactive')
    });

    return res.json({
      success: true,
      message: 'Service ' + (isActive ? 'activated' : 'deactivated') + ' successfully'
    });
  } catch (error) {
    if (error.message === 'Cannot deactivate a service while active queue tokens remain.') {
      return res.status(409).json({ success: false, message: error.message });
    }
    next(error);
  }
}

module.exports = {
  listServices,
  createService,
  editService,
  changeServiceStatus
};
