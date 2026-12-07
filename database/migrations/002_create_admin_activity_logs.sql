-- Existing installations: run after migration 001 and after taking a database backup.
-- Safe to run if the table was already created manually; existing records are preserved.
CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_user_id BIGINT UNSIGNED NOT NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id BIGINT UNSIGNED NULL,
  details VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_logs_user
    FOREIGN KEY (admin_user_id) REFERENCES users(id),
  INDEX idx_admin_logs_user_date (admin_user_id, created_at),
  INDEX idx_admin_logs_entity (entity_type, entity_id)
);
