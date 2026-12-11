-- =====================================================================
-- migrate_to_shops.sql - upgrade an EXISTING inventory_db to multi-shop.
--
-- Only needed if you created the database before shops existed. It keeps
-- all your data: every existing row is moved into a "Demo Mart Lahore"
-- shop. A fresh install does not need this (schema.sql already has shops).
-- Run it once:  mysql -u root -p < sql/migrate_to_shops.sql
-- =====================================================================
USE inventory_db;

CREATE TABLE IF NOT EXISTS shops (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(150) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
INSERT INTO shops (id, name) VALUES (1, 'Demo Mart Lahore');

-- Every existing record belongs to the demo shop.
ALTER TABLE users      ADD COLUMN shop_id INT NOT NULL DEFAULT 1 AFTER id;
ALTER TABLE categories ADD COLUMN shop_id INT NOT NULL DEFAULT 1 AFTER id;
ALTER TABLE suppliers  ADD COLUMN shop_id INT NOT NULL DEFAULT 1 AFTER id;
ALTER TABLE products   ADD COLUMN shop_id INT NOT NULL DEFAULT 1 AFTER id;

-- New rows must always say which shop they belong to.
ALTER TABLE users      ALTER COLUMN shop_id DROP DEFAULT;
ALTER TABLE categories ALTER COLUMN shop_id DROP DEFAULT;
ALTER TABLE suppliers  ALTER COLUMN shop_id DROP DEFAULT;
ALTER TABLE products   ALTER COLUMN shop_id DROP DEFAULT;

ALTER TABLE users      ADD CONSTRAINT fk_users_shop      FOREIGN KEY (shop_id) REFERENCES shops(id);
ALTER TABLE categories ADD CONSTRAINT fk_categories_shop FOREIGN KEY (shop_id) REFERENCES shops(id);
ALTER TABLE suppliers  ADD CONSTRAINT fk_suppliers_shop  FOREIGN KEY (shop_id) REFERENCES shops(id);
ALTER TABLE products   ADD CONSTRAINT fk_products_shop   FOREIGN KEY (shop_id) REFERENCES shops(id);

-- SKUs and category names only need to be unique inside one shop now.
ALTER TABLE products   DROP INDEX sku,  ADD CONSTRAINT uq_products_shop_sku    UNIQUE (shop_id, sku);
ALTER TABLE categories DROP INDEX name, ADD CONSTRAINT uq_categories_shop_name UNIQUE (shop_id, name);
