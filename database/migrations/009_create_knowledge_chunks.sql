-- SECO AI Platform: searchable text chunks extracted from source documents.
CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  document_id BIGINT UNSIGNED NOT NULL,
  chunk_index INT UNSIGNED NOT NULL,
  title VARCHAR(500) NULL,
  content MEDIUMTEXT NOT NULL,
  keywords TEXT NULL,
  character_count INT UNSIGNED NOT NULL,
  token_count INT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_knowledge_chunks_document_position (document_id, chunk_index),
  KEY idx_knowledge_chunks_document_active (document_id, is_active),
  KEY idx_knowledge_chunks_created_at (created_at),
  FULLTEXT KEY ftx_knowledge_chunks_search (title, content, keywords),
  CONSTRAINT fk_knowledge_chunks_document
    FOREIGN KEY (document_id) REFERENCES knowledge_documents (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

