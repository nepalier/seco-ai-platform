CREATE TABLE IF NOT EXISTS knowledge_categories (
 id SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,name VARCHAR(80) NOT NULL,slug VARCHAR(80) NOT NULL,sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,is_active TINYINT(1) NOT NULL DEFAULT 1,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(id),UNIQUE KEY uq_knowledge_category_name(name),UNIQUE KEY uq_knowledge_category_slug(slug),KEY idx_knowledge_category_active(is_active,sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS knowledge_documents (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,category_id SMALLINT UNSIGNED NOT NULL,original_name VARCHAR(255) NOT NULL,stored_name VARCHAR(255) NOT NULL,storage_path VARCHAR(500) NOT NULL,mime_type VARCHAR(150) NOT NULL,extension VARCHAR(10) NOT NULL,file_size BIGINT UNSIGNED NOT NULL,file_hash CHAR(64) NULL,chunk_count INT UNSIGNED NOT NULL DEFAULT 0,status ENUM('processing','ready','failed','archived') NOT NULL DEFAULT 'processing',uploaded_by BIGINT UNSIGNED NULL,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(id),UNIQUE KEY uq_knowledge_stored_name(stored_name),UNIQUE KEY uq_knowledge_file_hash(file_hash),KEY idx_knowledge_document_category_status(category_id,status),KEY idx_knowledge_document_created(created_at),CONSTRAINT fk_knowledge_document_category FOREIGN KEY(category_id) REFERENCES knowledge_categories(id) ON UPDATE CASCADE ON DELETE RESTRICT,CONSTRAINT fk_knowledge_document_user FOREIGN KEY(uploaded_by) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS knowledge_chunks (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,document_id BIGINT UNSIGNED NOT NULL,chunk_index INT UNSIGNED NOT NULL,title VARCHAR(500) NULL,content MEDIUMTEXT NOT NULL,keywords TEXT NULL,character_count INT UNSIGNED NOT NULL,token_count INT UNSIGNED NULL,is_active TINYINT(1) NOT NULL DEFAULT 1,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(id),UNIQUE KEY uq_knowledge_chunk_position(document_id,chunk_index),KEY idx_knowledge_chunk_document_active(document_id,is_active),FULLTEXT KEY ftx_knowledge_chunk(title,content,keywords),CONSTRAINT fk_knowledge_chunk_document FOREIGN KEY(document_id) REFERENCES knowledge_documents(id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
