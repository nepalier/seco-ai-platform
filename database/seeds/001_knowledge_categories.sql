INSERT INTO knowledge_categories(name,slug,sort_order,is_active) VALUES
('Company','company',10,1),('FAQ','faq',20,1),('Services','services',30,1),('Projects','projects',40,1),('Team','team',50,1),('Products','products',60,1),('Policies','policies',70,1),('Careers','careers',80,1),('Contact','contact',90,1),('Training','training',100,1),('Tender Experience','tender-experience',110,1),('Case Studies','case-studies',120,1)
ON DUPLICATE KEY UPDATE name=VALUES(name),sort_order=VALUES(sort_order),is_active=VALUES(is_active),updated_at=CURRENT_TIMESTAMP;
