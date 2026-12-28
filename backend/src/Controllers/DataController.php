<?php
declare(strict_types=1);

/**
 * Core business data API controller backed by MySQL/MariaDB.
 * Matches server.js JSON shapes so the React frontend works with minimal changes.
 */
final class DataController
{
    /** @var array<string, array{ticks: string[], delTicks?: string[], sort: string, prefix: string}> */
    public const COLLECTIONS = [
        'clients'           => ['ticks' => ['sell', 'editBills', 'balances'], 'delTicks' => ['balances'], 'sort' => 'name', 'prefix' => 'cli_'],
        'suppliers'         => ['ticks' => ['purchases'], 'sort' => 'name', 'prefix' => 'sup_'],
        'products'          => ['ticks' => ['sell', 'editBills', 'delete', 'purchases', 'stock'], 'delTicks' => ['stock'], 'sort' => 'name', 'prefix' => 'prod_'],
        'templates'         => ['ticks' => ['sell', 'settings'], 'sort' => 'name', 'prefix' => 'tpl_'],
        'expenses'          => ['ticks' => ['purchases'], 'sort' => 'date', 'prefix' => 'exp_'],
        'recurring'         => ['ticks' => ['sell', 'editBills'], 'sort' => 'name', 'prefix' => 'rec_'],
        'receipts'          => ['ticks' => ['sell', 'editBills'], 'sort' => 'date', 'prefix' => 'rcp_'],
        'purchases'         => ['ticks' => ['purchases'], 'sort' => 'date', 'prefix' => 'pur_'],
        'purchase-orders'   => ['ticks' => ['purchases'], 'sort' => 'date', 'prefix' => 'po_'],
        'debit-notes'       => ['ticks' => ['purchases'], 'sort' => 'date', 'prefix' => 'dn_'],
        'productions'       => ['ticks' => ['stock'], 'sort' => 'date', 'prefix' => 'prd_'],
        'stock-adjustments' => ['ticks' => ['stock'], 'sort' => 'date', 'prefix' => 'adj_'],
        'cash-book'         => ['ticks' => ['purchases'], 'sort' => 'date', 'prefix' => 'cb_'],
        'transfers'         => ['ticks' => ['purchases'], 'sort' => 'date', 'prefix' => 'trf_'],
        'bank-statements'   => ['ticks' => ['purchases'], 'sort' => 'date', 'prefix' => 'bst_'],
        'staff'             => ['ticks' => ['purchases'], 'sort' => 'name', 'prefix' => 'stf_'],
        'attendance'        => ['ticks' => ['purchases'], 'sort' => 'date', 'prefix' => 'att_'],
        'job-work'          => ['ticks' => ['sell', 'purchases'], 'sort' => 'date', 'prefix' => 'job_'],
        'client-material'   => ['ticks' => ['sell', 'purchases'], 'sort' => 'date', 'prefix' => 'mat_'],
    ];

    private const DEFAULT_PROFILE = [
        'businessName' => '', 'address' => '', 'state' => '', 'gstin' => '', 'pan' => '',
        'email' => '', 'phone' => '', 'bankName' => '', 'accountNumber' => '', 'ifsc' => '',
        'logo' => '', 'signature' => '', 'upiId' => '', 'googleClientId' => '',
        'googleDriveFolder' => 'GST Billing Invoices',
    ];

    private const PROTECTED_META_KEYS = ['applock', 'stafflogins', 'backupfolder', 'companybackupfolders', 'periodlock'];

