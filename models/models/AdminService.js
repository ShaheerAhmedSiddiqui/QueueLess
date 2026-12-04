
const { pool } = require('../../config/database');

// Get all services
async function getAllServices() {
    const [rows] = await pool.query(`
        SELECT
            id,
            name,
            code,
            description,
            is_active,
            created_at
        FROM services
        ORDER BY id DESC
    `);

    return rows.map(service => ({
        ...service,
        is_active: Boolean(service.is_active)
    }));
}

// Create a new service
async function createService({ name, code, description }) {
    const [result] = await pool.query(
        `INSERT INTO services (name, code, description)
         VALUES (?, ?, ?)`,
        [name, code, description || null]
    );

    return result.insertId;
}

// Update service details
async function updateService(id, { name, code, description }) {
    const [result] = await pool.query(
        `UPDATE services
         SET name = ?, code = ?, description = ?
         WHERE id = ?`,
        [name, code, description || null, id]
    );

    return result.affectedRows > 0;
}

// Activate or deactivate service
async function updateServiceStatus(id, isActive) {
    const [result] = await pool.query(
        `UPDATE services
         SET is_active = ?
         WHERE id = ?`,
        [isActive ? 1 : 0, id]
    );

    return result.affectedRows > 0;
}

module.exports = {
    getAllServices,
    createService,
    updateService,
    updateServiceStatus
};
