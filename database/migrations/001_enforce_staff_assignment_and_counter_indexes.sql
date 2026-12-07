-- Existing installations only: run this once after taking a database backup.
-- Preserve the Workbench/session Safe Update setting around the cleanup UPDATE.
SET @previous_sql_safe_updates = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

-- If legacy data contains multiple active assignments for one staff account,
-- keep the latest assignment (highest id) and deactivate the older rows first.
UPDATE staff_assignments AS current_assignment
JOIN (
  SELECT staff_id, MAX(id) AS keep_id
  FROM staff_assignments
  WHERE is_active = 1
  GROUP BY staff_id
  HAVING COUNT(*) > 1
) AS duplicates ON duplicates.staff_id = current_assignment.staff_id
SET current_assignment.is_active = 0
WHERE current_assignment.is_active = 1
  AND current_assignment.id <> duplicates.keep_id;

SET SQL_SAFE_UPDATES = @previous_sql_safe_updates;

ALTER TABLE staff_assignments
  ADD COLUMN active_staff_id BIGINT UNSIGNED
    GENERATED ALWAYS AS (CASE WHEN is_active = 1 THEN staff_id ELSE NULL END) STORED,
  ADD UNIQUE KEY uq_one_active_assignment_per_staff (active_staff_id);

ALTER TABLE queue_tokens
  ADD INDEX idx_queue_counter_status (counter_id, status);

-- Ensure each university service has an open counter for future staff provisioning.
INSERT INTO counters (service_id, name)
SELECT s.id, 'Counter 01'
FROM services s
WHERE NOT EXISTS (
  SELECT 1 FROM counters c WHERE c.service_id = s.id
);
