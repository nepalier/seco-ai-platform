INSERT INTO roles(name,slug,description) VALUES
('Administrator','administrator','Full platform access'),('Support','support','Customer support access'),
('Manager','manager','User and operational management'),('Customer','customer','Standard customer access')
ON DUPLICATE KEY UPDATE name=VALUES(name),description=VALUES(description);
