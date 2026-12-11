-- =====================================================================
-- schema.sql - Smart Inventory Management System (MySQL 8)
--
-- Creates the database and all tables. Run this FIRST, then seed.sql.
-- WARNING: re-running it drops and recreates the tables (all data is lost).
-- =====================================================================

CREATE DATABASE IF NOT EXISTS inventory_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;   -- "ci" = case-insensitive, so searches ignore case

USE inventory_db;

-- Drop in reverse dependency order (children before parents).
DROP TABLE IF EXISTS alerts;
DROP TABLE IF EXISTS stock_movements;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS suppliers;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS shops;

-- ---------------------------------------------------------------------
-- shops: one row per business using the system. Every inventory record
-- belongs to a shop, so each account that signs up has its own inventory.
-- ---------------------------------------------------------------------
CREATE TABLE shops (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(150) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- users: people who log in. Passwords are stored as bcrypt hashes only.
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  shop_id       INT NOT NULL,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin','staff') NOT NULL DEFAULT 'staff',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_shop FOREIGN KEY (shop_id) REFERENCES shops(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- categories: Grocery, Beverages, ... (1 category -> N products)
-- ---------------------------------------------------------------------
CREATE TABLE categories (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  shop_id     INT NOT NULL,
  name        VARCHAR(100) NOT NULL,
  description TEXT,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_categories_shop FOREIGN KEY (shop_id) REFERENCES shops(id),
  CONSTRAINT uq_categories_shop_name UNIQUE (shop_id, name)      -- unique inside one shop
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- suppliers: who we buy from (1 supplier -> N products)
-- ---------------------------------------------------------------------
CREATE TABLE suppliers (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  shop_id        INT NOT NULL,
  name           VARCHAR(150) NOT NULL,
  contact_person VARCHAR(100),
  phone          VARCHAR(30),
  email          VARCHAR(150),
  address        VARCHAR(255),
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_suppliers_shop FOREIGN KEY (shop_id) REFERENCES shops(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- products: the items we stock. quantity can never go below zero.
-- ---------------------------------------------------------------------
CREATE TABLE products (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  shop_id       INT NOT NULL,
  sku           VARCHAR(50)  NOT NULL,
  name          VARCHAR(150) NOT NULL,
  category_id   INT NOT NULL,
  supplier_id   INT NOT NULL,
  cost_price    DECIMAL(10,2) NOT NULL DEFAULT 0,
  sale_price    DECIMAL(10,2) NOT NULL DEFAULT 0,
  quantity      INT NOT NULL DEFAULT 0,
  reorder_level INT NOT NULL DEFAULT 10,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_shop     FOREIGN KEY (shop_id) REFERENCES shops(id),
  CONSTRAINT uq_products_shop_sku UNIQUE (shop_id, sku),           -- SKU unique inside one shop
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id),
  CONSTRAINT fk_products_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
  CONSTRAINT ck_products_quantity_non_negative CHECK (quantity >= 0),
  INDEX idx_products_name (name)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- stock_movements: every IN (delivery) and OUT (sale) is recorded here.
-- Deleting a product deletes its history too (ON DELETE CASCADE).
-- ---------------------------------------------------------------------
CREATE TABLE stock_movements (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  product_id    INT NOT NULL,
  movement_type ENUM('IN','OUT') NOT NULL,
  quantity      INT NOT NULL,
  note          VARCHAR(255),
  user_id       INT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_movements_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_movements_user    FOREIGN KEY (user_id)    REFERENCES users(id),
  CONSTRAINT ck_movements_quantity_positive CHECK (quantity > 0),
  INDEX idx_movements_product (product_id),
  INDEX idx_movements_created (created_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- alerts: low-stock notifications shown on the dashboard.
-- ---------------------------------------------------------------------
CREATE TABLE alerts (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  message    VARCHAR(255) NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alerts_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
