# Hostinger Shared Hosting Deployment Guide (PHP + MySQL + Auth + `.env`)

This guide deploys the **web edition** of GST Billing Software onto **Hostinger shared hosting** using **PHP 8.2+**, **MySQL/MariaDB**, server-side authentication, and a single `.env` file.

---

## 1. Final Folder Layout on Hostinger

Place `backend/` **one level ABOVE `public_html/`** so secrets, `.env`, PHP classes, and uploaded files can never be requested directly from a browser:

```text
/home/<your-hostinger-user>/
├── backend/                     <-- Upload backend/ folder here (PRIVATE)
│   ├── .env                     <-- Copy from .env.example & fill real secrets
│   ├── .htaccess                <-- Denies all direct HTTP access
│   ├── config/
│   ├── database/schema.sql
│   ├── scripts/
│   ├── src/
│   └── storage/                 <-- Writable (0750): pictures/, pdfs/, backups/
└── public_html/                 <-- PUBLIC web root
    ├── .htaccess                <-- Copy from deploy/public_html.htaccess
    ├── index.html               <-- From dist/
    ├── assets/                  <-- From dist/
    ├── icons/                   <-- From dist/
    ├── tesseract/               <-- From dist/ (if OCR is used)
    └── api/
        └── index.php            <-- Copy from public_api/index.php
```

---

## 2. Build the Production Web Frontend (on your PC)

```bash
npm install
npm run build:web
```

> Using `build:web` (instead of `build`) enables `WebAuthGate` (server-side email/password login + CSRF tokens) and disables Workbox caching of authenticated `/api/*` responses.

---

## 3. Set Up MySQL & PHP in Hostinger hPanel

1. **PHP Version:** Go to **Advanced → PHP Configuration** and select **PHP 8.2** or **PHP 8.3**.
   - Ensure extensions `pdo_mysql`, `json`, `mbstring`, `fileinfo`, and `openssl` are enabled (enabled by default on Hostinger).
2. **Create MySQL Database:** Go to **Databases → Management → Create a New MySQL Database**.
   - Note down: **Database Name**, **Username**, **Password**, and **Host** (usually `localhost` or `127.0.0.1`).
3. **Import Schema:** Open **phpMyAdmin** for the new database → **Import** → select `backend/database/schema.sql` → click **Go**.

---

## 4. Configure `.env`

Copy `.env.example` to `/home/<your-hostinger-user>/backend/.env` and set:

```ini
APP_ENV=production
APP_DEBUG=false
APP_URL=https://billing.yourdomain.com
APP_TIMEZONE=Asia/Kolkata
APP_KEY=<generate-64-random-hex-chars>

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=<hostinger-db-name>
DB_USER=<hostinger-db-user>
DB_PASS=<hostinger-db-password>
DB_CHARSET=utf8mb4

SESSION_SECURE=true
SESSION_SAMESITE=Lax
ALLOW_PUBLIC_REGISTRATION=false
CORS_ALLOWED_ORIGINS=

UPDATER_ENABLED=false
STORAGE_PATH=./backend/storage
CRON_SECRET=<generate-48-random-hex-chars>
```

Generate random secrets with:
```bash
php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
```

Set file permissions on `.env` to `0600` (owner read/write only) and `backend/storage/` to `0750`.

---

## 5. Create the First Owner Account

You have two options:

- **Option A (Web UI — easiest):** Open `https://billing.yourdomain.com` in your browser. When the database has zero users, the **Create Owner Account** screen appears automatically.
- **Option B (SSH CLI):** Set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` in `.env`, run:
  ```bash
  php ~/backend/scripts/seed-admin.php
  ```
  Then immediately delete `INITIAL_ADMIN_PASSWORD` from `.env`.

---

## 6. Migrate Existing Local JSON Data (Optional)

If you already have invoices from the desktop app, export a backup JSON from the desktop app (**Settings → Data & Backups → Export JSON**), upload it temporarily to `~/backend/storage/backup.json`, and run via SSH:

```bash
php ~/backend/scripts/import-json-backup.php ~/backend/storage/backup.json --account=1
rm ~/backend/storage/backup.json
```

---

## 7. Set Up Cron Job for Recurring Invoices

In Hostinger hPanel → **Advanced → Cron Jobs**, add an **Hourly** PHP job:

```bash
php /home/<your-hostinger-user>/backend/scripts/cron-recurring.php
```

---

## 8. Post-Deploy Security Checklist

- [ ] `https://billing.yourdomain.com/api/health` returns `{"ok":true,"database":"connected"}`.
- [ ] `https://billing.yourdomain.com/api/bills` (logged out) returns **401**.
- [ ] `https://billing.yourdomain.com/api/export` (logged out) returns **401**.
- [ ] `https://billing.yourdomain.com/.env` returns **403** or **404**.
- [ ] `https://billing.yourdomain.com/backend/.env` returns **403** or **404**.
- [ ] Logging in issues an `HttpOnly; Secure; SameSite=Lax` cookie (`fgsb_session`).
- [ ] State-changing requests without `X-CSRF-Token` return **403**.
- [ ] Staff user created in **Settings → Privacy & Security → Staff accounts** only accesses granted modules.
- [ ] Enable automatic daily **MySQL + File backups** in Hostinger hPanel.
