<?php
declare(strict_types=1);

/**
 * Media, backup/export/import, PDF storage, health, and desktop-route stubs.
 */
final class MediaAndSystemController
{
    private const COLLECTION_EXPORT_MAP = [
        'clients'           => 'clients',
        'templates'         => 'termsTemplates',
        'products'          => 'products',
        'expenses'          => 'expenses',
        'recurring'         => 'recurring',
        'receipts'          => 'receipts',
        'purchases'         => 'purchases',
        'productions'       => 'productions',
        'purchase-orders'   => 'purchaseOrders',
        'debit-notes'       => 'debitNotes',
        'suppliers'         => 'suppliers',
        'stock-adjustments' => 'stockAdjustments',
        'cash-book'         => 'cashBook',
        'bank-statements'   => 'bankStatements',
        'transfers'         => 'transfers',
        'staff'             => 'staff',
        'attendance'        => 'attendance',
        'job-work'          => 'jobWork',
        'client-material'   => 'clientMaterial',
    ];

    public static function servePicture(array $params): void
    {
        $user = Auth::requireAuth(false);
        $name = (string) ($params['name'] ?? '');
        if (!preg_match(Pictures::NAME_RE, $name)) {
            http_response_code(404);
            exit;
        }
        $path = Pictures::dir($user['accountId']) . DIRECTORY_SEPARATOR . $name;
        if (!is_file($path)) {
            http_response_code(404);
            header('Cache-Control: no-store');
            exit;
        }
        header('Content-Type: ' . Pictures::mimeFor($name));
        header('Cache-Control: private, max-age=31536000, immutable');
        header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox");
        header('X-Content-Type-Options: nosniff');
        header('Content-Length: ' . filesize($path));
        readfile($path);
        exit;
    }

    public static function picturesToSlim(): void
    {
        Auth::requireAuth(false);
        Response::json(['names' => []]);
    }

    public static function exportAll(): void
    {
        $user = Auth::requireAuth(false);
        Auth::requireAny($user, ['backups'], "Your login can't export backups.");
        $accountId = $user['accountId'];
        $pdo = DB::conn();

        $bundle = self::buildExportArray($pdo, $accountId);
        Response::json($bundle);
    }

    /**
     * Download the empty database schema (backend/database/schema.sql).
     */
    public static function downloadSchemaSql(): void
    {
        $user = Auth::requireAuth(false);
        Auth::requireAny($user, ['backups'], "Your login can't download database files.");

        $schemaFile = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'schema.sql';
        if (!is_file($schemaFile)) {
            Response::error('schema.sql not found on server.', 404, 'not-found');
        }

        header('Content-Type: application/sql; charset=utf-8');
        header('Content-Disposition: attachment; filename="gst_billing_schema.sql"');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('Content-Length: ' . filesize($schemaFile));
        readfile($schemaFile);
        exit;
    }

