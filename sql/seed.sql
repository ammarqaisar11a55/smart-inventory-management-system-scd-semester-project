-- =====================================================================
-- seed.sql - Sample data for the Smart Inventory Management System
--
-- Run AFTER schema.sql. Safe to re-run: it empties the tables first.
-- Login afterwards with:  admin@inventory.com / admin123
--
-- 12 months of sales history (stock_movements) is added separately by:
--     python ml/generate_data.py
-- =====================================================================
USE inventory_db;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE alerts;
TRUNCATE TABLE stock_movements;
TRUNCATE TABLE products;
TRUNCATE TABLE suppliers;
TRUNCATE TABLE categories;
TRUNCATE TABLE users;
TRUNCATE TABLE shops;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------- shops
-- The demo shop. Every account created on the sign-up page gets its own shop.
INSERT INTO shops (id, name) VALUES (1, 'Demo Mart Lahore');

-- ---------------------------------------------------------------- users
-- Password is "admin123", stored as a bcrypt hash (never as plain text).
INSERT INTO users (id, shop_id, name, email, password_hash, role) VALUES
(1, 1, 'System Admin', 'admin@inventory.com',
 '$2b$12$JlFaMxIRZBI901O4xh7BruPp4IIH3k.fIC8kb8Pi2Bq2yCyjP1BXi', 'admin');

-- ---------------------------------------------------------------- categories
INSERT INTO categories (id, shop_id, name, description) VALUES
(1, 1, 'Grocery',       'Rice, flour, sugar, cooking oil and pulses'),
(2, 1, 'Beverages',     'Water, soft drinks, juices and tea'),
(3, 1, 'Electronics',   'Small electronics and accessories'),
(4, 1, 'Stationery',    'Paper, pens, notebooks and school supplies'),
(5, 1, 'Personal Care', 'Soap, shampoo, toothpaste and hygiene products');

-- ---------------------------------------------------------------- suppliers
INSERT INTO suppliers (id, shop_id, name, contact_person, phone, email, address) VALUES
(1, 1, 'Al-Noor Traders',             'Muhammad Usman', '0300-4123456', 'orders@alnoortraders.pk',  'Shop 12, Shah Alam Market, Lahore'),
(2, 1, 'Punjab Beverage Distributors','Ayesha Khan',    '0321-7654321', 'sales@punjabbev.pk',       '45-B, Industrial Estate, Kot Lakhpat, Lahore'),
(3, 1, 'Hafeez Electronics',          'Bilal Hafeez',   '0333-9876543', 'info@hafeezelectronics.pk','Shop 7, Hall Road, Lahore'),
(4, 1, 'Gulberg Wholesale Mart',      'Sana Malik',     '0345-1122334', 'contact@gulbergmart.pk',   'Main Market, Gulberg II, Lahore');

-- ---------------------------------------------------------------- products
-- Prices are in PKR. Rows marked "LOW" start at or below their reorder level
-- so the low-stock alerts are visible straight away.
INSERT INTO products (id, shop_id, sku, name, category_id, supplier_id, cost_price, sale_price, quantity, reorder_level) VALUES
( 1, 1, 'GRO-001', 'Basmati Rice 5kg',             1, 1, 1650.00, 1950.00,  60, 20),
( 2, 1, 'GRO-002', 'Sugar 1kg',                    1, 1,  140.00,  165.00,  15, 40),  -- LOW
( 3, 1, 'GRO-003', 'Cooking Oil 1L Pouch',         1, 1,  520.00,  595.00,  80, 25),
( 4, 1, 'GRO-004', 'Wheat Flour (Atta) 10kg',      1, 1, 1150.00, 1320.00,   8, 15),  -- LOW
( 5, 1, 'GRO-005', 'Red Lentils (Masoor) 1kg',     1, 1,  300.00,  360.00,  45, 20),
( 6, 1, 'BEV-001', 'Mineral Water 1.5L',           2, 2,   70.00,   90.00, 150, 50),
( 7, 1, 'BEV-002', 'Cola 1.5L',                    2, 2,  150.00,  190.00,  30, 40),  -- LOW
( 8, 1, 'BEV-003', 'Mango Juice 1L',               2, 2,  220.00,  270.00,  55, 20),
( 9, 1, 'BEV-004', 'Green Tea 25 Bags',            2, 2,  280.00,  350.00,   0, 10),  -- OUT OF STOCK
(10, 1, 'BEV-005', 'Black Tea 950g',               2, 2, 1400.00, 1650.00,  35, 15),
(11, 1, 'ELE-001', 'LED Bulb 12W',                 3, 3,  260.00,  350.00,  90, 20),
(12, 1, 'ELE-002', 'Extension Board 4-Way',        3, 3,  850.00, 1150.00,  25,  8),
(13, 1, 'ELE-003', 'USB-C Charger 25W',            3, 3, 1600.00, 2200.00,  12,  5),
(14, 1, 'ELE-004', 'Wireless Mouse',               3, 3, 1100.00, 1500.00,   3,  5),  -- LOW
(15, 1, 'ELE-005', 'Power Bank 10000mAh',          3, 3, 3200.00, 4200.00,  18,  5),
(16, 1, 'STA-001', 'A4 Paper Ream 500 Sheets',     4, 4, 1350.00, 1600.00,  40, 15),
(17, 1, 'STA-002', 'Ball Pens (Box of 10)',        4, 4,  180.00,  250.00,  70, 25),
(18, 1, 'STA-003', 'Spiral Notebook 200 Pages',    4, 4,  220.00,  300.00,  10, 20),  -- LOW
(19, 1, 'STA-004', 'Highlighter Set (4 Colours)',  4, 4,  280.00,  380.00,  25, 10),
(20, 1, 'STA-005', 'Geometry Box',                 4, 4,  380.00,  520.00,  14,  8),
(21, 1, 'PC-001',  'Bath Soap 120g',               5, 4,   95.00,  130.00, 120, 40),
(22, 1, 'PC-002',  'Shampoo 360ml',                5, 4,  620.00,  780.00,  33, 15),
(23, 1, 'PC-003',  'Toothpaste 150g',              5, 4,  260.00,  330.00,   5, 25),  -- LOW
(24, 1, 'PC-004',  'Hand Sanitizer 500ml',         5, 4,  420.00,  550.00,  28, 10),
(25, 1, 'PC-005',  'Hand Wash Refill 450ml',       5, 4,  250.00,  330.00,  40, 12);

-- ---------------------------------------------------------------- alerts
-- Create one unread alert for every product that is already low on stock
-- (the same rule the API's alert service uses).
INSERT INTO alerts (product_id, message, is_read)
SELECT id,
       CASE WHEN quantity = 0
            THEN CONCAT(name, ' (', sku, ') is OUT OF STOCK. Reorder level is ', reorder_level, '.')
            ELSE CONCAT(name, ' (', sku, ') is low on stock: ', quantity, ' left, reorder level is ', reorder_level, '.')
       END,
       FALSE
FROM products
WHERE quantity <= reorder_level;
