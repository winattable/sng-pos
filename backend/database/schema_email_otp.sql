-- Email OTP table for ID + Password + Email OTP login (PHPMailer)
CREATE TABLE IF NOT EXISTS email_otps (
  id VARCHAR(64) PRIMARY KEY,
  email VARCHAR(191) NOT NULL,
  otp_hash VARCHAR(64) NOT NULL,
  expires_at_ms BIGINT NOT NULL,
  used_at_ms BIGINT NULL,
  created_at_ms BIGINT NOT NULL,
  INDEX idx_email_otps_email (email, created_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