    /**
     * Export full MySQL dump (schema + account data) as a downloadable .sql file.
     * Owner-only because it includes account user records (excludes live sessions & login_attempts).
     */
    public static function exportSql(): void
    {
        $user = Auth::requireAuth(false);
        Auth::requireOwner($user, 'Only the owner can export a full SQL backup.');

        $sql = self::buildSqlDump(DB::conn(), (int) $user['accountId']);
        $fileName = 'gst_billing_backup_' . date('Y-m-d_H-i-s') . '.sql';

        header('Content-Type: application/sql; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $fileName . '"');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('Content-Length: ' . strlen($sql));
        echo $sql;
        exit;
    }

    /**
     * Generate a phpMyAdmin-compatible SQL dump for one workspace/account.
     */
    public static function buildSqlDump(PDO $pdo, int $accountId): string
    {
        $tables = [
            'accounts', 'users', 'sessions', 'login_attempts',
            'profiles', 'bills', 'records', 'meta_kv',
            'counters', 'local_prefs', 'edit_history', 'pictures', 'error_logs',
            'notifications',
        ];
        // Live session tokens & failed-attempt logs are intentionally excluded from data rows
        $schemaOnly = ['sessions', 'login_attempts'];

        $lines = [
            '-- =============================================================================',
            '-- GST Billing Software — MySQL Backup Dump',
            '-- Generated: ' . date('c'),
            '-- Account ID: ' . $accountId,
            '-- Import via phpMyAdmin or: mysql -u <user> -p <db_name> < backup.sql',
            '-- =============================================================================',
            '',
            'SET NAMES utf8mb4;',
            'SET FOREIGN_KEY_CHECKS = 0;',
            '',
        ];

        foreach ($tables as $table) {
            $check = $pdo->query("SHOW TABLES LIKE " . $pdo->quote($table));
            if (!$check || !$check->fetchColumn()) {
                continue;
            }
            $createRow = $pdo->query("SHOW CREATE TABLE `{$table}`")->fetch(PDO::FETCH_NUM);
            if ($createRow && isset($createRow[1])) {
                $createSql = preg_replace('/^CREATE TABLE /i', 'CREATE TABLE IF NOT EXISTS ', (string) $createRow[1]) ?? (string) $createRow[1];
                $lines[] = "-- Table: `{$table}`";
                $lines[] = $createSql . ';';
                $lines[] = '';
            }

            if (in_array($table, $schemaOnly, true)) {
                continue;
            }

            if ($table === 'accounts') {
                $stmt = $pdo->prepare('SELECT * FROM `accounts` WHERE `id` = ?');
                $stmt->execute([$accountId]);
            } elseif ($table === 'error_logs') {
                $stmt = $pdo->prepare('SELECT * FROM `error_logs` WHERE `account_id` = ? OR `account_id` IS NULL');
                $stmt->execute([$accountId]);
            } else {
                $stmt = $pdo->prepare("SELECT * FROM `{$table}` WHERE `account_id` = ?");
                $stmt->execute([$accountId]);
            }

            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
            if (!$rows) {
                continue;
            }

            $cols = array_map(fn (string $c) => "`{$c}`", array_keys($rows[0]));
            $colList = implode(', ', $cols);

            foreach ($rows as $row) {
                $vals = [];
                foreach ($row as $v) {
                    if ($v === null) {
                        $vals[] = 'NULL';
                    } elseif (is_int($v) || is_float($v)) {
                        $vals[] = (string) $v;
                    } else {
                        $vals[] = $pdo->quote((string) $v);
                    }
                }
                $lines[] = "REPLACE INTO `{$table}` ({$colList}) VALUES (" . implode(', ', $vals) . ');';
            }
            $lines[] = '';
        }

        $lines[] = 'SET FOREIGN_KEY_CHECKS = 1;';
        $lines[] = '';

        return implode("\n", $lines);
    }

    /**
     * @return array<string, mixed>
     */
    public static function buildExportArray(PDO $pdo, int $accountId): array
    {
        $out = [
            'bills' => [],
            'profile' => null,
            'profiles' => [],
            'meta' => [],
            'pictures' => Pictures::exportAll($accountId),
            'exportedAt' => date('c'),
        ];

        $bStmt = $pdo->prepare('SELECT payload_json FROM bills WHERE account_id = ? AND deleted_at IS NULL');
        $bStmt->execute([$accountId]);
        foreach ($bStmt->fetchAll() as $r) {
            $b = json_decode((string) $r['payload_json'], true);
            if (is_array($b)) {
                $out['bills'][] = $b;
            }
        }

        $pStmt = $pdo->prepare('SELECT id, is_active, payload_json FROM profiles WHERE account_id = ?');
        $pStmt->execute([$accountId]);
        foreach ($pStmt->fetchAll() as $r) {
            $p = json_decode((string) $r['payload_json'], true);
            if (!is_array($p)) {
                continue;
            }
            unset($p['hideLock']);
            if ((int) $r['is_active'] === 1) {
                $out['profile'] = $p;
            }
            if ($r['id'] !== 'active_profile') {
                $out['profiles'][] = $p;
            }
        }

        foreach (self::COLLECTION_EXPORT_MAP as $collection => $jsonKey) {
            $out[$jsonKey] = [];
            $stmt = $pdo->prepare('SELECT payload_json FROM records WHERE account_id = ? AND collection = ?');
            $stmt->execute([$accountId, $collection]);
            foreach ($stmt->fetchAll() as $r) {
                $item = json_decode((string) $r['payload_json'], true);
                if (is_array($item)) {
                    $out[$jsonKey][] = $item;
                }
            }
        }

        $mStmt = $pdo->prepare('SELECT meta_key, value_json FROM meta_kv WHERE account_id = ?');
        $mStmt->execute([$accountId]);
        foreach ($mStmt->fetchAll() as $r) {
            $k = (string) $r['meta_key'];
            if (in_array(strtolower($k), ['applock', 'stafflogins'], true)) {
                continue;
            }
            $out['meta'][$k] = json_decode((string) $r['value_json'], true);
        }

        $cStmt = $pdo->prepare('SELECT counter_key, current_value FROM counters WHERE account_id = ?');
        $cStmt->execute([$accountId]);
        foreach ($cStmt->fetchAll() as $r) {
            $out['meta'][(string) $r['counter_key']] = (int) $r['current_value'];
        }

        return $out;
    }

    public static function importAll(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['backups'], "Your login can't restore or import backups.");
        $maxMb = max(5, Env::int('MAX_IMPORT_MB', 25));
        $data = Response::readJson($maxMb);
        $overwrite = in_array((string) ($_GET['overwrite'] ?? ''), ['1', 'true'], true);

        $counts = self::importArrayIntoAccount(DB::conn(), $user['accountId'], $data, $overwrite);
        Response::json($counts);
    }

