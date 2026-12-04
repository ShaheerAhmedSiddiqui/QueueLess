
const AdminReport = require('../models/models/AdminReport');

// Overall queue summary
async function getQueueSummary(req, res, next) {
    try {
        const summary = await AdminReport.getQueueSummary();

        return res.json({
            success: true,
            summary
        });
    } catch (error) {
        next(error);
    }
}

// Daily queue report
async function getDailyReport(req, res, next) {
    try {
        const report = await AdminReport.getDailyQueueReport();

        return res.json({
            success: true,
            count: report.length,
            report
        });
    } catch (error) {
        next(error);
    }
}

// Service-wise queue report
async function getServiceReport(req, res, next) {
    try {
        const report = await AdminReport.getServiceQueueReport();

        return res.json({
            success: true,
            count: report.length,
            report
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    getQueueSummary,
    getDailyReport,
    getServiceReport
};