    private static function activeProfile(int $accountId): ?array
    {
        $stmt = DB::conn()->prepare('SELECT payload_json FROM profiles WHERE account_id = ? AND is_active = 1 LIMIT 1');
        $stmt->execute([$accountId]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        $decoded = json_decode((string) $row['payload_json'], true);
        return is_array($decoded) ? $decoded : null;
    }

    private static function hasSeparateBooks(int $accountId): bool
    {
        $stmt = DB::conn()->prepare('SELECT COUNT(*) FROM profiles WHERE account_id = ? AND id <> "active_profile"');
        $stmt->execute([$accountId]);
        return (int) $stmt->fetchColumn() > 1;
    }

    /**
     * Exact parity with src/utils.js belongsToProfile():
     * prefer GSTIN match when both sides have one, else normalized business name,
     * else return true for unowned legacy records so nothing disappears silently.
     *
     * @param array<string, mixed>|null $active
     */
    private static function belongsToBusiness(string $ownerGstin, string $ownerName, ?array $active): bool
    {
        if (!$active) {
            return true;
        }
        $og = strtoupper(trim($ownerGstin));
        $on = strtolower(trim($ownerName));
        $ag = strtoupper(trim((string) ($active['gstin'] ?? '')));
        $an = strtolower(trim((string) ($active['businessName'] ?? '')));

        if ($og !== '' && $ag !== '') {
            return $og === $ag;
        }
        if ($on !== '' && $an !== '') {
            return $on === $an;
        }
        return true;
    }

    private static function writeHistory(int $accountId, int $userId, string $kind, string $action, string $id = '', string $number = '', string $date = '', ?float $totalBefore = null, ?string $dateBefore = null, ?float $totalAfter = null): void
    {
        try {
            $open = self::activeProfile($accountId);
            DB::conn()->prepare(
                'INSERT INTO edit_history (account_id, user_id, at_time, kind, action, record_id, record_number, record_date, business_key, total_before, date_before, total_after, source)
                 VALUES (?, ?, NOW(3), ?, ?, ?, ?, ?, ?, ?, ?, ?, "web")'
            )->execute([
                $accountId,
                $userId,
                substr($kind, 0, 40),
                substr($action, 0, 40),
                substr($id, 0, 150),
                substr($number, 0, 120),
                substr($date, 0, 20),
                Validator::businessKey($open),
                $totalBefore,
                $dateBefore,
                $totalAfter,
            ]);
        } catch (Throwable) {
            // Audit log write should not break primary save
        }
    }

    /**
     * Enforce period lock date for dated records (matches server.js /api/period-lock).
     */
    private static function checkPeriodLock(int $accountId, string $kind, ?string $date): void
    {
        if (!$date || !in_array($kind, ['bills', 'expenses', 'receipts', 'purchases', 'debit-notes', 'cash-book', 'stock-adjustments', 'transfers'], true)) {
            return;
        }
        $upTo = self::getPeriodLockDate($accountId);
        if ($upTo !== '' && $date <= $upTo) {
            Response::error("The books are closed up to {$upTo}. Open them in Settings → Data to change this entry.", 423, 'period-locked', ['lockedUpTo' => $upTo]);
        }
    }

    private static function getPeriodLockDate(int $accountId): string
    {
        $stmt = DB::conn()->prepare('SELECT value_json FROM meta_kv WHERE account_id = ? AND meta_key = "periodLock" LIMIT 1');
        $stmt->execute([$accountId]);
        $row = $stmt->fetch();
        if (!$row) {
            return '';
        }
        $v = json_decode((string) $row['value_json'], true);
        if (!is_array($v)) {
            return '';
        }
        $openKey = Validator::businessKey(self::activeProfile($accountId));
        if ($openKey !== '' && isset($v['by'][$openKey]['upTo']) && is_string($v['by'][$openKey]['upTo'])) {
            return Validator::isDate($v['by'][$openKey]['upTo']) ? $v['by'][$openKey]['upTo'] : '';
        }
        $upTo = (string) ($v['upTo'] ?? '');
        return Validator::isDate($upTo) ? $upTo : '';
    }

    // ---- Profile (active business) ------------------------------------------
    public static function getProfile(): void
    {
        $user = Auth::requireAuth(false);
        $active = self::activeProfile($user['accountId']);
        Response::json($active ?? self::DEFAULT_PROFILE);
    }

    public static function saveProfile(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['settings'], "Your login can't change the business details.");
        $body = Response::readJson(5);
        $body = Pictures::pull($user['accountId'], $body);
        unset($body['hideLock'], $body['hidden']);

        $accountId = $user['accountId'];
        $id = isset($body['id']) && is_string($body['id']) && trim($body['id']) !== '' ? Validator::sanitizeId($body['id'], 'biz_') : 'active_profile';
        $businessName = (string) ($body['businessName'] ?? '');
        $gstin = strtoupper(trim((string) ($body['gstin'] ?? '')));

        DB::transaction(function (PDO $tx) use ($accountId, $id, $businessName, $gstin, $body): void {
            // Keep matching saved copy in Your Businesses in sync (mirrors server.js)
            $targetId = $id;
            if ($targetId === 'active_profile') {
                $find = $tx->prepare('SELECT id, gstin, business_name FROM profiles WHERE account_id = ? AND id <> "active_profile"');
                $find->execute([$accountId]);
                $bKey = Validator::businessKey(['gstin' => $gstin, 'businessName' => $businessName]);
                foreach ($find->fetchAll() as $row) {
                    $rk = Validator::businessKey(['gstin' => (string) $row['gstin'], 'businessName' => (string) $row['business_name']]);
                    if ($bKey !== '' && $rk === $bKey) {
                        $targetId = (string) $row['id'];
                        $body['id'] = $targetId;
                        break;
                    }
                }
            }
            $tx->prepare('UPDATE profiles SET is_active = 0 WHERE account_id = ?')->execute([$accountId]);
            $tx->prepare(
                'INSERT INTO profiles (account_id, id, business_name, gstin, is_active, payload_json)
                 VALUES (?, ?, ?, ?, 1, ?)
                 ON DUPLICATE KEY UPDATE business_name = VALUES(business_name), gstin = VALUES(gstin), is_active = 1, payload_json = VALUES(payload_json)'
            )->execute([$accountId, $targetId, substr($businessName, 0, 200), substr($gstin, 0, 32), json_encode($body, JSON_UNESCAPED_UNICODE)]);
        });

        Response::json(['success' => true]);
    }

    // ---- Profiles (multi-business list) -------------------------------------
    public static function listProfiles(): void
    {
        $user = Auth::requireAuth(false);
        $stmt = DB::conn()->prepare('SELECT id, hide_pin_hash, payload_json FROM profiles WHERE account_id = ? ORDER BY business_name ASC');
        $stmt->execute([$user['accountId']]);
        $out = [];
        foreach ($stmt->fetchAll() as $row) {
            if ($row['id'] === 'active_profile') {
                continue;
            }
            $p = json_decode((string) $row['payload_json'], true);
            if (!is_array($p)) {
                continue;
            }
            unset($p['hideLock']);
            if ($row['hide_pin_hash']) {
                $out[] = ['id' => $row['id'], 'hidden' => true, 'businessName' => 'Hidden company'];
            } else {
                $out[] = $p;
            }
        }
        Response::json($out);
    }