    /**
     * Lossless import shared by POST /api/import and scripts/import-json-backup.php.
     *
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public static function importArrayIntoAccount(PDO $pdo, int $accountId, array $data, bool $overwrite): array
    {
        // Pictures first so records never point to missing files
        if (is_array($data['pictures'] ?? null)) {
            foreach ($data['pictures'] as $name => $b64) {
                if (is_string($name) && is_string($b64) && preg_match(Pictures::NAME_RE, $name)) {
                    $bytes = base64_decode($b64, true);
                    if ($bytes !== false) {
                        try {
                            Pictures::saveBytes($accountId, $name, $bytes);
                        } catch (Throwable) {
                            // Skip invalid image entries
                        }
                    }
                }
            }
        }

        $counts = ['billCount' => 0, 'billSkipped' => 0, 'hasProfile' => !empty($data['profile'])];

        DB::transaction(function (PDO $tx) use ($accountId, $data, $overwrite, &$counts): void {
            if (is_array($data['profile'] ?? null)) {
                $p = Pictures::pull($accountId, $data['profile']);
                unset($p['hideLock']);
                $pid = isset($p['id']) && is_string($p['id']) && trim($p['id']) !== '' ? Validator::sanitizeId($p['id'], 'biz_') : 'active_profile';
                $tx->prepare('UPDATE profiles SET is_active = 0 WHERE account_id = ?')->execute([$accountId]);
                $tx->prepare(
                    'INSERT INTO profiles (account_id, id, business_name, gstin, is_active, payload_json)
                     VALUES (?, ?, ?, ?, 1, ?)
                     ON DUPLICATE KEY UPDATE business_name = VALUES(business_name), gstin = VALUES(gstin), is_active = 1, payload_json = VALUES(payload_json)'
                )->execute([$accountId, $pid, substr((string) ($p['businessName'] ?? ''), 0, 200), substr(strtoupper(trim((string) ($p['gstin'] ?? ''))), 0, 32), json_encode($p, JSON_UNESCAPED_UNICODE)]);
            }

            foreach (($data['profiles'] ?? []) as $p) {
                if (!is_array($p) || empty($p['id'])) {
                    continue;
                }
                $p = Pictures::pull($accountId, $p);
                unset($p['hideLock']);
                $pid = Validator::sanitizeId((string) $p['id'], 'biz_');
                $sql = $overwrite
                    ? 'INSERT INTO profiles (account_id, id, business_name, gstin, is_active, payload_json) VALUES (?, ?, ?, ?, 0, ?) ON DUPLICATE KEY UPDATE business_name = VALUES(business_name), gstin = VALUES(gstin), payload_json = VALUES(payload_json)'
                    : 'INSERT IGNORE INTO profiles (account_id, id, business_name, gstin, is_active, payload_json) VALUES (?, ?, ?, ?, 0, ?)';
                $tx->prepare($sql)->execute([$accountId, $pid, substr((string) ($p['businessName'] ?? ''), 0, 200), substr(strtoupper(trim((string) ($p['gstin'] ?? ''))), 0, 32), json_encode($p, JSON_UNESCAPED_UNICODE)]);
            }

            foreach (($data['bills'] ?? []) as $bill) {
                if (!is_array($bill) || empty($bill['id'])) {
                    continue;
                }
                $id = substr((string) $bill['id'], 0, 150);
                if (!$overwrite) {
                    $chk = $tx->prepare('SELECT 1 FROM bills WHERE account_id = ? AND id = ? LIMIT 1');
                    $chk->execute([$accountId, $id]);
                    if ($chk->fetch()) {
                        $counts['billSkipped']++;
                        continue;
                    }
                }
                $bill = Pictures::pull($accountId, $bill);
                $seller = $bill['data']['profile'] ?? [];
                $invDate = Validator::isDate((string) ($bill['invoiceDate'] ?? '')) ? (string) $bill['invoiceDate'] : null;
                $createdSql = isset($bill['createdAt']) ? date('Y-m-d H:i:s', strtotime((string) $bill['createdAt']) ?: time()) : date('Y-m-d H:i:s');
                $tx->prepare(
                    'INSERT INTO bills (account_id, id, invoice_number, invoice_type, invoice_date, client_name, owner_gstin, owner_name, status, total_amount, paid_amount, currency, payload_json, deleted_at, created_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
                     ON DUPLICATE KEY UPDATE invoice_number=VALUES(invoice_number), invoice_type=VALUES(invoice_type), invoice_date=VALUES(invoice_date), client_name=VALUES(client_name), owner_gstin=VALUES(owner_gstin), owner_name=VALUES(owner_name), status=VALUES(status), total_amount=VALUES(total_amount), paid_amount=VALUES(paid_amount), currency=VALUES(currency), payload_json=VALUES(payload_json), deleted_at=NULL'
                )->execute([
                    $accountId,
                    $id,
                    substr((string) ($bill['invoiceNumber'] ?? $id), 0, 120),
                    substr((string) ($bill['invoiceType'] ?? 'tax-invoice'), 0, 40),
                    $invDate,
                    substr((string) ($bill['clientName'] ?? ''), 0, 200),
                    substr(strtoupper(trim((string) ($bill['ownerGstin'] ?? $seller['gstin'] ?? ''))), 0, 32),
                    substr(trim((string) ($bill['ownerName'] ?? $seller['businessName'] ?? '')), 0, 200),
                    substr((string) ($bill['status'] ?? 'unpaid'), 0, 30),
                    (float) ($bill['totalAmount'] ?? $bill['data']['totals']['total'] ?? 0),
                    (float) ($bill['paidAmount'] ?? 0),
                    substr((string) ($bill['currency'] ?? 'INR'), 0, 10),
                    json_encode($bill, JSON_UNESCAPED_UNICODE),
                    $createdSql,
                ]);
                $counts['billCount']++;
            }

            foreach (self::COLLECTION_EXPORT_MAP as $collection => $jsonKey) {
                $okKey = $jsonKey . 'Count';
                $skKey = $jsonKey . 'Skipped';
                $counts[$okKey] = 0;
                $counts[$skKey] = 0;
                foreach (($data[$jsonKey] ?? []) as $item) {
                    if (!is_array($item) || empty($item['id'])) {
                        continue;
                    }
                    $id = substr((string) $item['id'], 0, 150);
                    if (!$overwrite) {
                        $chk = $tx->prepare('SELECT 1 FROM records WHERE account_id = ? AND collection = ? AND id = ? LIMIT 1');
                        $chk->execute([$accountId, $collection, $id]);
                        if ($chk->fetch()) {
                            $counts[$skKey]++;
                            continue;
                        }
                    }
                    $item = Pictures::pull($accountId, $item);
                    $dateStr = (string) ($item['date'] ?? $item['purchaseDate'] ?? $item['receiptDate'] ?? $item['expenseDate'] ?? '');
                    $recDate = Validator::isDate($dateStr) ? $dateStr : null;
                    $tx->prepare(
                        'INSERT INTO records (account_id, collection, id, owner_gstin, owner_name, name_sort, record_date, payload_json)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                         ON DUPLICATE KEY UPDATE owner_gstin=VALUES(owner_gstin), owner_name=VALUES(owner_name), name_sort=VALUES(name_sort), record_date=VALUES(record_date), payload_json=VALUES(payload_json)'
                    )->execute([
                        $accountId,
                        $collection,
                        $id,
                        substr(strtoupper(trim((string) ($item['ownerGstin'] ?? ''))), 0, 32),
                        substr(trim((string) ($item['ownerName'] ?? '')), 0, 200),
                        substr((string) ($item['name'] ?? $item['productName'] ?? $item['description'] ?? ''), 0, 200),
                        $recDate,
                        json_encode($item, JSON_UNESCAPED_UNICODE),
                    ]);
                    $counts[$okKey]++;
                }
            }

            if (is_array($data['meta'] ?? null)) {
                foreach ($data['meta'] as $k => $v) {
                    if (!is_string($k) || !Validator::isSafeKey($k)) {
                        continue;
                    }
                    if (in_array(strtolower($k), ['applock', 'stafflogins', 'backupfolder', 'companybackupfolders', 'periodlock'], true)) {
                        continue;
                    }
                    if (str_starts_with($k, 'counter_')) {
                        $num = max(0, (int) $v);
                        $tx->prepare(
                            'INSERT INTO counters (account_id, counter_key, current_value) VALUES (?, ?, ?)
                             ON DUPLICATE KEY UPDATE current_value = GREATEST(current_value, VALUES(current_value))'
                        )->execute([$accountId, $k, $num]);
                    } else {
                        $sql = $overwrite
                            ? 'INSERT INTO meta_kv (account_id, meta_key, value_json) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)'
                            : 'INSERT IGNORE INTO meta_kv (account_id, meta_key, value_json) VALUES (?, ?, ?)';
                        $tx->prepare($sql)->execute([$accountId, $k, json_encode($v, JSON_UNESCAPED_UNICODE)]);
                    }
                }
            }
        });

        return $counts;
    }

    // ---- Server PDF storage (optional copy under STORAGE_PATH/pdfs/{accountId})
    public static function savePdf(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['sell', 'editBills']);
        $raw = Response::readRaw(max(1, Env::int('MAX_PDF_MB', 20)));
        if (substr($raw, 0, 5) !== '%PDF-') {
            Response::error('Invalid PDF file', 400, 'bad-request');
        }
        $name = Validator::safeFileName((string) ($_GET['name'] ?? ('invoice-' . time() . '.pdf')));
        if (!str_ends_with(strtolower($name), '.pdf')) {
            $name .= '.pdf';
        }
        $company = Validator::safeFileName((string) ($_GET['company'] ?? $_GET['client'] ?? 'General'));
        $year = preg_match('/^\d{4}$/', (string) ($_GET['year'] ?? '')) ? (string) $_GET['year'] : date('Y');
        $month = Validator::safeFileName((string) ($_GET['month'] ?? date('F Y')));

        $dir = Env::storagePath() . DIRECTORY_SEPARATOR . 'pdfs' . DIRECTORY_SEPARATOR . $user['accountId'] . DIRECTORY_SEPARATOR . $company . DIRECTORY_SEPARATOR . $year . DIRECTORY_SEPARATOR . $month;
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        file_put_contents($dir . DIRECTORY_SEPARATOR . $name, $raw, LOCK_EX);
        Response::json(['saved' => true, 'relPath' => "pdfs/{$company}/{$year}/{$month}/{$name}"]);
    }

    // ---- System / Info ------------------------------------------------------
    public static function version(): void
    {
        Response::json(['current' => '1.10.90', 'mode' => 'web-php']);
    }

    public static function health(): void
    {
        try {
            DB::conn()->query('SELECT 1');
            $dbOk = true;
        } catch (Throwable) {
            $dbOk = false;
        }
        Response::json([
            'ok' => $dbOk,
            'version' => '1.10.90',
            'mode' => 'web-php',
            'database' => $dbOk ? 'connected' : 'error',
        ], $dbOk ? 200 : 503);
    }

    public static function checkUpdate(): void
    {
        Response::json([
            'current' => '1.10.90',
            'updateAvailable' => false,
            'disabled' => true,
            'message' => 'Self-hosted web edition — update via deployment instead of in-app auto-updater.',
        ]);
    }

    public static function clientErrors(): void
    {
        $user = Auth::user();
        $body = Response::readJson(1);
        $msg = Validator::redact(substr((string) ($body['message'] ?? 'client-error'), 0, 1000));
        try {
            DB::conn()->prepare('INSERT INTO error_logs (account_id, source, message) VALUES (?, "client", ?)')
                ->execute([$user ? $user['accountId'] : null, $msg]);
        } catch (Throwable) {
            // ignore
        }
        Response::json(['ok' => true]);
    }

    public static function errorsLog(): void
    {
        $user = Auth::requireAuth(false);
        Auth::requireOwner($user);
        $stmt = DB::conn()->prepare('SELECT source, message, created_at FROM error_logs WHERE account_id = ? OR account_id IS NULL ORDER BY created_at DESC LIMIT 50');
        $stmt->execute([$user['accountId']]);
        $lines = array_map(fn (array $r) => "[{$r['created_at']}] [{$r['source']}] {$r['message']}", $stmt->fetchAll());
        Response::json(['lines' => $lines]);
    }

    public static function backupsList(): void
    {
        $user = Auth::requireAuth(false);
        Auth::requireAny($user, ['backups']);
        $dir = Env::storagePath() . DIRECTORY_SEPARATOR . 'backups' . DIRECTORY_SEPARATOR . $user['accountId'];
        $out = [];
        if (is_dir($dir)) {
            foreach (scandir($dir) ?: [] as $f) {
                if (preg_match('/^(\d{4}-\d{2}-\d{2})\.json$/', $f, $m)) {
                    $out[] = ['date' => $m[1], 'createdAt' => date('c', filemtime($dir . DIRECTORY_SEPARATOR . $f) ?: time())];
                }
            }
            usort($out, fn ($a, $b) => strcmp($b['date'], $a['date']));
        }
        Response::json($out);
    }

    public static function backupNow(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['backups']);
        $dir = Env::storagePath() . DIRECTORY_SEPARATOR . 'backups' . DIRECTORY_SEPARATOR . $user['accountId'];
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        $today = date('Y-m-d');
        $bundle = self::buildExportArray(DB::conn(), $user['accountId']);
        file_put_contents($dir . DIRECTORY_SEPARATOR . $today . '.json', json_encode($bundle, JSON_UNESCAPED_UNICODE), LOCK_EX);
        Response::json(['success' => true, 'date' => $today]);
    }

    public static function desktopDisabled(): void
    {
        Response::json([
            'ok' => false,
            'disabled' => true,
            'error' => 'This action is only available in the desktop edition.',
        ], 501);
    }

    public static function folderSafety(): void
    {
        Response::json(['books' => null, 'backups' => [], 'installed' => false, 'platform' => 'web']);
    }

    public static function controlPanelStatus(): void
    {
        $user = Auth::requireAuth(false);
        Response::json([
            'platform' => 'web',
            'arch' => PHP_OS_FAMILY,
            'node' => 'PHP ' . PHP_VERSION,
            'version' => '1.10.90',
            'controlScriptsAvailable' => false,
            'actions' => ['update' => false, 'backup' => false, 'restore' => false, 'move' => false, 'stop' => false],
            'installKind' => 'web',
            'installed' => false,
            'webMode' => true,
            'user' => Auth::publicUser($user),
        ]);
    }
}
