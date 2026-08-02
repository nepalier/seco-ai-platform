-- Idempotent, non-secret production reference data.
USE `seco_ai`;
START TRANSACTION;

INSERT INTO roles (name,slug) VALUES
  ('Administrator','administrator'),
  ('Manager','manager'),
  ('Support','support'),
  ('Customer','customer')
ON DUPLICATE KEY UPDATE name=VALUES(name),updated_at=CURRENT_TIMESTAMP;

INSERT INTO knowledge_categories (name,slug,sort_order,is_active) VALUES
  ('General','general',10,1),
  ('Services','services',20,1),
  ('Policies','policies',30,1),
  ('Frequently Asked Questions','faq',40,1)
ON DUPLICATE KEY UPDATE name=VALUES(name),sort_order=VALUES(sort_order),is_active=VALUES(is_active),updated_at=CURRENT_TIMESTAMP;

COMMIT;

-- No production user is seeded with a shared password. Provision the first
-- administrator with a unique bcrypt password through a secure deployment task.
