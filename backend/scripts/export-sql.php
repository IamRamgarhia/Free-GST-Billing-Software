<?php
declare(strict_types=1);

/**
 * CLI script to export a full MySQL .sql backup (schema + data).
 * Usage:
 *   php backend/scripts/export-sql.php [output.sql] [--account=1]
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

$accountId = 1;
$outFile = '';
foreach (array_slice($argv, 1) as $arg) {
    if (str_starts_with($arg, '--account=')) {
        $accountId = max(1, (int) substr($arg, 10));
    } elseif ($outFile === '') {
        $outFile = $arg;
    }
}

if ($outFile === '') {
    $backupDir = Env::storagePath() . DIRECTORY_SEPARATOR . 'backups';
    if (!is_dir($backupDir)) {
        @mkdir($backupDir, 0750, true);
    }
    $outFile = $backupDir . DIRECTORY_SEPARATOR . 'gst_billing_backup_' . date('Y-m-d_H-i-s') . '.sql';
}

$sql = MediaAndSystemController::buildSqlDump(DB::conn(), $accountId);
file_put_contents($outFile, $sql, LOCK_EX);
echo "SQL backup written to: {$outFile} (" . strlen($sql) . " bytes)\n";
