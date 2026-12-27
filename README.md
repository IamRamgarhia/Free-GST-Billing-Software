# GST Billing Software — Web Edition (PHP + MySQL + Auth)

Self-hosted **GST Billing & Invoicing Software** built with **React 19 + Vite 7** on the frontend and a **zero-dependency PHP 8.2+ PDO + MySQL/MariaDB** backend — designed to run on **Hostinger shared hosting** (and locally with WAMP/XAMPP/PHP) with **server-side authentication**, **granular staff permissions**, **`.env` secret management**, and **one-click SQL schema/backup export**.

> Based on the open-source MIT-licensed **Free GST Billing Software** (`v1.10.90`) by DiceCodes. Upstream auto-updating has been **disabled by default** and repointed to this repository (`gdc137/GST-Billing-Software`).

---

## Features

- **GST Invoicing & Documents:** Tax Invoice, Quotation, Sales Order, Proforma / Estimate, Bill of Supply, Composition Bill, Credit Note, Delivery Challan, recurring templates, UPI QR codes, logo/signature/stamp, A4 & thermal receipts (58 / 80 mm).
- **GST & Tax Compliance:** GSTR-1 & GSTR-3B JSON/CSV exports, GSTR-2B reconciliation, e-Way Bill & e-Invoice JSON, TDS / TCS reports (Form 26Q / 27EQ), Income Tax computation (old vs new regime).
- **Inventory & Accounting:** Products, stock adjustments, serial/batch tracking, purchases, purchase orders, debit notes, suppliers, clients, receipts, expenses, cash book, bank statement matching, P&L, Balance Sheet, aging & statements.
- **Multi-Business & Multi-Currency:** Multiple GSTIN profiles with separate books, 23 countries and 20 currencies.
- **Web Security & Auth (new):**
  - Email + password login (`Argon2id` / `bcrypt`) with **HttpOnly, SameSite=Lax, Secure DB-backed sessions**.
  - **CSRF token** verification on all state-changing API requests (`POST`, `PUT`, `DELETE`).
  - **Login rate limiting / temporary lockout** (`login_attempts` table).
  - **Staff accounts & granular RBAC** matching `src/utils/staffAccess.js` (`sell`, `editBills`, `delete`, `purchases`, `stock`, `reports`, `balances`, `settings`, `backups`).
  - **No API response caching** in the Service Worker for web builds (`npm run build:web`).
- **MySQL Storage & SQL Export (new):**
  - Atomic invoice/PO/DN/receipt numbering using MySQL transactions (`SELECT ... FOR UPDATE`).
  - Downloadable empty schema: [backend/database/schema.sql](backend/database/schema.sql) (or `GET /api/schema/sql`).
  - Full downloadable `.sql` backup (schema + workspace data) from **Settings → Privacy & Security**, via `GET /api/export/sql`, or CLI (`php backend/scripts/export-sql.php`).
  - Lossless JSON export/import and CLI migration script from legacy desktop backups.
- **Central `.env` Configuration:** Single `.env` file (gitignored) manages DB credentials, `APP_KEY`, session cookies, rate limits, `STORAGE_PATH`, `CRON_SECRET`, and optional SMTP/Google Drive settings.

---

## Project Structure

```text
├── .env.example                 # Environment configuration template
├── backend/                     # Keep PRIVATE (above public_html on Hostinger)
│   ├── .htaccess                # Denies all direct HTTP access
│   ├── config/
│   │   ├── env.php              # Dependency-free .env loader
│   │   └── db.php               # Singleton PDO connection (utf8mb4, prepared statements)
│   ├── database/
│   │   └── schema.sql           # Complete MySQL / MariaDB schema (13 InnoDB tables)
│   ├── scripts/
│   │   ├── seed-admin.php       # One-time CLI owner account creator
│   │   ├── import-json-backup.php  # Import desktop JSON backup into MySQL
│   │   ├── export-sql.php       # CLI full .sql backup exporter
│   │   └── cron-recurring.php   # Hostinger cron job for recurring templates
│   └── src/
│       ├── Auth.php             # Sessions, password hashing, CSRF, rate limiting, RBAC
│       ├── Response.php         # Safe JSON responses & error logging
│       ├── Router.php           # Lightweight API router
│       ├── Validator.php        # Input & key validation
│       ├── Helpers/Pictures.php # Deduplicated image storage (STORAGE_PATH/pictures/)
│       └── Controllers/         # Auth, Data, Media & System controllers
├── public_api/
│   └── index.php                # PHP API front controller (deploy as public_html/api/index.php)
├── deploy/
│   ├── public_html.htaccess     # Hostinger HTTPS, security headers, /api & SPA routing
│   ├── local-router.php         # Local PHP built-in server router for dev/testing
│   └── HOSTINGER_DEPLOY.md      # Full Hostinger shared hosting deployment guide
├── src/                         # React 19 frontend (includes LoginPage, WebAuthGate, WebUsersSettings)
├── server.js                    # Legacy desktop-only local Express server (127.0.0.1)
└── dist/                        # Built web frontend (output of npm run build:web)
```

