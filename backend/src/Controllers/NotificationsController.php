<?php
declare(strict_types=1);

/**
 * Backend-persisted notifications & reminders controller.
 * Powers cross-device bell read-state sync, cron recurring alerts, and custom reminders.
 */
final class NotificationsController
{
    public static function ensureTable(PDO $pdo): void
    {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS notifications (
                id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                account_id BIGINT UNSIGNED NOT NULL,
                business_key VARCHAR(200) NOT NULL DEFAULT "",
                title VARCHAR(180) NOT NULL,
                body VARCHAR(500) NOT NULL DEFAULT "",
                category ENUM("info","warn","danger","reminder","system") NOT NULL DEFAULT "info",
                is_read TINYINT(1) NOT NULL DEFAULT 0,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                KEY idx_notifs_account (account_id, is_read, created_at DESC)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
        );
    }

    private static function activeBusinessKey(PDO $pdo, int $accountId): string
    {
        $stmt = $pdo->prepare('SELECT payload_json FROM profiles WHERE account_id = ? AND is_active = 1 LIMIT 1');
        $stmt->execute([$accountId]);
        $row = $stmt->fetch();
        if (!$row) {
            return '';
        }
        $p = json_decode((string) $row['payload_json'], true);
        return Validator::businessKey(is_array($p) ? $p : null);
    }

    public static function list(): void
    {
        $user = Auth::requireAuth(false);
        $pdo = DB::conn();
        self::ensureTable($pdo);
        $accountId = (int) $user['accountId'];
        $bizKey = self::activeBusinessKey($pdo, $accountId);

        $stmt = $pdo->prepare(
            'SELECT id, business_key, title, body, category, is_read, created_at
             FROM notifications
             WHERE account_id = ? AND (business_key = "" OR business_key = ?)
             ORDER BY is_read ASC, created_at DESC
             LIMIT 50'
        );
        $stmt->execute([$accountId, $bizKey]);
        $items = array_map(fn (array $r) => [
            'id' => (int) $r['id'],
            'businessKey' => (string) $r['business_key'],
            'title' => (string) $r['title'],
            'body' => (string) $r['body'],
            'category' => (string) $r['category'],
            'isRead' => (bool) $r['is_read'],
            'createdAt' => date('c', strtotime((string) $r['created_at'])),
        ], $stmt->fetchAll());

        // Cross-device dismissed signatures for computed bell alerts
        $dStmt = $pdo->prepare('SELECT value_json FROM meta_kv WHERE account_id = ? AND meta_key = "dismissedNotifs" LIMIT 1');
        $dStmt->execute([$accountId]);
        $dRow = $dStmt->fetch();
        $dismissed = $dRow ? (json_decode((string) $dRow['value_json'], true) ?: []) : [];

        Response::json([
            'items' => $items,
            'unreadCount' => count(array_filter($items, fn (array $i) => !$i['isRead'])),
            'dismissed' => is_array($dismissed) ? (object) $dismissed : (object) [],
        ]);
    }

    public static function create(): void
    {
        $user = Auth::requireAuth(true);
        $pdo = DB::conn();
        self::ensureTable($pdo);
        $body = Response::readJson(1);

        $title = trim((string) ($body['title'] ?? ''));
        $text = trim((string) ($body['body'] ?? ''));
        $category = (string) ($body['category'] ?? 'reminder');
        if ($title === '' || strlen($title) > 180) {
            Response::error('Enter a reminder title (max 180 characters).', 400, 'bad-request');
        }
        if (!in_array($category, ['info', 'warn', 'danger', 'reminder', 'system'], true)) {
            $category = 'reminder';
        }

        $accountId = (int) $user['accountId'];
        $bizKey = !empty($body['global']) ? '' : self::activeBusinessKey($pdo, $accountId);

        $stmt = $pdo->prepare(
            'INSERT INTO notifications (account_id, business_key, title, body, category, is_read)
             VALUES (?, ?, ?, ?, ?, 0)'
        );
        $stmt->execute([$accountId, $bizKey, $title, substr($text, 0, 500), $category]);

        Response::json(['ok' => true, 'id' => (int) $pdo->lastInsertId()], 201);
    }

    public static function markRead(): void
    {
        $user = Auth::requireAuth(true);
        $pdo = DB::conn();
        self::ensureTable($pdo);
        $body = Response::readJson(1);
        $accountId = (int) $user['accountId'];

        if (!empty($body['all'])) {
            $bizKey = self::activeBusinessKey($pdo, $accountId);
            $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE account_id = ? AND (business_key = "" OR business_key = ?)')
                ->execute([$accountId, $bizKey]);

            if (is_array($body['dismissed'] ?? null)) {
                $clean = [];
                foreach ($body['dismissed'] as $k => $v) {
                    if (is_string($k) && is_string($v) && strlen($k) <= 60) {
                        $clean[$k] = substr($v, 0, 4000);
                    }
                }
                $pdo->prepare(
                    'INSERT INTO meta_kv (account_id, meta_key, value_json) VALUES (?, "dismissedNotifs", ?)
                     ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)'
                )->execute([$accountId, json_encode($clean, JSON_UNESCAPED_UNICODE)]);
            }
            Response::json(['ok' => true]);
        }

        $id = (int) ($body['id'] ?? 0);
        if ($id <= 0) {
            Response::error('Provide notification id or all: true', 400, 'bad-request');
        }
        $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE account_id = ? AND id = ?')
            ->execute([$accountId, $id]);
        Response::json(['ok' => true]);
    }

    public static function delete(array $params): void
    {
        $user = Auth::requireAuth(true);
        $pdo = DB::conn();
        self::ensureTable($pdo);
        $id = (int) ($params['id'] ?? 0);
        if ($id <= 0) {
            Response::error('Invalid notification id', 400, 'bad-request');
        }
        $pdo->prepare('DELETE FROM notifications WHERE account_id = ? AND id = ?')
            ->execute([(int) $user['accountId'], $id]);
        Response::json(['ok' => true]);
    }
}
