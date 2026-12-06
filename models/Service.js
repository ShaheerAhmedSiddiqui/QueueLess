const { pool } = require('../config/database');
const { isServiceAcceptingRequests } = require('../services/serviceAvailability');

const serviceIcons = {
  SA: 'bi-people',
  FEE: 'bi-wallet2',
  ADM: 'bi-mortarboard',
  EX: 'bi-journal-check',
  IT: 'bi-pc-display',
  DV: 'bi-file-earmark-check'
};

const STAFFED_COUNTER_COUNT = `(
  SELECT COUNT(DISTINCT c.id)
  FROM counters c
  JOIN staff_assignments sa ON sa.counter_id = c.id AND sa.is_active = 1
  JOIN users staff ON staff.id = sa.staff_id
    AND staff.role = 'STAFF' AND staff.is_active = 1
  WHERE c.service_id = s.id AND c.is_open = 1
)`;

async function getAllServices() {
  const [rows] = await pool.query(
    `
      SELECT
        s.id,
        s.name,
        s.code,
        s.description,
        s.is_active,
        ${STAFFED_COUNTER_COUNT} AS active_counters,
        (
          SELECT COUNT(*)
          FROM queue_tokens q
          WHERE q.service_id = s.id AND q.status = 'WAITING'
        ) AS queue
      FROM services s
      ORDER BY s.id ASC
    `
  );

  return rows.map(service => {
    const activeCounters = Number(service.active_counters || 0);
    return {
      ...service,
      is_active: Boolean(service.is_active),
      active_counters: activeCounters,
      available: isServiceAcceptingRequests(service.is_active, activeCounters),
      icon: serviceIcons[service.code] || 'bi-building',
      queue: Number(service.queue || 0),
      wait: null
    };
  });
}

async function getServiceById(id) {
  const [rows] = await pool.query(
    `
      SELECT
        s.id, s.name, s.code, s.description, s.is_active,
        ${STAFFED_COUNTER_COUNT} AS active_counters
      FROM services s
      WHERE s.id = ?
    `,
    [id]
  );

  if (!rows.length) return null;
  const service = rows[0];
  const activeCounters = Number(service.active_counters || 0);
  return {
    ...service,
    is_active: Boolean(service.is_active),
    active_counters: activeCounters,
    available: isServiceAcceptingRequests(service.is_active, activeCounters)
  };
}

module.exports = { getAllServices, getServiceById };
