
const AdminService = require('../models/models/AdminService');

// Get all services
async function listServices(req, res, next) {
    try {
        const services = await AdminService.getAllServices();

        return res.json({
            success: true,
            count: services.length,
            services
        });
    } catch (error) {
        next(error);
    }
}

// Create service
async function createService(req, res, next) {
    try {
        const { name, code, description } = req.body;

        if (
            typeof name !== 'string' || !name.trim() ||
            typeof code !== 'string' || !code.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Service name and code are required'
            });
        }

        const serviceId = await AdminService.createService({
            name: name.trim(),
            code: code.trim().toUpperCase(),
            description: typeof description === 'string'
                ? description.trim()
                : null
        });

        return res.status(201).json({
            success: true,
            message: 'Service created successfully',
            serviceId
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Service name or code already exists'
            });
        }

        next(error);
    }
}

// Update service details
async function editService(req, res, next) {
    try {
        const id = Number(req.params.id);
        const { name, code, description } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid service ID'
            });
        }

        if (
            typeof name !== 'string' || !name.trim() ||
            typeof code !== 'string' || !code.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Service name and code are required'
            });
        }

        const updated = await AdminService.updateService(id, {
            name: name.trim(),
            code: code.trim().toUpperCase(),
            description: typeof description === 'string'
                ? description.trim()
                : null
        });

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: 'Service not found'
            });
        }

        return res.json({
            success: true,
            message: 'Service updated successfully'
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Service name or code already exists'
            });
        }

        next(error);
    }
}

// Activate or deactivate service
async function changeServiceStatus(req, res, next) {
    try {
        const id = Number(req.params.id);
        const { isActive } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid service ID'
            });
        }

        if (typeof isActive !== 'boolean') {
            return res.status(400).json({
                success: false,
                message: 'isActive must be true or false'
            });
        }

        const updated = await AdminService.updateServiceStatus(id, isActive);

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: 'Service not found'
            });
        }

        return res.json({
            success: true,
            message: `Service ${isActive ? 'activated' : 'deactivated'} successfully`
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    listServices,
    createService,
    editService,
    changeServiceStatus
};
