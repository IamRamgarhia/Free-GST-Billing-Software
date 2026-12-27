<?php
declare(strict_types=1);

/**
 * CLI script to import an existing JSON backup export (from GET /api/export)
 * into MySQL/MariaDB.
 *
 * Usage:
 *   php backend/scripts/import-json-backup.php /path/to/backup.json [--overwrite] [--account=1]
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI only.\n");
}

$backendDir = dirname(__DIR__);
require_once $backendDir . '/config/env.php';
require_once $backendDir . '/config/db.php';
require_once $backendDir . '/src/Response.php';
require_once $backendDir . '/src/Validator.php';
require_once $backendDir . '/src/Auth.php';
require_once $backendDir . '/src/Helpers/Pictures.php';
require_once $backendDir . '/src/Controllers/MediaAndSystemController.php';

Env::load();

$file = $argv[1] ?? '';
if ($file === '' || !is_file($file)) {
    fwrite(STDERR, "Usage: php backend/scripts/import-json-backup.php <backup.json> [--overwrite] [--account=1]\n");
    exit(1);
}

$overwrite = in_array('--overwrite', $argv, true);
$accountId = 1;
foreach ($argv as $arg) {
    if (str_starts_with($arg, '--account=')) {
        $accountId = max(1, (int) substr($arg, 10));
    }
}

$raw = file_get_contents($file);
if ($raw === false) {
    fwrite(STDERR, "ERROR: Could not read {$file}\n");
    exit(1);
}
$data = json_decode(ltrim($raw, "\xEF\xBB\xBF"), true);
if (!is_array($data)) {
    fwrite(STDERR, "ERROR: Invalid JSON in {$file}\n");
    exit(1);
}

$pdo = DB::conn();
$exists = $pdo->prepare('SELECT id FROM accounts WHERE id = ? LIMIT 1');
$exists->execute([$accountId]);
if (!$exists->fetch()) {
    $pdo->prepare('INSERT INTO accounts (id, name, status) VALUES (?, "Imported Workspace", "active")')->execute([$accountId]);
}

$counts = MediaAndSystemController::importArrayIntoAccount($pdo, $accountId, $data, $overwrite);
echo "Import complete (account {$accountId}):\n";
echo json_encode($counts, JSON_PRETTY_PRINT) . "\n";
