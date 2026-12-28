<?php
declare(strict_types=1);

/**
 * Hostinger Cron Job script: logs due recurring invoice templates.
 * Schedule in hPanel -> Advanced -> Cron Jobs (e.g., hourly):
 *   php /home/<user>/backend/scripts/cron-recurring.php
 */

if (PHP_SAPI !== 'cli') {
    $secret = (string) ($_GET['secret'] ?? '');
    require_once dirname(__DIR__) . '/config/env.php';
    Env::load();
    $expected = (string) Env::get('CRON_SECRET', '');
    if ($expected === '' || !hash_equals($expected, $secret)) {
        http_response_code(403);
        exit("Forbidden\n");
    }
}

$backendDir = dirname(__DIR__);
require_once $backendDir . '/config/env.php';
require_once $backendDir . '/config/db.php';
require_once $backendDir . '/src/Validator.php';
require_once $backendDir . '/src/Auth.php';
require_once $backendDir . '/src/Controllers/NotificationsController.php';

Env::load();
date_default_timezone_set(Env::get('APP_TIMEZONE', 'Asia/Kolkata') ?? 'Asia/Kolkata');

$today = date('Y-m-d');
$pdo = DB::conn();
NotificationsController::ensureTable($pdo);

// Check for due recurring templates and record reminder metadata per account
$stmt = $pdo->query('SELECT account_id, id, payload_json FROM records WHERE collection = "recurring"');
$dueByAccount = [];
foreach ($stmt->fetchAll() as $row) {
    $tpl = json_decode((string) $row['payload_json'], true);
    if (!is_array($tpl)) {
        continue;
    }
    if (($tpl['active'] ?? true) === false) {
        continue;
    }
    $nextDate = (string) ($tpl['nextDate'] ?? '');
    if ($nextDate === '' || $nextDate > $today) {
        continue;
    }
    if (($tpl['endMode'] ?? '') === 'onDate' && !empty($tpl['endDate']) && $today > (string) $tpl['endDate']) {
        continue;
    }
    if (($tpl['endMode'] ?? '') === 'afterN' && !empty($tpl['maxOccurrences']) && (int) ($tpl['occurrencesCreated'] ?? 0) >= (int) $tpl['maxOccurrences']) {
        continue;
    }
    $dueByAccount[(int) $row['account_id']][] = $row['id'];
}

foreach ($dueByAccount as $accId => $ids) {
    $meta = json_encode(['date' => $today, 'dueCount' => count($ids), 'templateIds' => $ids, 'checkedAt' => date('c')]);
    $pdo->prepare(
        'INSERT INTO meta_kv (account_id, meta_key, value_json) VALUES (?, "lastRecurringCronCheck", ?)
         ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)'
    )->execute([$accId, $meta]);
    $cnt = count($ids);
    $pdo->prepare(
        'INSERT INTO notifications (account_id, business_key, title, body, category, is_read)
         VALUES (?, "", ?, ?, "warn", 0)'
    )->execute([
        $accId,
        "{$cnt} recurring invoice" . ($cnt !== 1 ? 's are' : ' is') . ' due today',
        'Open Recurring Invoices and click Generate Now to create due bills.',
    ]);
    echo "Account {$accId}: {$cnt} recurring template(s) due.\n";
}

echo "Cron check finished at " . date('c') . "\n";
