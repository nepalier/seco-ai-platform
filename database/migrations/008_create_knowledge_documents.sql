-- SECO AI Platform: private source-document metadata.
CREATE TABLE IF NOT EXISTS knowledge_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id SMALLINT UNSIGNED NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  storage_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(150) NOT NULL,
  extension VARCHAR(10) NOT NULL,
  file_size BIGINT UNSIGNED NOT NULL,
  file_hash CHAR(64) NULL,
  chunk_count INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('processing', 'ready', 'failed', 'archived') NOT NULL DEFAULT 'processing',
  uploaded_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_knowledge_documents_stored_name (stored_name),
  UNIQUE KEY uq_knowledge_documents_file_hash (file_hash),
  KEY idx_knowledge_documents_category_status (category_id, status),
  KEY idx_knowledge_documents_uploaded_by (uploaded_by),
  KEY idx_knowledge_documents_created_at (created_at),
  CONSTRAINT fk_knowledge_documents_category
    FOREIGN KEY (category_id) REFERENCES knowledge_categories (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_knowledge_documents_uploaded_by
    FOREIGN KEY (uploaded_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

