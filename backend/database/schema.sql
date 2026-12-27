-- =============================================================================
-- SNG POS — Master Multi-Tenant MySQL 8.0 / MariaDB Schema (Hostinger Ready)
-- Mirrors all 28 SNG Android Room Entities 1:1 + SaaS HQ Super Admin Tables
-- All monetary columns are stored as BIGINT paise (100 paise = ₹1.00)
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- -----------------------------------------------------------------------------
-- 1. CORE TENANT & DEVICE TABLES (Android Room Mirror)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS shops (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    name VARCHAR(180) NOT NULL,
    owner_name VARCHAR(140) NOT NULL DEFAULT '',
    phone VARCHAR(32) NOT NULL DEFAULT '',
    email VARCHAR(160) NOT NULL DEFAULT '',
    address TEXT NOT NULL,
    business_type VARCHAR(40) NOT NULL DEFAULT 'RESTAURANT',
    gstin VARCHAR(24) NOT NULL DEFAULT '',
    fssai_number VARCHAR(24) NOT NULL DEFAULT '',
    is_gst_registered TINYINT(1) NOT NULL DEFAULT 0,
    upi_id VARCHAR(120) NOT NULL DEFAULT '',
    logo_url VARCHAR(255) NOT NULL DEFAULT '',
    receipt_footer VARCHAR(255) NOT NULL DEFAULT 'Thank you! Visit again.',
    currency_code VARCHAR(8) NOT NULL DEFAULT 'INR',
    language_code VARCHAR(12) NOT NULL DEFAULT 'en',
    invoice_prefix VARCHAR(24) NOT NULL DEFAULT 'INV',
    next_invoice_seq INT NOT NULL DEFAULT 1,
    paper_width_mm INT NOT NULL DEFAULT 58,
    status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    suspension_reason VARCHAR(255) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_shops_shop_updated (shop_id, updated_at_ms),
    INDEX idx_shops_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    name VARCHAR(140) NOT NULL,
    phone VARCHAR(32) NOT NULL DEFAULT '',
    email VARCHAR(160) NOT NULL DEFAULT '',
    role VARCHAR(24) NOT NULL DEFAULT 'CASHIER', -- OWNER, MANAGER, CASHIER, CAPTAIN, KITCHEN
    password_hash VARCHAR(255) NOT NULL DEFAULT '',
    pin_hash VARCHAR(128) NOT NULL DEFAULT '',
    pin_salt VARCHAR(64) NOT NULL DEFAULT '',
    failed_pin_attempts INT NOT NULL DEFAULT 0,
    locked_until_millis BIGINT NOT NULL DEFAULT 0,
    max_discount_percent INT NOT NULL DEFAULT 100,
    permissions_json JSON NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_users_shop_updated (shop_id, updated_at_ms),
    INDEX idx_users_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS devices (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    device_name VARCHAR(120) NOT NULL,
    platform VARCHAR(24) NOT NULL DEFAULT 'ANDROID', -- ANDROID, WEB
    os_version VARCHAR(64) NOT NULL DEFAULT '',
    app_version VARCHAR(32) NOT NULL DEFAULT '1.0.0',
    bill_prefix VARCHAR(24) NOT NULL DEFAULT 'A',
    last_bill_sequence INT NOT NULL DEFAULT 0,
    financial_year VARCHAR(16) NOT NULL DEFAULT '2026-27',
    last_seen_at_ms BIGINT NOT NULL DEFAULT 0,
    is_revoked TINYINT(1) NOT NULL DEFAULT 0,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_devices_shop_updated (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tax_rates (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    name VARCHAR(80) NOT NULL,
    rate_basis_points INT NOT NULL DEFAULT 0,
    cgst_basis_points INT NOT NULL DEFAULT 0,
    sgst_basis_points INT NOT NULL DEFAULT 0,
    igst_basis_points INT NOT NULL DEFAULT 0,
    is_default TINYINT(1) NOT NULL DEFAULT 0,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_tax_rates_shop_updated (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    actor_user_id CHAR(36) NOT NULL DEFAULT '',
    actor_name VARCHAR(120) NOT NULL DEFAULT '',
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id CHAR(36) NOT NULL,
    details TEXT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_audit_logs_shop_updated (shop_id, updated_at_ms),
    INDEX idx_audit_logs_shop_created (shop_id, created_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. CATALOG & RESTAURANT FLOOR TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS categories (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    kot_station VARCHAR(64) NOT NULL DEFAULT 'KITCHEN',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_categories_shop_updated (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS items (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    category_id CHAR(36) NOT NULL DEFAULT '',
    name VARCHAR(180) NOT NULL,
    price_paise BIGINT NOT NULL DEFAULT 0,
    price_includes_gst TINYINT(1) NOT NULL DEFAULT 1,
    gst_rate_basis_points INT NOT NULL DEFAULT 0,
    unit VARCHAR(24) NOT NULL DEFAULT 'pcs',
    barcode VARCHAR(80) NOT NULL DEFAULT '',
    dietary_type VARCHAR(16) NOT NULL DEFAULT 'NONE', -- VEG, NON_VEG, EGG, NONE
    photo_uri VARCHAR(255) NOT NULL DEFAULT '',
    cost_price_paise BIGINT NOT NULL DEFAULT 0,
    mrp_paise BIGINT NOT NULL DEFAULT 0,
    hsn_code VARCHAR(24) NOT NULL DEFAULT '',
    item_code VARCHAR(48) NOT NULL DEFAULT '',
    stock_quantity DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    low_stock_alert DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    is_favorite TINYINT(1) NOT NULL DEFAULT 0,
    is_available TINYINT(1) NOT NULL DEFAULT 1,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_items_shop_updated (shop_id, updated_at_ms),
    INDEX idx_items_shop_category (shop_id, category_id),
    INDEX idx_items_shop_barcode (shop_id, barcode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dining_areas (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    name VARCHAR(80) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_dining_areas_shop_updated (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dining_tables (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    dining_area_id CHAR(36) NOT NULL,
    label VARCHAR(40) NOT NULL,
    seats INT NOT NULL DEFAULT 4,
    shape VARCHAR(24) NOT NULL DEFAULT 'SQUARE',
    status VARCHAR(24) NOT NULL DEFAULT 'FREE', -- FREE, RUNNING, BILL_PRINTED, RESERVED
    active_order_id CHAR(36) NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_dining_tables_shop_updated (shop_id, updated_at_ms),
    INDEX idx_dining_tables_area (shop_id, dining_area_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. ORDERS, KOT & BILLING TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS orders (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    table_id CHAR(36) NULL,
    order_type VARCHAR(24) NOT NULL DEFAULT 'DINE_IN', -- DINE_IN, TAKEAWAY, DELIVERY, COUNTER
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN', -- OPEN, BILLED, CANCELLED
    acceptance_status VARCHAR(24) NOT NULL DEFAULT 'NEW',
    captain_user_id CHAR(36) NOT NULL DEFAULT '',
    customer_id CHAR(36) NULL,
    notes TEXT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_orders_shop_updated (shop_id, updated_at_ms),
    INDEX idx_orders_table (shop_id, table_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    order_id CHAR(36) NOT NULL,
    item_id CHAR(36) NOT NULL,
    item_name VARCHAR(180) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price_paise BIGINT NOT NULL DEFAULT 0,
    notes VARCHAR(255) NOT NULL DEFAULT '',
    kot_id CHAR(36) NULL,
    kitchen_status VARCHAR(24) NOT NULL DEFAULT 'PENDING', -- PENDING, COOKING, READY, SERVED, CANCELLED
    cancel_reason VARCHAR(255) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_order_items_shop_updated (shop_id, updated_at_ms),
    INDEX idx_order_items_order (shop_id, order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS kots (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    order_id CHAR(36) NOT NULL,
    kot_number INT NOT NULL,
    table_label VARCHAR(40) NOT NULL DEFAULT '',
    captain_name VARCHAR(120) NOT NULL DEFAULT '',
    is_cancellation_ticket TINYINT(1) NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'COOKING', -- COOKING, READY, SERVED
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_kots_shop_updated (shop_id, updated_at_ms),
    INDEX idx_kots_order (shop_id, order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bills (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    bill_number VARCHAR(64) NOT NULL,
    financial_year VARCHAR(16) NOT NULL DEFAULT '2026-27',
    order_id CHAR(36) NULL,
    table_label VARCHAR(40) NOT NULL DEFAULT '',
    cashier_user_id CHAR(36) NOT NULL DEFAULT '',
    customer_id CHAR(36) NULL,
    subtotal_paise BIGINT NOT NULL DEFAULT 0,
    discount_paise BIGINT NOT NULL DEFAULT 0,
    service_charge_paise BIGINT NOT NULL DEFAULT 0,
    cgst_paise BIGINT NOT NULL DEFAULT 0,
    sgst_paise BIGINT NOT NULL DEFAULT 0,
    igst_paise BIGINT NOT NULL DEFAULT 0,
    round_off_paise BIGINT NOT NULL DEFAULT 0,
    total_paise BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'PAID', -- DRAFT, PAID, CANCELLED
    cancel_reason VARCHAR(255) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_bills_shop_updated (shop_id, updated_at_ms),
    INDEX idx_bills_shop_created (shop_id, created_at_ms),
    UNIQUE KEY uk_bills_shop_num (shop_id, bill_number, financial_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bill_lines (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    bill_id CHAR(36) NOT NULL,
    item_id CHAR(36) NOT NULL,
    item_name VARCHAR(180) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price_paise BIGINT NOT NULL DEFAULT 0,
    gst_rate_basis_points INT NOT NULL DEFAULT 0,
    tax_paise BIGINT NOT NULL DEFAULT 0,
    line_total_paise BIGINT NOT NULL DEFAULT 0,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_bill_lines_shop_updated (shop_id, updated_at_ms),
    INDEX idx_bill_lines_bill (shop_id, bill_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    bill_id CHAR(36) NOT NULL,
    shift_id CHAR(36) NULL,
    method VARCHAR(24) NOT NULL, -- CASH, UPI, CARD, CREDIT
    amount_paise BIGINT NOT NULL DEFAULT 0,
    tendered_paise BIGINT NOT NULL DEFAULT 0,
    change_paise BIGINT NOT NULL DEFAULT 0,
    reference_note VARCHAR(255) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_payments_shop_updated (shop_id, updated_at_ms),
    INDEX idx_payments_bill (shop_id, bill_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. OPERATIONS TABLES (CUSTOMERS, STOCK, EXPENSES, SHIFTS)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS customers (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    name VARCHAR(140) NOT NULL,
    phone VARCHAR(32) NOT NULL DEFAULT '',
    credit_balance_paise BIGINT NOT NULL DEFAULT 0,
    payable_balance_paise BIGINT NOT NULL DEFAULT 0,
    party_type VARCHAR(24) NOT NULL DEFAULT 'CUSTOMER', -- CUSTOMER, SUPPLIER
    category VARCHAR(64) NOT NULL DEFAULT 'General',
    billing_address TEXT NOT NULL,
    shipping_address TEXT NOT NULL,
    gstin VARCHAR(24) NOT NULL DEFAULT '',
    is_favorite TINYINT(1) NOT NULL DEFAULT 0,
    is_table_party TINYINT(1) NOT NULL DEFAULT 0,
    date_of_birth VARCHAR(24) NOT NULL DEFAULT '',
    notes TEXT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_customers_shop_updated (shop_id, updated_at_ms),
    INDEX idx_customers_phone (shop_id, phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS credit_entries (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    customer_id CHAR(36) NOT NULL,
    bill_id CHAR(36) NULL,
    type VARCHAR(24) NOT NULL, -- CHARGE, COLLECTION
    amount_paise BIGINT NOT NULL DEFAULT 0,
    note VARCHAR(255) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_credit_entries_shop_updated (shop_id, updated_at_ms),
    INDEX idx_credit_entries_customer (shop_id, customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_movements (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    item_id CHAR(36) NOT NULL,
    delta_quantity DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    reason VARCHAR(32) NOT NULL, -- SALE, RECEIPT, ADJUSTMENT, CANCEL_RETURN
    reference_id CHAR(36) NOT NULL DEFAULT '',
    note VARCHAR(255) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_stock_movements_shop_updated (shop_id, updated_at_ms),
    INDEX idx_stock_movements_item (shop_id, item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS expenses (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    category VARCHAR(80) NOT NULL,
    amount_paise BIGINT NOT NULL DEFAULT 0,
    note VARCHAR(255) NOT NULL DEFAULT '',
    expense_date_millis BIGINT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_expenses_shop_updated (shop_id, updated_at_ms),
    INDEX idx_expenses_date (shop_id, expense_date_millis)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shifts (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL DEFAULT '',
    opening_cash_paise BIGINT NOT NULL DEFAULT 0,
    expected_cash_paise BIGINT NOT NULL DEFAULT 0,
    closing_cash_paise BIGINT NULL,
    difference_paise BIGINT NULL,
    opened_at_ms BIGINT NOT NULL,
    closed_at_ms BIGINT NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_shifts_shop_updated (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. BUSINESS LEDGER & SUPPORT TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS purchases (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    purchase_number VARCHAR(64) NOT NULL,
    supplier_id CHAR(36) NULL,
    supplier_name VARCHAR(140) NOT NULL DEFAULT 'Cash Supplier',
    subtotal_paise BIGINT NOT NULL DEFAULT 0,
    tax_paise BIGINT NOT NULL DEFAULT 0,
    total_paise BIGINT NOT NULL DEFAULT 0,
    paid_paise BIGINT NOT NULL DEFAULT 0,
    balance_paise BIGINT NOT NULL DEFAULT 0,
    payment_mode VARCHAR(24) NOT NULL DEFAULT 'CASH',
    status VARCHAR(24) NOT NULL DEFAULT 'COMPLETED',
    note TEXT NOT NULL,
    purchase_date_millis BIGINT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_purchases_shop_updated (shop_id, updated_at_ms),
    INDEX idx_purchases_date (shop_id, purchase_date_millis)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_lines (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    purchase_id CHAR(36) NOT NULL,
    item_id CHAR(36) NOT NULL,
    item_name VARCHAR(180) NOT NULL,
    quantity DECIMAL(12,3) NOT NULL DEFAULT 1.000,
    unit_cost_paise BIGINT NOT NULL DEFAULT 0,
    tax_paise BIGINT NOT NULL DEFAULT 0,
    line_total_paise BIGINT NOT NULL DEFAULT 0,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    INDEX idx_purchase_lines_shop_updated (shop_id, updated_at_ms),
    INDEX idx_purchase_lines_purchase (shop_id, purchase_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS returns (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    return_type VARCHAR(24) NOT NULL, -- SALE_RETURN, PURCHASE_RETURN
    return_number VARCHAR(64) NOT NULL,
    original_ref_id CHAR(36) NOT NULL DEFAULT '',
    original_ref_number VARCHAR(64) NOT NULL DEFAULT '',
    party_id CHAR(36) NULL,
    party_name VARCHAR(140) NOT NULL DEFAULT 'Cash Sale',
    item_id CHAR(36) NULL,
    item_name VARCHAR(180) NOT NULL DEFAULT '',
    quantity INT NOT NULL DEFAULT 1,
    amount_paise BIGINT NOT NULL DEFAULT 0,
    payment_mode VARCHAR(24) NOT NULL DEFAULT 'CASH',
    stock_adjusted TINYINT(1) NOT NULL DEFAULT 1,
    reason VARCHAR(255) NOT NULL DEFAULT '',
    return_date_millis BIGINT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_returns_shop_updated (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS estimates (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    estimate_number VARCHAR(64) NOT NULL,
    party_id CHAR(36) NULL,
    party_name VARCHAR(140) NOT NULL DEFAULT 'Walk-in Customer',
    party_phone VARCHAR(32) NOT NULL DEFAULT '',
    subtotal_paise BIGINT NOT NULL DEFAULT 0,
    discount_paise BIGINT NOT NULL DEFAULT 0,
    tax_paise BIGINT NOT NULL DEFAULT 0,
    total_paise BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN', -- OPEN, CONVERTED, EXPIRED
    converted_bill_id CHAR(36) NULL,
    note TEXT NOT NULL,
    items_summary TEXT NOT NULL,
    estimate_date_millis BIGINT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_estimates_shop_updated (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS money_transactions (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    direction VARCHAR(8) NOT NULL, -- IN, OUT
    receipt_number VARCHAR(64) NOT NULL,
    party_id CHAR(36) NULL,
    party_name VARCHAR(140) NOT NULL DEFAULT '',
    amount_paise BIGINT NOT NULL DEFAULT 0,
    mode VARCHAR(24) NOT NULL DEFAULT 'CASH', -- CASH, BANK, CHEQUE, UPI
    note VARCHAR(255) NOT NULL DEFAULT '',
    transaction_date_millis BIGINT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_money_tx_shop_updated (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS feedback_tickets (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    category VARCHAR(32) NOT NULL, -- ISSUE, FEEDBACK
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    attachment_uri VARCHAR(255) NOT NULL DEFAULT '',
    app_version VARCHAR(32) NOT NULL DEFAULT '1.0.0',
    device_info VARCHAR(160) NOT NULL DEFAULT '',
    status VARCHAR(32) NOT NULL DEFAULT 'OPEN', -- OPEN, IN_PROGRESS, RESOLVED
    internal_notes TEXT NOT NULL,
    assigned_admin_id CHAR(36) NULL,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    INDEX idx_feedback_shop_updated (shop_id, updated_at_ms),
    INDEX idx_feedback_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. PRINTING TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS printers (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    connection_type VARCHAR(24) NOT NULL DEFAULT 'BLUETOOTH',
    address VARCHAR(160) NOT NULL DEFAULT '',
    tcp_port INT NOT NULL DEFAULT 9100,
    paper_width_mm INT NOT NULL DEFAULT 58,
    print_width_mm DECIMAL(5,2) NOT NULL DEFAULT 48.00,
    dpi INT NOT NULL DEFAULT 203,
    chars_per_line INT NOT NULL DEFAULT 32,
    role VARCHAR(24) NOT NULL DEFAULT 'BOTH', -- RECEIPT, KITCHEN, BOTH
    auto_cut TINYINT(1) NOT NULL DEFAULT 1,
    cash_drawer_pulse TINYINT(1) NOT NULL DEFAULT 0,
    currency_prefix VARCHAR(12) NOT NULL DEFAULT 'Rs.',
    is_default TINYINT(1) NOT NULL DEFAULT 0,
    is_verified TINYINT(1) NOT NULL DEFAULT 0,
    last_used_at_ms BIGINT NOT NULL DEFAULT 0,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_printers_shop_updated (shop_id, updated_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS print_jobs (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    printer_id CHAR(36) NOT NULL,
    printer_name VARCHAR(120) NOT NULL DEFAULT '',
    job_type VARCHAR(24) NOT NULL DEFAULT 'RECEIPT',
    title VARCHAR(180) NOT NULL,
    payload_esc_pos MEDIUMTEXT NOT NULL,
    preview_text MEDIUMTEXT NOT NULL,
    include_devanagari_line TINYINT(1) NOT NULL DEFAULT 0,
    devanagari_text VARCHAR(255) NOT NULL DEFAULT '',
    is_duplicate TINYINT(1) NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING', -- PENDING, PRINTING, PRINTED, FAILED
    error_reason VARCHAR(255) NOT NULL DEFAULT '',
    attempt_count INT NOT NULL DEFAULT 0,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    deleted_at_ms BIGINT NULL,
    sync_status VARCHAR(24) NOT NULL DEFAULT 'SYNCED',
    INDEX idx_print_jobs_shop_updated (shop_id, updated_at_ms),
    INDEX idx_print_jobs_status (shop_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. PLATFORM & SUPER ADMIN HQ TABLES (Isolated from Merchant Tables)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS platform_admins (
    id CHAR(36) NOT NULL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    phone VARCHAR(32) NOT NULL DEFAULT '',
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('FOUNDER', 'CO_FOUNDER', 'SUPPORT_OPS', 'FINANCE_OPS') NOT NULL DEFAULT 'SUPPORT_OPS',
    totp_secret VARCHAR(64) NOT NULL DEFAULT '',
    totp_enabled TINYINT(1) NOT NULL DEFAULT 1,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    last_login_at_ms BIGINT NOT NULL DEFAULT 0,
    last_login_ip VARCHAR(64) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subscription_plans (
    id CHAR(36) NOT NULL PRIMARY KEY,
    code VARCHAR(48) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    price_monthly_paise BIGINT NOT NULL DEFAULT 0,
    price_yearly_paise BIGINT NOT NULL DEFAULT 0,
    limits_json JSON NOT NULL,
    features_json JSON NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shop_subscriptions (
    id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    plan_id CHAR(36) NOT NULL,
    status ENUM('TRIAL', 'ACTIVE', 'PAST_DUE', 'EXPIRED', 'SUSPENDED') NOT NULL DEFAULT 'TRIAL',
    billing_cycle ENUM('MONTHLY', 'YEARLY', 'CUSTOM') NOT NULL DEFAULT 'MONTHLY',
    starts_at_ms BIGINT NOT NULL,
    ends_at_ms BIGINT NOT NULL,
    amount_paid_paise BIGINT NOT NULL DEFAULT 0,
    gateway_ref VARCHAR(120) NOT NULL DEFAULT '',
    override_reason VARCHAR(255) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    INDEX idx_shop_subs_shop (shop_id),
    INDEX idx_shop_subs_status_end (status, ends_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promo_coupons (
    id CHAR(36) NOT NULL PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    discount_type ENUM('PERCENT', 'FLAT_PAISE') NOT NULL DEFAULT 'PERCENT',
    discount_value BIGINT NOT NULL DEFAULT 0,
    max_uses INT NOT NULL DEFAULT 100,
    used_count INT NOT NULL DEFAULT 0,
    expires_at_ms BIGINT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shop_feature_overrides (
    shop_id CHAR(36) NOT NULL,
    feature_key VARCHAR(80) NOT NULL,
    is_enabled TINYINT(1) NOT NULL DEFAULT 1,
    updated_by_admin_id CHAR(36) NOT NULL,
    updated_at_ms BIGINT NOT NULL,
    PRIMARY KEY (shop_id, feature_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS global_config (
    config_key VARCHAR(80) NOT NULL PRIMARY KEY,
    value_json JSON NOT NULL,
    updated_by_admin_id CHAR(36) NOT NULL DEFAULT '',
    updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS broadcast_notices (
    id CHAR(36) NOT NULL PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    target_segment_json JSON NOT NULL,
    cta_label VARCHAR(80) NOT NULL DEFAULT '',
    cta_url VARCHAR(255) NOT NULL DEFAULT '',
    starts_at_ms BIGINT NOT NULL,
    ends_at_ms BIGINT NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_by_admin_id CHAR(36) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    updated_at_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS platform_audit_logs (
    id CHAR(36) NOT NULL PRIMARY KEY,
    admin_id CHAR(36) NOT NULL,
    admin_name VARCHAR(120) NOT NULL DEFAULT '',
    admin_role VARCHAR(32) NOT NULL DEFAULT '',
    action VARCHAR(96) NOT NULL,
    target_shop_id CHAR(36) NULL,
    before_json JSON NULL,
    after_json JSON NULL,
    ip_address VARCHAR(64) NOT NULL DEFAULT '',
    user_agent VARCHAR(255) NOT NULL DEFAULT '',
    created_at_ms BIGINT NOT NULL,
    INDEX idx_platform_audit_admin (admin_id, created_at_ms),
    INDEX idx_platform_audit_shop (target_shop_id, created_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_cursors (
    device_id CHAR(36) NOT NULL PRIMARY KEY,
    shop_id CHAR(36) NOT NULL,
    last_pulled_at_ms BIGINT NOT NULL DEFAULT 0,
    last_pushed_at_ms BIGINT NOT NULL DEFAULT 0,
    app_version VARCHAR(32) NOT NULL DEFAULT '1.0.0',
    updated_at_ms BIGINT NOT NULL,
    INDEX idx_sync_cursors_shop (shop_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id CHAR(36) NOT NULL PRIMARY KEY,
    subject_type ENUM('MERCHANT', 'PLATFORM_ADMIN') NOT NULL,
    subject_id CHAR(36) NOT NULL,
    shop_id CHAR(36) NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at_ms BIGINT NOT NULL,
    revoked_at_ms BIGINT NULL,
    created_at_ms BIGINT NOT NULL,
    INDEX idx_refresh_subject (subject_type, subject_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
