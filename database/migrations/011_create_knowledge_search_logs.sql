-- SECO AI Platform: privacy-conscious knowledge search telemetry.
CREATE TABLE IF NOT EXISTS knowledge_search_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id SMALLINT UNSIGNED NULL,
  user_id BIGINT UNSIGNED NULL,
  query_text VARCHAR(500) NOT NULL,
  query_hash CHAR(64) NOT NULL,
  result_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  latency_ms INT UNSIGNED NOT NULL DEFAULT 0,
  source ENUM('widget', 'dashboard', 'api', 'system') NOT NULL DEFAULT 'api',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_knowledge_search_logs_hash_created (query_hash, created_at),
  KEY idx_knowledge_search_logs_category_created (category_id, created_at),
  KEY idx_knowledge_search_logs_user_created (user_id, created_at),
  KEY idx_knowledge_search_logs_created_at (created_at),
  CONSTRAINT fk_knowledge_search_logs_category
    FOREIGN KEY (category_id) REFERENCES knowledge_categories (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_knowledge_search_logs_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

