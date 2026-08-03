-- Idempotent seed data for supported SECO knowledge categories.
INSERT INTO knowledge_categories
  (name, slug, description, sort_order, is_active)
VALUES
  ('Company',  'company',  'Company profile, contacts, and general information.', 10, 1),
  ('FAQ',      'faq',      'Frequently asked questions and approved answers.',    20, 1),
  ('Projects', 'projects', 'Approved information about SECO projects.',           30, 1),
  ('Services', 'services', 'Services and professional capabilities.',             40, 1),
  ('Team', 'team', 'Approved team and professional profile information.', 50, 1),
  ('Products', 'products', 'Products and packaged solutions.', 60, 1),
  ('Policies', 'policies', 'Company policies, terms, and procedures.', 70, 1),
  ('Careers', 'careers', 'Career and employment information.', 80, 1),
  ('Contact', 'contact', 'Approved offices and contact channels.', 90, 1),
  ('Training', 'training', 'Training programs and learning services.', 100, 1),
  ('Tender Experience', 'tender-experience', 'Approved tender experience.', 110, 1),
  ('Case Studies', 'case-studies', 'Approved project case studies.', 120, 1)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  sort_order = VALUES(sort_order),
  is_active = VALUES(is_active),
  updated_at = CURRENT_TIMESTAMP;
