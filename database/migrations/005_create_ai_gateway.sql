CREATE TABLE IF NOT EXISTS ai_usage (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, conversation_id CHAR(36) NULL, provider VARCHAR(30) NOT NULL,
 model VARCHAR(100) NULL, prompt_tokens INT UNSIGNED NOT NULL DEFAULT 0, completion_tokens INT UNSIGNED NOT NULL DEFAULT 0,
 tokens INT UNSIGNED NOT NULL DEFAULT 0, cost DECIMAL(14,8) UNSIGNED NOT NULL DEFAULT 0, latency INT UNSIGNED NOT NULL DEFAULT 0,
 status ENUM('success','failed') NOT NULL, error_code VARCHAR(80) NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(id),KEY idx_ai_usage_conversation(conversation_id),KEY idx_ai_usage_provider_created(provider,created_at),
 CONSTRAINT fk_ai_usage_conversation FOREIGN KEY(conversation_id) REFERENCES chat_conversations(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ai_cache (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, question_hash CHAR(64) NOT NULL, answer TEXT NOT NULL, provider VARCHAR(30) NOT NULL,
 expires_at DATETIME NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(id),UNIQUE KEY uq_ai_cache_hash(question_hash),KEY idx_ai_cache_expiry(expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