    public static function saveProfilesItem(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['settings'], "Your login can't change the business details.");
        $body = Response::readJson(5);
        unset($body['hideLock'], $body['hidden'], $body['isActive']);
        $id = Validator::sanitizeId((string) ($body['id'] ?? ''), 'biz_');
        $body['id'] = $id;
        $body = Pictures::pull($user['accountId'], $body);

        DB::conn()->prepare(
            'INSERT INTO profiles (account_id, id, business_name, gstin, is_active, payload_json)
             VALUES (?, ?, ?, ?, 0, ?)
             ON DUPLICATE KEY UPDATE business_name = VALUES(business_name), gstin = VALUES(gstin), payload_json = VALUES(payload_json)'
        )->execute([
            $user['accountId'],
            $id,
            substr((string) ($body['businessName'] ?? ''), 0, 200),
            substr(strtoupper(trim((string) ($body['gstin'] ?? ''))), 0, 32),
            json_encode($body, JSON_UNESCAPED_UNICODE),
        ]);

        Response::json(['success' => true, 'id' => $id]);
    }

    public static function deleteProfile(array $params): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['settings', 'delete']);
        if (!Auth::can($user, 'delete')) {
            Response::error("Your login can't delete businesses.", 403, 'staff-no-access');
        }
        DB::conn()->prepare('DELETE FROM profiles WHERE account_id = ? AND id = ?')
            ->execute([$user['accountId'], $params['id']]);
        Response::json(['success' => true]);
    }

    // ---- Bills / Invoices ---------------------------------------------------
    public static function listBills(): void
    {
        $user = Auth::requireAuth(false);
        $accountId = (int) $user['accountId'];
        $separate = self::hasSeparateBooks($accountId);
        $active = $separate ? self::activeProfile($accountId) : null;

        $stmt = DB::conn()->prepare(
            'SELECT owner_gstin, owner_name, payload_json FROM bills WHERE account_id = ? AND deleted_at IS NULL ORDER BY invoice_date DESC, updated_at DESC'
        );
        $stmt->execute([$accountId]);
        $out = [];
        foreach ($stmt->fetchAll() as $row) {
            if ($separate && !self::belongsToBusiness((string) $row['owner_gstin'], (string) $row['owner_name'], $active)) {
                continue;
            }
            $b = json_decode((string) $row['payload_json'], true);
            if (is_array($b)) {
                $out[] = $b;
            }
        }
        Response::json($out);
    }

    public static function saveBill(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['sell', 'editBills']);
        $bill = Response::readJson(5);
        $id = trim((string) ($bill['id'] ?? ''));
        if ($id === '') {
            Response::error('Bill must have an id', 400, 'bad-request');
        }

        $overwrite = in_array((string) ($_GET['overwrite'] ?? ''), ['1', 'true'], true);
        $accountId = $user['accountId'];
        $pdo = DB::conn();

        $stmt = $pdo->prepare('SELECT invoice_date, total_amount, payload_json, deleted_at, created_at FROM bills WHERE account_id = ? AND id = ? LIMIT 1');
        $stmt->execute([$accountId, $id]);
        $existing = $stmt->fetch();

        if ($existing && $existing['deleted_at'] === null && !$overwrite) {
            Response::error('A bill with this invoice number already exists', 409, 'conflict', ['invoiceNumber' => $id]);
        }
        if ($existing && $existing['deleted_at'] === null && !Auth::can($user, 'editBills')) {
            Response::error("Your login can't edit or cancel saved invoices.", 403, 'staff-no-access');
        }

        $invoiceDate = Validator::isDate((string) ($bill['invoiceDate'] ?? '')) ? (string) $bill['invoiceDate'] : null;
        self::checkPeriodLock($accountId, 'bills', $invoiceDate);
        if ($existing && $existing['invoice_date']) {
            self::checkPeriodLock($accountId, 'bills', (string) $existing['invoice_date']);
        }

        $bill = Pictures::pull($accountId, $bill);
        $createdAt = ($existing && $existing['created_at']) ? $existing['created_at'] : ($bill['createdAt'] ?? date('c'));
        $bill['createdAt'] = $createdAt;
        if (!isset($bill['madeBy']) || $bill['madeBy'] === '') {
            $bill['madeBy'] = $user['name'];
        }

        $active = self::activeProfile($accountId);
        $seller = $bill['data']['profile'] ?? [];
        $ownerGstin = strtoupper(trim((string) ($bill['ownerGstin'] ?? $seller['gstin'] ?? $active['gstin'] ?? '')));
        $ownerName = trim((string) ($bill['ownerName'] ?? $seller['businessName'] ?? $active['businessName'] ?? ''));
        if ($existing && self::hasSeparateBooks($accountId) && $overwrite) {
            $exSeller = json_decode((string) $existing['payload_json'], true)['data']['profile'] ?? [];
            $exG = (string) ($exSeller['gstin'] ?? '');
            $exN = (string) ($exSeller['businessName'] ?? '');
            if (!self::belongsToBusiness($exG, $exN, $active)) {
                Response::error('Not found in this business. Reload and try again.', 404, 'not-found');
            }
        }
        $totalAmount = (float) ($bill['totalAmount'] ?? $bill['data']['totals']['total'] ?? 0);
        $paidAmount = (float) ($bill['paidAmount'] ?? 0);
        $createdSql = date('Y-m-d H:i:s', strtotime((string) $createdAt) ?: time());

        $pdo->prepare(
            'INSERT INTO bills (account_id, id, invoice_number, invoice_type, invoice_date, client_name, owner_gstin, owner_name, status, total_amount, paid_amount, currency, payload_json, deleted_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
             ON DUPLICATE KEY UPDATE
                invoice_number = VALUES(invoice_number),
                invoice_type = VALUES(invoice_type),
                invoice_date = VALUES(invoice_date),
                client_name = VALUES(client_name),
                owner_gstin = VALUES(owner_gstin),
                owner_name = VALUES(owner_name),
                status = VALUES(status),
                total_amount = VALUES(total_amount),
                paid_amount = VALUES(paid_amount),
                currency = VALUES(currency),
                payload_json = VALUES(payload_json),
                deleted_at = NULL'
        )->execute([
            $accountId,
            substr($id, 0, 150),
            substr((string) ($bill['invoiceNumber'] ?? $id), 0, 120),
            substr((string) ($bill['invoiceType'] ?? 'tax-invoice'), 0, 40),
            $invoiceDate,
            substr((string) ($bill['clientName'] ?? ''), 0, 200),
            substr($ownerGstin, 0, 32),
            substr($ownerName, 0, 200),
            substr((string) ($bill['status'] ?? 'unpaid'), 0, 30),
            $totalAmount,
            $paidAmount,
            substr((string) ($bill['currency'] ?? 'INR'), 0, 10),
            json_encode($bill, JSON_UNESCAPED_UNICODE),
            $createdSql,
        ]);

        self::writeHistory(
            $accountId,
            $user['id'],
            'bills',
            $existing ? 'changed' : 'added',
            $id,
            (string) ($bill['invoiceNumber'] ?? $id),
            $invoiceDate ?? '',
            $existing ? (float) $existing['total_amount'] : null,
            $existing ? (string) ($existing['invoice_date'] ?? '') : null,
            $totalAmount
        );

        Response::json(['success' => true]);
    }

    public static function deleteBill(array $params): void
    {
        $user = Auth::requireAuth(true);
        if (!Auth::can($user, 'delete')) {
            Response::error("Your login can't delete invoices.", 403, 'staff-no-access');
        }
        $id = $params['id'];
        $permanent = in_array((string) ($_GET['permanent'] ?? ''), ['1', 'true'], true);
        $force = in_array((string) ($_GET['force'] ?? ''), ['1', 'true'], true);
        $accountId = $user['accountId'];
        $pdo = DB::conn();

        $stmt = $pdo->prepare('SELECT invoice_date, invoice_number, total_amount FROM bills WHERE account_id = ? AND id = ? LIMIT 1');
        $stmt->execute([$accountId, $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::json(['success' => true]);
        }
        self::checkPeriodLock($accountId, 'bills', $row['invoice_date'] ? (string) $row['invoice_date'] : null);

        if (!$force) {
            $like = '%"creditSourceBillIds"%';
            $depStmt = $pdo->prepare('SELECT id, invoice_number, payload_json FROM bills WHERE account_id = ? AND deleted_at IS NULL AND id <> ? AND payload_json LIKE ?');
            $depStmt->execute([$accountId, $id, $like]);
            $dependents = [];
            foreach ($depStmt->fetchAll() as $other) {
                $ob = json_decode((string) $other['payload_json'], true);
                foreach (($ob['payments'] ?? $ob['data']['payments'] ?? []) as $p) {
                    if (($p['mode'] ?? '') === 'credit-applied' && in_array($id, $p['creditSourceBillIds'] ?? [], true)) {
                        $dependents[] = ['id' => $other['id'], 'invoiceNumber' => $other['invoice_number'], 'amount' => $p['amount'] ?? 0];
                        break;
                    }
                }
            }
            if ($dependents) {
                Response::error('This bill was used as a client-credit source on another invoice.', 409, 'client-credit-dependency', ['dependents' => $dependents]);
            }
        }

        if ($permanent) {
            $pdo->prepare('DELETE FROM bills WHERE account_id = ? AND id = ?')->execute([$accountId, $id]);
        } else {
            $pdo->prepare('UPDATE bills SET deleted_at = NOW() WHERE account_id = ? AND id = ?')->execute([$accountId, $id]);
        }

        self::writeHistory($accountId, $user['id'], 'bills', 'deleted', $id, (string) $row['invoice_number'], (string) ($row['invoice_date'] ?? ''), (float) $row['total_amount'], (string) ($row['invoice_date'] ?? ''), null);
        Response::json(['success' => true]);
    }

    // ---- Trash --------------------------------------------------------------
    public static function listTrash(): void
    {
        $user = Auth::requireAuth(false);
        $accountId = (int) $user['accountId'];
        $separate = self::hasSeparateBooks($accountId);
        $active = $separate ? self::activeProfile($accountId) : null;

        $stmt = DB::conn()->prepare('SELECT owner_gstin, owner_name, payload_json, deleted_at FROM bills WHERE account_id = ? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC');
        $stmt->execute([$accountId]);
        $out = [];
        foreach ($stmt->fetchAll() as $row) {
            if ($separate && !self::belongsToBusiness((string) $row['owner_gstin'], (string) $row['owner_name'], $active)) {
                continue;
            }
            $b = json_decode((string) $row['payload_json'], true);
            if (is_array($b)) {
                $b['_trashedAt'] = date('c', strtotime((string) $row['deleted_at']));
                $out[] = $b;
            }
        }
        Response::json($out);
    }

    public static function restoreTrash(array $params): void
    {
        $user = Auth::requireAuth(true);
        if (!Auth::can($user, 'delete')) {
            Response::error("Your login can't restore trashed invoices.", 403, 'staff-no-access');
        }
        $pdo = DB::conn();
        $stmt = $pdo->prepare('SELECT invoice_date, invoice_number, total_amount FROM bills WHERE account_id = ? AND id = ? AND deleted_at IS NOT NULL LIMIT 1');
        $stmt->execute([$user['accountId'], $params['id']]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Not in trash', 404, 'not-found');
        }
        self::checkPeriodLock($user['accountId'], 'bills', $row['invoice_date'] ? (string) $row['invoice_date'] : null);
        $pdo->prepare('UPDATE bills SET deleted_at = NULL WHERE account_id = ? AND id = ?')->execute([$user['accountId'], $params['id']]);
        self::writeHistory($user['accountId'], $user['id'], 'bills', 'restored', $params['id'], (string) $row['invoice_number'], (string) ($row['invoice_date'] ?? ''), null, null, (float) $row['total_amount']);
        Response::json(['success' => true]);
    }

    public static function deleteTrash(array $params): void
    {
        $user = Auth::requireAuth(true);
        if (!Auth::can($user, 'delete')) {
            Response::error("Your login can't delete trashed invoices.", 403, 'staff-no-access');
        }
        DB::conn()->prepare('DELETE FROM bills WHERE account_id = ? AND id = ? AND deleted_at IS NOT NULL')->execute([$user['accountId'], $params['id']]);
        Response::json(['success' => true]);
    }

    // ---- Generic Collections ------------------------------------------------
    public static function listRecords(string $collection): void
    {
        $user = Auth::requireAuth(false);
        $accountId = (int) $user['accountId'];
        $separate = self::hasSeparateBooks($accountId);
        $active = $separate ? self::activeProfile($accountId) : null;
        $cfg = self::COLLECTIONS[$collection];
        $order = $cfg['sort'] === 'date' ? 'record_date DESC, updated_at DESC' : 'name_sort ASC, updated_at DESC';
        $stmt = DB::conn()->prepare("SELECT owner_gstin, owner_name, payload_json FROM records WHERE account_id = ? AND collection = ? ORDER BY {$order}");
        $stmt->execute([$accountId, $collection]);
        $out = [];
        foreach ($stmt->fetchAll() as $row) {
            if ($separate && !self::belongsToBusiness((string) $row['owner_gstin'], (string) $row['owner_name'], $active)) {
                continue;
            }
            $r = json_decode((string) $row['payload_json'], true);
            if (is_array($r)) {
                $out[] = $r;
            }
        }
        Response::json($out);
    }

    public static function saveRecord(string $collection): void
    {
        $user = Auth::requireAuth(true);
        $cfg = self::COLLECTIONS[$collection];
        Auth::requireAny($user, $cfg['ticks']);

        $record = Response::readJson(5);
        if ($collection === 'products' && ($record['kind'] ?? '') === 'service') {
            unset($record['stock']);
        }
        $id = Validator::sanitizeId((string) ($record['id'] ?? ''), $cfg['prefix']);
        $record['id'] = $id;
        $record = Pictures::pull($user['accountId'], $record);

        $dateStr = (string) ($record['date'] ?? $record['purchaseDate'] ?? $record['receiptDate'] ?? $record['expenseDate'] ?? $record['month'] ?? '');
        $recordDate = Validator::isDate($dateStr) ? $dateStr : null;
        self::checkPeriodLock($user['accountId'], $collection, $recordDate);

        $accountId = (int) $user['accountId'];
        $separate = self::hasSeparateBooks($accountId);
        $active = self::activeProfile($accountId);

        // Protect against overwriting another business's record when separate books are active
        $exStmt = DB::conn()->prepare('SELECT owner_gstin, owner_name FROM records WHERE account_id = ? AND collection = ? AND id = ? LIMIT 1');
        $exStmt->execute([$accountId, $collection, $id]);
        $existingRec = $exStmt->fetch();
        if ($existingRec && $separate && !self::belongsToBusiness((string) $existingRec['owner_gstin'], (string) $existingRec['owner_name'], $active)) {
            Response::error('Not found in this business. Reload and try again.', 404, 'not-found');
        }

        // Preserve existing owner or auto-stamp from the open business when multiple businesses exist
        if ($existingRec && ((string) $existingRec['owner_gstin'] !== '' || (string) $existingRec['owner_name'] !== '')) {
            $ownerGstin = strtoupper(trim((string) $existingRec['owner_gstin']));
            $ownerName = trim((string) $existingRec['owner_name']);
        } else {
            $ownerGstin = strtoupper(trim((string) ($record['ownerGstin'] ?? '')));
            $ownerName = trim((string) ($record['ownerName'] ?? ''));
            if ($ownerGstin === '' && $ownerName === '' && $separate && $active) {
                $ownerGstin = strtoupper(trim((string) ($active['gstin'] ?? '')));
                $ownerName = trim((string) ($active['businessName'] ?? ''));
            }
        }
        if ($ownerGstin !== '' || $ownerName !== '') {
            $record['ownerGstin'] = $ownerGstin;
            $record['ownerName'] = $ownerName;
        }
        $nameSort = substr((string) ($record['name'] ?? $record['productName'] ?? $record['description'] ?? $record['title'] ?? ''), 0, 200);

        $stmt = DB::conn()->prepare(
            'INSERT INTO records (account_id, collection, id, owner_gstin, owner_name, name_sort, record_date, payload_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                owner_gstin = VALUES(owner_gstin),
                owner_name = VALUES(owner_name),
                name_sort = VALUES(name_sort),
                record_date = VALUES(record_date),
                payload_json = VALUES(payload_json)'
        );
        $stmt->execute([
            $user['accountId'],
            $collection,
            $id,
            substr($ownerGstin, 0, 32),
            substr($ownerName, 0, 200),
            $nameSort,
            $recordDate,
            json_encode($record, JSON_UNESCAPED_UNICODE),
        ]);

        self::writeHistory($user['accountId'], $user['id'], $collection, 'saved', $id, $nameSort, $recordDate ?? '', null, null, isset($record['amount']) ? (float) $record['amount'] : null);
        $resp = ['success' => true, 'id' => $id];
        if (in_array($collection, ['staff', 'attendance', 'job-work', 'client-material', 'stock-adjustments'], true)) {
            $resp['record'] = $record;
        }
        Response::json($resp);
    }

    public static function deleteRecord(string $collection, array $params): void
    {
        $user = Auth::requireAuth(true);
        $cfg = self::COLLECTIONS[$collection];
        Auth::requireAny($user, $cfg['delTicks'] ?? $cfg['ticks']);
        if (!Auth::can($user, 'delete')) {
            Response::error("Your login can't delete records.", 403, 'staff-no-access');
        }

        $pdo = DB::conn();
        $stmt = $pdo->prepare('SELECT record_date, payload_json FROM records WHERE account_id = ? AND collection = ? AND id = ? LIMIT 1');
        $stmt->execute([$user['accountId'], $collection, $params['id']]);
        $row = $stmt->fetch();
        if (!$row) {
            if ($collection === 'stock-adjustments') {
                Response::error('Not found', 404, 'not-found');
            }
            Response::json(['success' => true]);
        }
        self::checkPeriodLock($user['accountId'], $collection, $row['record_date'] ? (string) $row['record_date'] : null);
        $pdo->prepare('DELETE FROM records WHERE account_id = ? AND collection = ? AND id = ?')->execute([$user['accountId'], $collection, $params['id']]);
        self::writeHistory($user['accountId'], $user['id'], $collection, 'deleted', $params['id'], '', (string) ($row['record_date'] ?? ''));

        $resp = ['success' => true];
        if ($collection === 'stock-adjustments') {
            $resp['record'] = json_decode((string) $row['payload_json'], true);
        }
        Response::json($resp);
    }

    // ---- Atomic Product Batch Price/Stock Updates ---------------------------
    public static function priceUpdate(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['stock']);
        $body = Response::readJson(5);
        $changes = is_array($body['changes'] ?? null) ? $body['changes'] : [];
        $allowStock = !empty($body['allowStock']);
        $accountId = $user['accountId'];

        $updated = DB::transaction(function (PDO $tx) use ($accountId, $changes, $allowStock): int {
            $count = 0;
            $sel = $tx->prepare('SELECT payload_json FROM records WHERE account_id = ? AND collection = "products" AND id = ? FOR UPDATE');
            $upd = $tx->prepare('UPDATE records SET payload_json = ? WHERE account_id = ? AND collection = "products" AND id = ?');
            foreach ($changes as $c) {
                $id = (string) ($c['id'] ?? '');
                if ($id === '') {
                    continue;
                }
                $sel->execute([$accountId, $id]);
                $row = $sel->fetch();
                if (!$row) {
                    continue;
                }
                $p = json_decode((string) $row['payload_json'], true) ?: [];
                foreach ($c as $k => $v) {
                    if ($k === 'id' || in_array($k, Validator::FORBIDDEN_KEYS, true)) {
                        continue;
                    }
                    if ($k === 'stock' && !$allowStock) {
                        continue;
                    }
                    $p[$k] = $v;
                }
                $upd->execute([json_encode($p, JSON_UNESCAPED_UNICODE), $accountId, $id]);
                $count++;
            }
            return $count;
        });

        Response::json(['success' => true, 'updated' => $updated]);
    }

    // ---- Meta & Atomic Counters ---------------------------------------------
    public static function getMeta(array $params): void
    {
        $user = Auth::requireAuth(false);
        $key = (string) $params['key'];
        if (!Validator::isSafeKey($key) || in_array(strtolower($key), self::PROTECTED_META_KEYS, true)) {
            Response::error('Forbidden', 403, 'forbidden');
        }
        if (str_starts_with($key, 'counter_')) {
            $stmt = DB::conn()->prepare('SELECT current_value FROM counters WHERE account_id = ? AND counter_key = ? LIMIT 1');
            $stmt->execute([$user['accountId'], $key]);
            $row = $stmt->fetch();
            Response::json(['value' => $row ? (int) $row['current_value'] : null]);
        }
        $stmt = DB::conn()->prepare('SELECT value_json FROM meta_kv WHERE account_id = ? AND meta_key = ? LIMIT 1');
        $stmt->execute([$user['accountId'], $key]);
        $row = $stmt->fetch();
        Response::json(['value' => $row ? json_decode((string) $row['value_json'], true) : null]);
    }

    public static function setMeta(array $params): void
    {
        $user = Auth::requireAuth(true);
        $key = (string) $params['key'];
        if (!Validator::isSafeKey($key)) {
            Response::error('Invalid key', 400, 'bad-request');
        }
        if (in_array(strtolower($key), self::PROTECTED_META_KEYS, true)) {
            Response::error('Forbidden', 403, 'forbidden');
        }
        $body = Response::readJson(2);
        if (!array_key_exists('value', $body)) {
            Response::error('Invalid request', 400, 'bad-request');
        }
        if (str_starts_with($key, 'counter_')) {
            $val = max(0, (int) $body['value']);
            DB::conn()->prepare(
                'INSERT INTO counters (account_id, counter_key, current_value) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE current_value = VALUES(current_value)'
            )->execute([$user['accountId'], $key, $val]);
        } else {
            DB::conn()->prepare(
                'INSERT INTO meta_kv (account_id, meta_key, value_json) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)'
            )->execute([$user['accountId'], $key, json_encode($body['value'], JSON_UNESCAPED_UNICODE)]);
        }
        Response::json(['success' => true]);
    }

    public static function incrementCounter(array $params): void
    {
        $user = Auth::requireAuth(true);
        $key = (string) $params['key'];
        if (!str_starts_with($key, 'counter_') || !Validator::isSafeKey($key)) {
            Response::error('Forbidden', 403, 'forbidden');
        }
        $body = Response::readJson(1);
        $start = isset($body['start']) && is_numeric($body['start']) ? max(1, (int) $body['start']) : 1;

        $next = DB::transaction(function (PDO $tx) use ($user, $key, $start): int {
            $tx->prepare('INSERT IGNORE INTO counters (account_id, counter_key, current_value) VALUES (?, ?, 0)')
                ->execute([$user['accountId'], $key]);
            $sel = $tx->prepare('SELECT current_value FROM counters WHERE account_id = ? AND counter_key = ? FOR UPDATE');
            $sel->execute([$user['accountId'], $key]);
            $current = (int) ($sel->fetchColumn() ?: 0);
            $nextVal = max($current + 1, $start);
            $tx->prepare('UPDATE counters SET current_value = ? WHERE account_id = ? AND counter_key = ?')
                ->execute([$nextVal, $user['accountId'], $key]);
            return $nextVal;
        });

        Response::json(['value' => $next]);
    }

    public static function raiseCounter(array $params): void
    {
        $user = Auth::requireAuth(true);
        $key = (string) $params['key'];
        if (!str_starts_with($key, 'counter_') || !Validator::isSafeKey($key)) {
            Response::error('Invalid counter key', 400, 'bad-request');
        }
        $body = Response::readJson(1);
        $value = (int) floor((float) ($body['value'] ?? 0));
        if ($value < 1 || $value > 999999999) {
            Response::error('Invalid counter value', 400, 'bad-request');
        }

        $result = DB::transaction(function (PDO $tx) use ($user, $key, $value): int {
            $tx->prepare('INSERT IGNORE INTO counters (account_id, counter_key, current_value) VALUES (?, ?, 0)')
                ->execute([$user['accountId'], $key]);
            $sel = $tx->prepare('SELECT current_value FROM counters WHERE account_id = ? AND counter_key = ? FOR UPDATE');
            $sel->execute([$user['accountId'], $key]);
            $current = (int) ($sel->fetchColumn() ?: 0);
            $newVal = max($current, $value);
            if ($newVal > $current) {
                $tx->prepare('UPDATE counters SET current_value = ? WHERE account_id = ? AND counter_key = ?')
                    ->execute([$newVal, $user['accountId'], $key]);
            }
            return $newVal;
        });

        Response::json(['value' => $result]);
    }

    // ---- Local Prefs Mirror -------------------------------------------------
    public static function getLocalPrefs(): void
    {
        $user = Auth::requireAuth(false);
        $stmt = DB::conn()->prepare('SELECT pref_key, pref_value FROM local_prefs WHERE account_id = ?');
        $stmt->execute([$user['accountId']]);
        $out = [];
        foreach ($stmt->fetchAll() as $row) {
            $out[(string) $row['pref_key']] = (string) $row['pref_value'];
        }
        Response::json(['value' => (object) $out]);
    }

    public static function saveLocalPrefs(): void
    {
        $user = Auth::requireAuth(true);
        $body = Response::readJson(max(5, Env::int('MAX_IMPORT_MB', 25)));
        $set = is_array($body['set'] ?? null) ? $body['set'] : [];
        $remove = is_array($body['remove'] ?? null) ? $body['remove'] : [];

        DB::transaction(function (PDO $tx) use ($user, $set, $remove): void {
            $upsert = $tx->prepare(
                'INSERT INTO local_prefs (account_id, pref_key, pref_value) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE pref_value = VALUES(pref_value)'
            );
            foreach ($set as $k => $v) {
                if (is_string($k) && is_string($v) && strlen($k) <= 190 && !in_array($k, Validator::FORBIDDEN_KEYS, true)) {
                    $upsert->execute([$user['accountId'], $k, $v]);
                }
            }
            $del = $tx->prepare('DELETE FROM local_prefs WHERE account_id = ? AND pref_key = ?');
            foreach ($remove as $k) {
                if (is_string($k)) {
                    $del->execute([$user['accountId'], $k]);
                }
            }
        });

        Response::json(['success' => true]);
    }

    // ---- Period Lock & Edit History -----------------------------------------
    public static function getPeriodLock(): void
    {
        $user = Auth::requireAuth(false);
        Response::json(['upTo' => self::getPeriodLockDate($user['accountId'])]);
    }

    public static function setPeriodLock(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireOwner($user, 'Only the owner can close or open the books.');
        $body = Response::readJson(1);
        $upTo = (string) ($body['upTo'] ?? '');
        if ($upTo !== '' && !Validator::isDate($upTo)) {
            Response::error('Invalid date', 400, 'bad-request');
        }
        $lock = ['upTo' => $upTo, 'at' => date('c')];
        DB::conn()->prepare(
            'INSERT INTO meta_kv (account_id, meta_key, value_json) VALUES (?, "periodLock", ?)
             ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)'
        )->execute([$user['accountId'], json_encode($lock)]);
        self::writeHistory($user['accountId'], $user['id'], 'books', $upTo !== '' ? 'closed' : 'opened', '', '', $upTo);
        Response::json(['ok' => true, 'upTo' => $upTo]);
    }

    public static function getEditHistory(): void
    {
        $user = Auth::requireAuth(false);
        $accountId = (int) $user['accountId'];
        $limit = min(1000, max(1, (int) ($_GET['limit'] ?? 200)));
        if (self::hasSeparateBooks($accountId)) {
            $bizKey = Validator::businessKey(self::activeProfile($accountId));
            $stmt = DB::conn()->prepare(
                "SELECT at_time, kind, action, record_id, record_number, record_date, business_key, total_before, date_before, total_after, source
                 FROM edit_history WHERE account_id = ? AND (business_key = '' OR business_key = ?) ORDER BY at_time DESC LIMIT {$limit}"
            );
            $stmt->execute([$accountId, $bizKey]);
        } else {
            $stmt = DB::conn()->prepare(
                "SELECT at_time, kind, action, record_id, record_number, record_date, business_key, total_before, date_before, total_after, source
                 FROM edit_history WHERE account_id = ? ORDER BY at_time DESC LIMIT {$limit}"
            );
            $stmt->execute([$accountId]);
        }
        $out = [];
        foreach ($stmt->fetchAll() as $r) {
            $out[] = [
                'at' => date('c', strtotime((string) $r['at_time'])),
                'kind' => $r['kind'],
                'action' => $r['action'],
                'id' => $r['record_id'],
                'number' => $r['record_number'],
                'date' => $r['record_date'],
                'business' => $r['business_key'],
                'totalBefore' => $r['total_before'] !== null ? (float) $r['total_before'] : null,
                'dateBefore' => $r['date_before'],
                'total' => $r['total_after'] !== null ? (float) $r['total_after'] : null,
                'from' => $r['source'],
            ];
        }
        Response::json($out);
    }

    // ---- Business Owner & Number Series Rename ------------------------------
    public static function renameBusinessOwner(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['settings']);
        $body = Response::readJson(1);
        $fromKey = Validator::businessKey(is_array($body['from'] ?? null) ? $body['from'] : null);
        $to = is_array($body['to'] ?? null) ? $body['to'] : null;
        if ($fromKey === '' || !$to || Validator::businessKey($to) === '') {
            Response::error('Invalid request', 400, 'bad-request');
        }
        $toGstin = strtoupper(trim((string) ($to['gstin'] ?? '')));
        $toName = trim((string) ($to['businessName'] ?? ''));

        $moved = DB::transaction(function (PDO $tx) use ($user, $fromKey, $toGstin, $toName): int {
            $count = 0;
            $sel = $tx->prepare('SELECT collection, id, owner_gstin, owner_name, payload_json FROM records WHERE account_id = ? AND collection IN ("clients","products","suppliers","stock-adjustments")');
            $sel->execute([$user['accountId']]);
            $upd = $tx->prepare('UPDATE records SET owner_gstin = ?, owner_name = ?, payload_json = ? WHERE account_id = ? AND collection = ? AND id = ?');
            foreach ($sel->fetchAll() as $row) {
                $rk = Validator::businessKey(['gstin' => $row['owner_gstin'], 'businessName' => $row['owner_name']]);
                if ($rk !== $fromKey) {
                    continue;
                }
                $p = json_decode((string) $row['payload_json'], true) ?: [];
                $p['ownerGstin'] = $toGstin;
                $p['ownerName'] = $toName;
                $upd->execute([$toGstin, $toName, json_encode($p, JSON_UNESCAPED_UNICODE), $user['accountId'], $row['collection'], $row['id']]);
                $count++;
            }
            return $count;
        });

        Response::json(['success' => true, 'moved' => $moved]);
    }

    public static function renameNumberSeries(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireAny($user, ['settings']);
        $body = Response::readJson(1);
        $from = (string) ($body['from'] ?? '');
        $to = (string) ($body['to'] ?? '');
        if ($from === '' || $to === '' || $from === $to) {
            Response::error('Invalid request', 400, 'bad-request');
        }

        $moved = DB::transaction(function (PDO $tx) use ($user, $from, $to): bool {
            $stmt = $tx->prepare('SELECT value_json FROM meta_kv WHERE account_id = ? AND meta_key = "invoiceNumberSeries" LIMIT 1 FOR UPDATE');
            $stmt->execute([$user['accountId']]);
            $row = $stmt->fetch();
            $series = $row ? (json_decode((string) $row['value_json'], true) ?: []) : [];
            if (!isset($series[$from]) || isset($series[$to])) {
                return false;
            }
            $series[$to] = $series[$from];
            unset($series[$from]);
            $tx->prepare('UPDATE meta_kv SET value_json = ? WHERE account_id = ? AND meta_key = "invoiceNumberSeries"')
                ->execute([json_encode($series, JSON_UNESCAPED_UNICODE), $user['accountId']]);
            return true;
        });

        Response::json(['moved' => $moved]);
    }
}
