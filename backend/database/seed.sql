-- =============================================================================
-- SNG POS — Initial Seed Data (Plans, Global Config, Demo Shop & Founder HQ)
-- =============================================================================

SET @now_ms = UNIX_TIMESTAMP() * 1000;

-- Subscription Plans
INSERT INTO subscription_plans (id, code, name, price_monthly_paise, price_yearly_paise, limits_json, features_json, is_active, created_at_ms, updated_at_ms)
VALUES
('plan-free-offline', 'FREE_OFFLINE', 'Starter Offline', 0, 0,
 '{"max_devices":1,"max_staff":2,"max_items":150}',
 '{"cloud_sync_enabled":false,"web_access_enabled":false,"restaurant_mode_enabled":false,"whatsapp_bills_enabled":true}',
 1, @now_ms, @now_ms),
('plan-pro-monthly', 'PRO_MONTHLY', 'Pro Cloud POS', 29900, 249900,
 '{"max_devices":3,"max_staff":8,"max_items":5000}',
 '{"cloud_sync_enabled":true,"web_access_enabled":true,"restaurant_mode_enabled":false,"whatsapp_bills_enabled":true}',
 1, @now_ms, @now_ms),
('plan-restaurant-plus', 'RESTAURANT_PLUS', 'Restaurant & Cafe Plus', 49900, 449900,
 '{"max_devices":6,"max_staff":20,"max_items":10000}',
 '{"cloud_sync_enabled":true,"web_access_enabled":true,"restaurant_mode_enabled":true,"whatsapp_bills_enabled":true}',
 1, @now_ms, @now_ms)
ON DUPLICATE KEY UPDATE updated_at_ms = VALUES(updated_at_ms);

-- Global Platform Config
INSERT INTO global_config (config_key, value_json, updated_by_admin_id, updated_at_ms)
VALUES
('app_version_gate', '{"latest_version_code":12,"latest_version_name":"1.4.0","min_supported_version_code":8,"release_notes":"Cloud Sync v2, Split Pay, and GSTR-1 Export"}', 'admin-founder-001', @now_ms),
('feature_flags', '{"cloud_sync_v2":100,"whatsapp_receipt_pdf":100,"upi_dynamic_qr":100,"kds_audio_chime":80,"ai_menu_ocr":50}', 'admin-founder-001', @now_ms),
('maintenance_mode', '{"enabled":false,"banner":"Scheduled maintenance tonight 02:00-02:15 IST. Android offline billing continues uninterrupted."}', 'admin-founder-001', @now_ms)
ON DUPLICATE KEY UPDATE updated_at_ms = VALUES(updated_at_ms);

-- Founder & Co-Founder Platform Admins (placeholder bcrypt hash for 'password' — replace via PHP password_hash() immediately before deploying!)
INSERT INTO platform_admins (id, name, email, phone, password_hash, role, totp_secret, totp_enabled, is_active, created_at_ms, updated_at_ms)
VALUES
('admin-founder-001', 'Aarav Sharma', 'founder@sngpos.in', '+919800000001', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'FOUNDER', 'JBSWY3DPEHPK3PXP', 1, 1, @now_ms, @now_ms),
('admin-cofounder-002', 'Rohan Verma', 'cofounder@sngpos.in', '+919800000002', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'CO_FOUNDER', 'JBSWY3DPEHPK3PXQ', 1, 1, @now_ms, @now_ms)
ON DUPLICATE KEY UPDATE updated_at_ms = VALUES(updated_at_ms);

-- Demo Promo Coupon
INSERT INTO promo_coupons (id, code, discount_type, discount_value, max_uses, used_count, is_active, created_at_ms, updated_at_ms)
VALUES ('coupon-launch50', 'LAUNCH50', 'PERCENT', 50, 500, 38, 1, @now_ms, @now_ms)
ON DUPLICATE KEY UPDATE updated_at_ms = VALUES(updated_at_ms);
