-- SNG POS — Multi-Industry Expansion v9 Migration (MySQL 8.0+)
-- Brings schema from 28 core synced tables to full 80-entity PRD v9 parity.
-- Precision rules:
--   * Money: BIGINT integer paise (1 INR = 100 paise)
--   * Jewellery weights: BIGINT integer milligrams (1 g = 1,000 mg)
--   * Tax rates: INT basis points (100 bps = 1%)

-- =========================================================
-- FIRST-WAVE CUSTOM HUBS (15 tables)
-- =========================================================

CREATE TABLE IF NOT EXISTS industry_settings (
  id CHAR(36) PRIMARY KEY,
  shop_id CHAR(36) NOT NULL,
  business_type VARCHAR(32) NOT NULL,
  gst_enabled TINYINT(1) NOT NULL DEFAULT 1,
  default_tax_rate_bps INT NOT NULL DEFAULT 500,
  invoice_series VARCHAR(32) NOT NULL,
  allow_negative_stock TINYINT(1) NOT NULL DEFAULT 0,
  auto_print_receipt TINYINT(1) NOT NULL DEFAULT 0,
  -- General Store
  enable_batch_expiry TINYINT(1) NOT NULL DEFAULT 1,
  enable_wholesale_pricing TINYINT(1) NOT NULL DEFAULT 1,
  enable_credit_udhaar TINYINT(1) NOT NULL DEFAULT 1,
  enable_multi_unit TINYINT(1) NOT NULL DEFAULT 1,
  low_stock_threshold DOUBLE NOT NULL DEFAULT 5.0,
  expiry_alert_days INT NOT NULL DEFAULT 30,
  -- Bakery & Sweets
  enable_weight_billing TINYINT(1) NOT NULL DEFAULT 1,
  enable_custom_cakes TINYINT(1) NOT NULL DEFAULT 1,
  enable_production_batches TINYINT(1) NOT NULL DEFAULT 1,
  enable_wastage_tracking TINYINT(1) NOT NULL DEFAULT 1,
  enable_pre_orders TINYINT(1) NOT NULL DEFAULT 1,
  default_weight_unit VARCHAR(8) NOT NULL DEFAULT 'kg',
  min_advance_percent INT NOT NULL DEFAULT 30,
  -- Salon & Spa
  enable_appointments TINYINT(1) NOT NULL DEFAULT 1,
  enable_staff_commission TINYINT(1) NOT NULL DEFAULT 1,
  enable_memberships TINYINT(1) NOT NULL DEFAULT 1,
  enable_prepaid_packages TINYINT(1) NOT NULL DEFAULT 1,
  enable_product_sales TINYINT(1) NOT NULL DEFAULT 1,
  default_slot_minutes INT NOT NULL DEFAULT 30,
  default_commission_percent INT NOT NULL DEFAULT 10,
  -- Electronics & Mobile
  enable_imei_tracking TINYINT(1) NOT NULL DEFAULT 1,
  enable_warranty_tracking TINYINT(1) NOT NULL DEFAULT 1,
  enable_repair_jobs TINYINT(1) NOT NULL DEFAULT 1,
  enable_trade_in TINYINT(1) NOT NULL DEFAULT 1,
  enable_emi_tracking TINYINT(1) NOT NULL DEFAULT 1,
  default_warranty_months INT NOT NULL DEFAULT 12,
  repair_advance_required TINYINT(1) NOT NULL DEFAULT 1,
  -- Gym & Fitness (v9)
  enable_gym_attendance TINYINT(1) NOT NULL DEFAULT 1,
  enable_gym_trainers TINYINT(1) NOT NULL DEFAULT 1,
  enable_gym_pt_services TINYINT(1) NOT NULL DEFAULT 1,
  enable_gym_freeze TINYINT(1) NOT NULL DEFAULT 1,
  enable_gym_lockers TINYINT(1) NOT NULL DEFAULT 1,
  enable_gym_merch TINYINT(1) NOT NULL DEFAULT 1,
  gym_reminder_days INT NOT NULL DEFAULT 7,
  -- Jewellery (v9)
  enable_jewel_hallmark TINYINT(1) NOT NULL DEFAULT 1,
  huid_mandatory TINYINT(1) NOT NULL DEFAULT 0,
  enable_old_gold_exchange TINYINT(1) NOT NULL DEFAULT 1,
  enable_jewel_custom_orders TINYINT(1) NOT NULL DEFAULT 1,
  enable_jewel_diamond TINYINT(1) NOT NULL DEFAULT 1,
  default_making_charge_type VARCHAR(16) NOT NULL DEFAULT 'PERCENT',
  default_making_charge_value BIGINT NOT NULL DEFAULT 12,
  default_wastage_percent INT NOT NULL DEFAULT 3,
  -- Books & Stationery (v9)
  enable_books_isbn TINYINT(1) NOT NULL DEFAULT 1,
  enable_school_sets TINYINT(1) NOT NULL DEFAULT 1,
  enable_institutional_orders TINYINT(1) NOT NULL DEFAULT 1,
  enable_books_wholesale TINYINT(1) NOT NULL DEFAULT 1,
  default_academic_year VARCHAR(16) NOT NULL DEFAULT '2026-27',
  -- Footwear (v9)
  enable_footwear_half_sizes TINYINT(1) NOT NULL DEFAULT 1,
  enable_footwear_barcodes TINYINT(1) NOT NULL DEFAULT 1,
  enable_footwear_exchanges TINYINT(1) NOT NULL DEFAULT 1,
  enable_footwear_offers TINYINT(1) NOT NULL DEFAULT 1,
  default_size_system VARCHAR(8) NOT NULL DEFAULT 'UK',
  footwear_exchange_window_days INT NOT NULL DEFAULT 7,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL,
  sync_status VARCHAR(20) NOT NULL DEFAULT 'SYNCED',
  UNIQUE KEY uq_industry_shop_type (shop_id, business_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gs_batches (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, item_name VARCHAR(160) NOT NULL,
  batch_no VARCHAR(64) NOT NULL, qty DOUBLE NOT NULL DEFAULT 0, unit VARCHAR(16) NOT NULL DEFAULT 'pcs',
  expiry_date_ms BIGINT NOT NULL, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL,
  INDEX idx_gs_batches_shop (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bakery_custom_orders (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL DEFAULT '', cake_type VARCHAR(80) NOT NULL DEFAULT '',
  flavour VARCHAR(80) NOT NULL DEFAULT '', weight_kg DOUBLE NOT NULL DEFAULT 1,
  eggless TINYINT(1) NOT NULL DEFAULT 1, layers INT NOT NULL DEFAULT 1, message VARCHAR(200) NOT NULL DEFAULT '',
  est_price_paise BIGINT NOT NULL DEFAULT 0, advance_paise BIGINT NOT NULL DEFAULT 0,
  due_date_ms BIGINT NOT NULL, status VARCHAR(24) NOT NULL DEFAULT 'BOOKED',
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL,
  INDEX idx_bakery_orders_shop (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bakery_production_batches (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, product_name VARCHAR(160) NOT NULL,
  qty_produced DOUBLE NOT NULL DEFAULT 0, unit VARCHAR(16) NOT NULL DEFAULT 'kg',
  production_date_ms BIGINT NOT NULL, notes VARCHAR(255) NOT NULL DEFAULT '',
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bakery_wastage_logs (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, product_name VARCHAR(160) NOT NULL,
  qty DOUBLE NOT NULL DEFAULT 0, unit VARCHAR(16) NOT NULL DEFAULT 'kg',
  reason VARCHAR(200) NOT NULL DEFAULT '', loss_paise BIGINT NOT NULL DEFAULT 0,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS salon_services (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT '', price_paise BIGINT NOT NULL DEFAULT 0,
  duration_min INT NOT NULL DEFAULT 30, is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS salon_stylists (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(120) NOT NULL,
  phone VARCHAR(32) NOT NULL DEFAULT '', specialization VARCHAR(120) NOT NULL DEFAULT '',
  commission_percent INT NOT NULL DEFAULT 10, is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS salon_appointments (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL DEFAULT '', service_name VARCHAR(160) NOT NULL DEFAULT '',
  stylist_name VARCHAR(120) NOT NULL DEFAULT '', start_ms BIGINT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'BOOKED', notes VARCHAR(255) NOT NULL DEFAULT '',
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS salon_memberships (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL DEFAULT '', package_name VARCHAR(160) NOT NULL,
  total_sessions INT NOT NULL DEFAULT 1, used_sessions INT NOT NULL DEFAULT 0,
  amount_paise BIGINT NOT NULL DEFAULT 0, expires_at_ms BIGINT NOT NULL,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS salon_feedback (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL,
  rating INT NOT NULL DEFAULT 5, comment VARCHAR(500) NOT NULL DEFAULT '',
  stylist_name VARCHAR(120) NOT NULL DEFAULT '', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS elec_products (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(160) NOT NULL,
  brand VARCHAR(80) NOT NULL DEFAULT '', category VARCHAR(80) NOT NULL DEFAULT '',
  model_no VARCHAR(80) NOT NULL DEFAULT '', price_paise BIGINT NOT NULL DEFAULT 0,
  gst_rate_bps INT NOT NULL DEFAULT 1800, warranty_months INT NOT NULL DEFAULT 12,
  is_active TINYINT(1) NOT NULL DEFAULT 1, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS elec_serials (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, product_id CHAR(36) NULL,
  product_name VARCHAR(160) NOT NULL, imei_or_serial VARCHAR(120) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'IN_STOCK', warranty_end_ms BIGINT NOT NULL DEFAULT 0,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS elec_repairs (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL DEFAULT '', device_name VARCHAR(160) NOT NULL,
  imei_or_serial VARCHAR(120) NOT NULL DEFAULT '', issue VARCHAR(500) NOT NULL DEFAULT '',
  est_paise BIGINT NOT NULL DEFAULT 0, advance_paise BIGINT NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'RECEIVED', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS elec_trade_ins (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL DEFAULT '', old_device VARCHAR(160) NOT NULL,
  condition_label VARCHAR(40) NOT NULL DEFAULT 'Good', valuation_paise BIGINT NOT NULL DEFAULT 0,
  new_product_name VARCHAR(160) NOT NULL DEFAULT '', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS elec_emi_plans (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL DEFAULT '', product_name VARCHAR(160) NOT NULL,
  total_paise BIGINT NOT NULL DEFAULT 0, down_payment_paise BIGINT NOT NULL DEFAULT 0,
  months INT NOT NULL DEFAULT 6, monthly_paise BIGINT NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =========================================================
-- EXPANSION CUSTOM HUBS — NEW IN v9 (17 tables)
-- =========================================================

-- Gym & Fitness (5)
CREATE TABLE IF NOT EXISTS gym_plans (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(120) NOT NULL,
  duration_days INT NOT NULL DEFAULT 30, price_paise BIGINT NOT NULL DEFAULT 0,
  registration_fee_paise BIGINT NOT NULL DEFAULT 0, description VARCHAR(500) NOT NULL DEFAULT '',
  facilities VARCHAR(255) NOT NULL DEFAULT 'Gym Floor, Cardio',
  includes_personal_training TINYINT(1) NOT NULL DEFAULT 0, max_discount_percent INT NOT NULL DEFAULT 15,
  is_active TINYINT(1) NOT NULL DEFAULT 1, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gym_trainers (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(120) NOT NULL,
  phone VARCHAR(32) NOT NULL DEFAULT '', specialization VARCHAR(120) NOT NULL DEFAULT '',
  salary_paise BIGINT NOT NULL DEFAULT 0, commission_percent INT NOT NULL DEFAULT 15,
  schedule_note VARCHAR(255) NOT NULL DEFAULT '', total_sales_paise BIGINT NOT NULL DEFAULT 0,
  total_commission_paise BIGINT NOT NULL DEFAULT 0, is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gym_members (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, member_code VARCHAR(32) NOT NULL,
  name VARCHAR(120) NOT NULL, phone VARCHAR(32) NOT NULL DEFAULT '',
  emergency_contact VARCHAR(32) NOT NULL DEFAULT '', plan_id CHAR(36) NULL, plan_name VARCHAR(120) NOT NULL DEFAULT '',
  trainer_id CHAR(36) NULL, trainer_name VARCHAR(120) NOT NULL DEFAULT '',
  start_date_ms BIGINT NOT NULL, end_date_ms BIGINT NOT NULL,
  fee_paid_paise BIGINT NOT NULL DEFAULT 0, balance_paise BIGINT NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE', locker_no VARCHAR(32) NOT NULL DEFAULT '',
  notes VARCHAR(500) NOT NULL DEFAULT '', qr_code VARCHAR(120) NOT NULL DEFAULT '',
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL,
  INDEX idx_gym_members_shop (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gym_attendance (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, member_id CHAR(36) NOT NULL,
  member_code VARCHAR(32) NOT NULL DEFAULT '', member_name VARCHAR(120) NOT NULL DEFAULT '',
  check_in_ms BIGINT NOT NULL, check_out_ms BIGINT NULL,
  method VARCHAR(16) NOT NULL DEFAULT 'MANUAL', date_key CHAR(10) NOT NULL,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL,
  INDEX idx_gym_att_member_date (shop_id, member_id, date_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gym_services (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(120) NOT NULL,
  service_type VARCHAR(24) NOT NULL DEFAULT 'PT', trainer_name VARCHAR(120) NOT NULL DEFAULT '',
  sessions INT NOT NULL DEFAULT 1, price_paise BIGINT NOT NULL DEFAULT 0,
  sold_count INT NOT NULL DEFAULT 0, is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Jewellery Store (4) — strictly BIGINT integer milligrams (1 g = 1,000 mg)
CREATE TABLE IF NOT EXISTS jewel_metal_rates (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, metal_type VARCHAR(24) NOT NULL,
  purity VARCHAR(16) NOT NULL, rate_per_gram_paise BIGINT NOT NULL DEFAULT 0,
  effective_at_ms BIGINT NOT NULL, notes VARCHAR(255) NOT NULL DEFAULT '',
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS jewel_items (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, sku VARCHAR(64) NOT NULL,
  barcode VARCHAR(64) NOT NULL DEFAULT '', name VARCHAR(160) NOT NULL,
  category VARCHAR(64) NOT NULL, metal_type VARCHAR(24) NOT NULL, purity VARCHAR(16) NOT NULL,
  gross_weight_mg BIGINT NOT NULL DEFAULT 0, stone_weight_mg BIGINT NOT NULL DEFAULT 0,
  net_weight_mg BIGINT NOT NULL DEFAULT 0, stone_details VARCHAR(255) NOT NULL DEFAULT '',
  making_charge_type VARCHAR(16) NOT NULL DEFAULT 'PERCENT', making_charge_value BIGINT NOT NULL DEFAULT 0,
  wastage_percent INT NOT NULL DEFAULT 0, stone_charge_paise BIGINT NOT NULL DEFAULT 0,
  additional_charge_paise BIGINT NOT NULL DEFAULT 0, huid_number VARCHAR(32) NOT NULL DEFAULT '',
  hallmark_certified TINYINT(1) NOT NULL DEFAULT 0, supplier_name VARCHAR(120) NOT NULL DEFAULT '',
  purchase_cost_paise BIGINT NOT NULL DEFAULT 0, status VARCHAR(24) NOT NULL DEFAULT 'IN_STOCK',
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS jewel_exchanges (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL DEFAULT '', metal_type VARCHAR(24) NOT NULL, purity VARCHAR(16) NOT NULL,
  gross_weight_mg BIGINT NOT NULL DEFAULT 0, stone_deduction_mg BIGINT NOT NULL DEFAULT 0,
  net_weight_mg BIGINT NOT NULL DEFAULT 0, exchange_rate_per_gram_paise BIGINT NOT NULL DEFAULT 0,
  valuation_paise BIGINT NOT NULL DEFAULT 0, linked_invoice_no VARCHAR(64) NOT NULL DEFAULT '',
  notes VARCHAR(500) NOT NULL DEFAULT '', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS jewel_orders (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, order_type VARCHAR(24) NOT NULL DEFAULT 'CUSTOM',
  customer_name VARCHAR(120) NOT NULL, customer_phone VARCHAR(32) NOT NULL DEFAULT '',
  item_description VARCHAR(500) NOT NULL DEFAULT '', target_metal_purity VARCHAR(32) NOT NULL DEFAULT '22K',
  est_weight_mg BIGINT NOT NULL DEFAULT 0, est_total_paise BIGINT NOT NULL DEFAULT 0,
  advance_paise BIGINT NOT NULL DEFAULT 0, balance_paise BIGINT NOT NULL DEFAULT 0,
  due_date_ms BIGINT NOT NULL, status VARCHAR(24) NOT NULL DEFAULT 'BOOKED',
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Books & Stationery (4)
CREATE TABLE IF NOT EXISTS book_products (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, product_type VARCHAR(24) NOT NULL DEFAULT 'BOOK',
  sku VARCHAR(64) NOT NULL DEFAULT '', barcode VARCHAR(64) NOT NULL DEFAULT '',
  isbn VARCHAR(32) NOT NULL DEFAULT '', title VARCHAR(200) NOT NULL,
  author VARCHAR(160) NOT NULL DEFAULT '', publisher VARCHAR(160) NOT NULL DEFAULT '',
  edition VARCHAR(40) NOT NULL DEFAULT '', language VARCHAR(40) NOT NULL DEFAULT '',
  subject VARCHAR(80) NOT NULL DEFAULT '', class_grade VARCHAR(40) NOT NULL DEFAULT '',
  board VARCHAR(40) NOT NULL DEFAULT '', school_name VARCHAR(160) NOT NULL DEFAULT '',
  academic_year VARCHAR(16) NOT NULL DEFAULT '2026-27', medium VARCHAR(40) NOT NULL DEFAULT '',
  supplier_name VARCHAR(120) NOT NULL DEFAULT '', purchase_paise BIGINT NOT NULL DEFAULT 0,
  retail_paise BIGINT NOT NULL DEFAULT 0, wholesale_paise BIGINT NOT NULL DEFAULT 0,
  gst_rate_bps INT NOT NULL DEFAULT 0, stock_qty INT NOT NULL DEFAULT 0, low_stock_alert INT NOT NULL DEFAULT 3,
  is_active TINYINT(1) NOT NULL DEFAULT 1, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS book_bundles (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(160) NOT NULL,
  school_name VARCHAR(160) NOT NULL DEFAULT '', board VARCHAR(40) NOT NULL DEFAULT '',
  class_grade VARCHAR(40) NOT NULL DEFAULT '', academic_year VARCHAR(16) NOT NULL DEFAULT '2026-27',
  item_summary VARCHAR(500) NOT NULL DEFAULT '', bundle_price_paise BIGINT NOT NULL DEFAULT 0,
  stock_sets INT NOT NULL DEFAULT 0, is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS book_bulk_orders (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, institution_name VARCHAR(160) NOT NULL,
  contact_person VARCHAR(120) NOT NULL DEFAULT '', phone VARCHAR(32) NOT NULL DEFAULT '',
  order_type VARCHAR(24) NOT NULL DEFAULT 'SCHOOL', items_summary VARCHAR(500) NOT NULL DEFAULT '',
  total_paise BIGINT NOT NULL DEFAULT 0, advance_paise BIGINT NOT NULL DEFAULT 0,
  balance_paise BIGINT NOT NULL DEFAULT 0, delivery_date_ms BIGINT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'QUOTED', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS book_reservations (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL,
  phone VARCHAR(32) NOT NULL DEFAULT '', book_title VARCHAR(200) NOT NULL,
  isbn VARCHAR(32) NOT NULL DEFAULT '', qty INT NOT NULL DEFAULT 1,
  expected_date_ms BIGINT NOT NULL, status VARCHAR(24) NOT NULL DEFAULT 'RESERVED',
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Footwear Store (4)
CREATE TABLE IF NOT EXISTS fw_products (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, brand VARCHAR(100) NOT NULL,
  model_name VARCHAR(160) NOT NULL, sku VARCHAR(64) NOT NULL DEFAULT '',
  category VARCHAR(64) NOT NULL, gender VARCHAR(16) NOT NULL DEFAULT 'Unisex',
  collection VARCHAR(80) NOT NULL DEFAULT '', material VARCHAR(80) NOT NULL DEFAULT '',
  description VARCHAR(500) NOT NULL DEFAULT '', purchase_paise BIGINT NOT NULL DEFAULT 0,
  mrp_paise BIGINT NOT NULL DEFAULT 0, sale_paise BIGINT NOT NULL DEFAULT 0,
  gst_rate_bps INT NOT NULL DEFAULT 1200, is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS fw_variants (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL,
  size_system VARCHAR(8) NOT NULL DEFAULT 'UK', size_label VARCHAR(16) NOT NULL,
  colour VARCHAR(64) NOT NULL, material_variant VARCHAR(64) NOT NULL DEFAULT '',
  barcode VARCHAR(64) NOT NULL DEFAULT '', stock_qty INT NOT NULL DEFAULT 0,
  low_stock_alert INT NOT NULL DEFAULT 2, is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL,
  INDEX idx_fw_variants_product (shop_id, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS fw_exchanges (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, original_bill_no VARCHAR(64) NOT NULL DEFAULT '',
  customer_name VARCHAR(120) NOT NULL, customer_phone VARCHAR(32) NOT NULL DEFAULT '',
  exchange_type VARCHAR(24) NOT NULL DEFAULT 'SIZE_EXCHANGE',
  old_variant_label VARCHAR(200) NOT NULL DEFAULT '', new_variant_label VARCHAR(200) NOT NULL DEFAULT '',
  price_diff_paise BIGINT NOT NULL DEFAULT 0, reason VARCHAR(255) NOT NULL DEFAULT '',
  restock_variant_id CHAR(36) NULL, deduct_variant_id CHAR(36) NULL,
  created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS fw_offers (
  id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, title VARCHAR(160) NOT NULL,
  offer_type VARCHAR(24) NOT NULL DEFAULT 'PERCENT', target_scope VARCHAR(24) NOT NULL DEFAULT 'ALL',
  target_value VARCHAR(120) NOT NULL DEFAULT '', discount_value DOUBLE NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =========================================================
-- FASHION RETAIL SUITE (20 tables — exact PRD §8.1 names)
-- =========================================================
CREATE TABLE IF NOT EXISTS fashion_store_settings (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, payload_json JSON NULL, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS attribute_groups (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(80) NOT NULL, values_json JSON NULL, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_styles (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(160) NOT NULL, sku VARCHAR(64) NOT NULL, sale_paise BIGINT NOT NULL DEFAULT 0, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_variants (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, style_id CHAR(36) NOT NULL, size_label VARCHAR(16) NOT NULL, colour VARCHAR(64) NOT NULL, barcode VARCHAR(64) NOT NULL DEFAULT '', stock_qty INT NOT NULL DEFAULT 0, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS garment_tax_rules (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, max_price_paise BIGINT NOT NULL DEFAULT 100000, below_rate_bps INT NOT NULL DEFAULT 500, above_rate_bps INT NOT NULL DEFAULT 1200, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_draft_bills (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, payload_json JSON NULL, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_invoice_templates (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(120) NOT NULL, config_json JSON NULL, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_return_exchanges (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, bill_id CHAR(36) NULL, refund_paise BIGINT NOT NULL DEFAULT 0, status VARCHAR(24) NOT NULL DEFAULT 'COMPLETED', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_return_exchange_lines (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, return_id CHAR(36) NOT NULL, variant_id CHAR(36) NULL, qty INT NOT NULL DEFAULT 1, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS store_credit_ledger (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_id CHAR(36) NOT NULL, amount_paise BIGINT NOT NULL DEFAULT 0, note VARCHAR(255) NOT NULL DEFAULT '', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS stock_count_sessions (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, status VARCHAR(24) NOT NULL DEFAULT 'OPEN', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS stock_count_lines (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, session_id CHAR(36) NOT NULL, variant_id CHAR(36) NULL, expected_qty INT NOT NULL DEFAULT 0, counted_qty INT NOT NULL DEFAULT 0, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS outlet_stock_transfers (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, from_outlet VARCHAR(120) NOT NULL, to_outlet VARCHAR(120) NOT NULL, status VARCHAR(24) NOT NULL DEFAULT 'PENDING', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_schemes (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, name VARCHAR(160) NOT NULL, rules_json JSON NULL, is_active TINYINT(1) NOT NULL DEFAULT 1, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS loyalty_settings (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, points_per_100_inr INT NOT NULL DEFAULT 1, redeem_paise_per_point BIGINT NOT NULL DEFAULT 100, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS loyalty_ledger (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_id CHAR(36) NOT NULL, points_delta INT NOT NULL DEFAULT 0, note VARCHAR(255) NOT NULL DEFAULT '', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_alteration_jobs (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL, description VARCHAR(500) NOT NULL DEFAULT '', due_date_ms BIGINT NOT NULL, status VARCHAR(24) NOT NULL DEFAULT 'PENDING', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_online_store_settings (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, slug VARCHAR(120) NOT NULL DEFAULT '', is_live TINYINT(1) NOT NULL DEFAULT 0, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_online_orders (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, customer_name VARCHAR(120) NOT NULL, total_paise BIGINT NOT NULL DEFAULT 0, status VARCHAR(24) NOT NULL DEFAULT 'NEW', created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS fashion_online_order_lines (id CHAR(36) PRIMARY KEY, shop_id CHAR(36) NOT NULL, order_id CHAR(36) NOT NULL, variant_id CHAR(36) NULL, qty INT NOT NULL DEFAULT 1, price_paise BIGINT NOT NULL DEFAULT 0, created_at_ms BIGINT NOT NULL, updated_at_ms BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
