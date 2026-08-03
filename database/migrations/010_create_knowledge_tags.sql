-- SECO AI Platform: reusable knowledge classification tags.
CREATE TABLE IF NOT EXISTS knowledge_tags (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id SMALLINT UNSIGNED NULL,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_knowledge_tags_slug (slug),
  KEY idx_knowledge_tags_category_active (category_id, is_active),
  KEY idx_knowledge_tags_name (name),
  CONSTRAINT fk_knowledge_tags_category
    FOREIGN KEY (category_id) REFERENCES knowledge_categories (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

