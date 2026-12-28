-- =============================================================================
-- GST Billing Software — MySQL / MariaDB Schema (InnoDB, utf8mb4)
-- Compatible with MySQL 8.0+ and MariaDB 10.6+ (Hostinger Shared Hosting)
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- -----------------------------------------------------------------------------
-- 1. Accounts (Tenant / Workspace boundary)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS accounts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Users (Owner, Admin, Staff with granular permissions matching staffAccess.js)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('owner', 'admin', 'staff') NOT NULL DEFAULT 'staff',
    -- JSON array of permission ticks: ["sell","editBills","delete","purchases","stock","reports","balances","settings","backups"]
    permissions_json LONGTEXT NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    last_login_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_account (account_id),
    CONSTRAINT fk_users_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. DB-backed Sessions (secure & reliable on shared hosting)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
    id CHAR(64) PRIMARY KEY,               -- SHA-256 hash of cookie token (raw token never stored)
    user_id BIGINT UNSIGNED NOT NULL,
    account_id BIGINT UNSIGNED NOT NULL,
    csrf_token CHAR(64) NOT NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_sessions_user (user_id),
    KEY idx_sessions_expires (expires_at),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_sessions_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Login Rate Limiting / Lockout
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS login_attempts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    ip_address VARCHAR(45) NOT NULL,
    succeeded TINYINT(1) NOT NULL DEFAULT 0,
    attempted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_login_attempts_lookup (email, ip_address, attempted_at),
    KEY idx_login_attempts_ip (ip_address, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. Business Profiles (multi-business / multi-GSTIN)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
    id VARCHAR(120) NOT NULL,
    account_id BIGINT UNSIGNED NOT NULL,
    business_name VARCHAR(200) NOT NULL DEFAULT '',
    gstin VARCHAR(32) NOT NULL DEFAULT '',
    is_active TINYINT(1) NOT NULL DEFAULT 0,
    hide_pin_hash VARCHAR(255) NULL,
    payload_json LONGTEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, id),
    KEY idx_profiles_gstin (account_id, gstin),
    KEY idx_profiles_active (account_id, is_active),
    CONSTRAINT fk_profiles_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. Bills / Invoices (soft-delete via deleted_at replaces data/trash/)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bills (
    id VARCHAR(150) NOT NULL,
    account_id BIGINT UNSIGNED NOT NULL,
    invoice_number VARCHAR(120) NOT NULL DEFAULT '',
    invoice_type VARCHAR(40) NOT NULL DEFAULT 'tax-invoice',
    invoice_date DATE NULL,
    client_name VARCHAR(200) NOT NULL DEFAULT '',
    owner_gstin VARCHAR(32) NOT NULL DEFAULT '',
    owner_name VARCHAR(200) NOT NULL DEFAULT '',
    status VARCHAR(30) NOT NULL DEFAULT 'unpaid',
    total_amount DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    paid_amount DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    payload_json LONGTEXT NOT NULL,
    deleted_at DATETIME NULL,
    created_at DATETIME NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, id),
    KEY idx_bills_date (account_id, deleted_at, invoice_date),
    KEY idx_bills_owner (account_id, owner_gstin, owner_name(100)),
    KEY idx_bills_status (account_id, deleted_at, status),
    KEY idx_bills_client (account_id, client_name(100)),
    CONSTRAINT fk_bills_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. Generic Business Collections (uniform indexed + lossless JSON storage)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS records (
    collection VARCHAR(40) NOT NULL,
    id VARCHAR(150) NOT NULL,
    account_id BIGINT UNSIGNED NOT NULL,
    owner_gstin VARCHAR(32) NOT NULL DEFAULT '',
    owner_name VARCHAR(200) NOT NULL DEFAULT '',
    name_sort VARCHAR(200) NOT NULL DEFAULT '',
    record_date DATE NULL,
    payload_json LONGTEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, collection, id),
    KEY idx_records_list (account_id, collection, owner_gstin),
    KEY idx_records_date (account_id, collection, record_date),
    KEY idx_records_name (account_id, collection, name_sort(100)),
    CONSTRAINT fk_records_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Note: collections stored in `records`:
--   clients, suppliers, products, templates, expenses, recurring, receipts,
--   purchases, purchase-orders, debit-notes, productions, stock-adjustments,
--   cash-book, transfers, bank-statements, staff, attendance, job-work, client-material

-- -----------------------------------------------------------------------------
-- 8. Meta Key-Value Store (settings, series, periodLock, etc.)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS meta_kv (
    account_id BIGINT UNSIGNED NOT NULL,
    meta_key VARCHAR(190) NOT NULL,
    value_json LONGTEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, meta_key),
    CONSTRAINT fk_meta_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 9. Atomic Counters (SELECT ... FOR UPDATE prevents duplicate invoice numbers)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS counters (
    account_id BIGINT UNSIGNED NOT NULL,
    counter_key VARCHAR(190) NOT NULL,
    current_value BIGINT UNSIGNED NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, counter_key),
    CONSTRAINT fk_counters_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 10. Mirrored Browser Preferences
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS local_prefs (
    account_id BIGINT UNSIGNED NOT NULL,
    pref_key VARCHAR(190) NOT NULL,
    pref_value LONGTEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, pref_key),
    CONSTRAINT fk_prefs_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 11. Edit History (Audit Log replacing data/edit-history/*.jsonl)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS edit_history (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NULL,
    at_time DATETIME(3) NOT NULL,
    kind VARCHAR(40) NOT NULL,
    action VARCHAR(40) NOT NULL,
    record_id VARCHAR(150) NOT NULL DEFAULT '',
    record_number VARCHAR(120) NOT NULL DEFAULT '',
    record_date VARCHAR(20) NOT NULL DEFAULT '',
    business_key VARCHAR(200) NOT NULL DEFAULT '',
    total_before DECIMAL(18, 2) NULL,
    date_before VARCHAR(20) NULL,
    total_after DECIMAL(18, 2) NULL,
    source VARCHAR(20) NOT NULL DEFAULT 'web',
    KEY idx_history_account_time (account_id, at_time DESC),
    KEY idx_history_business (account_id, business_key),
    CONSTRAINT fk_history_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 12. Pictures Metadata (binary files live on disk in STORAGE_PATH/pictures/)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pictures (
    account_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(80) NOT NULL,
    mime_type VARCHAR(40) NOT NULL,
    size_bytes INT UNSIGNED NOT NULL DEFAULT 0,
    sha256 CHAR(64) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, name),
    CONSTRAINT fk_pictures_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 13. Error Logs
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS error_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id BIGINT UNSIGNED NULL,
    source VARCHAR(40) NOT NULL DEFAULT 'server',
    message TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_errors_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 14. Server Notifications & Reminders (cross-device bell sync + cron alerts)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id BIGINT UNSIGNED NOT NULL,
    business_key VARCHAR(200) NOT NULL DEFAULT '',
    title VARCHAR(180) NOT NULL,
    body VARCHAR(500) NOT NULL DEFAULT '',
    category ENUM('info', 'warn', 'danger', 'reminder', 'system') NOT NULL DEFAULT 'info',
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_notifs_account (account_id, is_read, created_at DESC),
    CONSTRAINT fk_notifs_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