---

## Database Setup & SQL Download

### Manual MySQL / phpMyAdmin Import
1. Create a database named `gst_billing` with collation `utf8mb4_unicode_ci`.
2. Import **[backend/database/schema.sql](backend/database/schema.sql)** in phpMyAdmin (or via CLI):
   ```bash
   mysql -u root -p gst_billing < backend/database/schema.sql
   ```

### Downloading / Exporting `.sql` Files Anytime
Once signed in, open **Settings → Privacy & Security → MySQL Database & SQL Export**:
- **Download Empty Schema (`.sql`)** (`GET /api/schema/sql`) — downloads `gst_billing_schema.sql` for setting up a fresh database manually.
- **Export Full Backup (`.sql`)** (`GET /api/export/sql`, **owner only**) — downloads `gst_billing_backup_YYYY-MM-DD_HH-i-s.sql` containing all table definitions and your workspace data (excludes live `sessions` and `login_attempts`).
- **CLI Export:**
  ```bash
  php backend/scripts/export-sql.php
  # or to a specific path:
  php backend/scripts/export-sql.php /path/to/my-backup.sql --account=1
  ```

---

## Local Testing (Windows / WAMP64 / XAMPP)

1. **Install dependencies and build the web frontend:**
   ```bash
   npm install
   npm run build:web
   ```
2. **Configure `.env`:**
   ```bash
   cp .env.example .env
   ```
   Fill in `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, and generate random secrets:
   ```bash
   php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
   ```
3. **Start MySQL** (e.g., WAMP64 / XAMPP) and import `backend/database/schema.sql` into `gst_billing`:
   ```powershell
   & "C:\wamp64\bin\mysql\mysql8.4.7\bin\mysql.exe" -u root -e "CREATE DATABASE IF NOT EXISTS gst_billing CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   Get-Content backend\database\schema.sql -Raw | & "C:\wamp64\bin\mysql\mysql8.4.7\bin\mysql.exe" -u root gst_billing
   ```
4. **Start the local PHP server (serves both `dist/` and `/api/*`):**
   ```powershell
   cd D:\WorkSpace\Code\my-projects\GST-Billing-Software
   & "C:\wamp64\bin\php\php8.2.29\php.exe" -S 127.0.0.1:8000 "D:\WorkSpace\Code\my-projects\GST-Billing-Software\deploy\local-router.php"
   ```
   *(Use `cd` to the project root first or pass the full absolute path to `deploy\local-router.php`, otherwise PHP will report `Failed opening required 'deploy/local-router.php'`.)*
5. Open **http://127.0.0.1:8000** in your browser. On first run with zero users, the **Create Owner Account** screen appears automatically.

---

## Deploying to Hostinger Shared Hosting

Follow the complete step-by-step checklist in **[deploy/HOSTINGER_DEPLOY.md](deploy/HOSTINGER_DEPLOY.md)**.

Quick overview:
1. Upload `backend/` **one level above `public_html/`** (keeps `.env`, PHP code, and uploaded files private).
2. Upload `dist/*` to `public_html/`, `public_api/index.php` to `public_html/api/index.php`, and `deploy/public_html.htaccess` to `public_html/.htaccess`.
3. Select **PHP 8.2 / 8.3** in hPanel, create a MySQL DB, and import `backend/database/schema.sql` in phpMyAdmin.
4. Copy `.env.example` to `backend/.env` with `APP_ENV=production`, `APP_DEBUG=false`, `SESSION_SECURE=true`, and your Hostinger MySQL credentials.
5. Add an hourly Cron Job: `php /home/<user>/backend/scripts/cron-recurring.php`.

---

## Available Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run build:web` | Build production web bundle (`dist/`) with auth gate & no API SW caching |
| `npm run lint` | Run ESLint across JS/JSX files |
| `npm run test:unit` | Run unit tests |
| `npm start` | Legacy desktop mode (local Express on `http://localhost:47371`) |
| `php backend/scripts/seed-admin.php` | Create initial owner account from `.env` |
| `php backend/scripts/export-sql.php` | Export full MySQL `.sql` backup |
| `php backend/scripts/import-json-backup.php <file.json>` | Import desktop JSON backup into MySQL |

---

## Security Notes

- **Never commit `.env`**, database backups (`*.sql`), or `backend/storage/` to Git.
- Always keep `UPDATER_ENABLED=false` in hosted deployments (updates are deployed via Git/FTP, not in-app executables).
- Keep `ALLOW_PUBLIC_REGISTRATION=false` for single-business deployments.
- Original upstream security policy: [SECURITY.md](SECURITY.md).

## License

[MIT License](LICENSE) — originally created by DiceCodes; web/PHP/MySQL/Auth adaptation maintained in `gdc137/GST-Billing-Software`.
