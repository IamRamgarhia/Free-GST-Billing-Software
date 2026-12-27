<?php
declare(strict_types=1);

/**
 * One-time CLI script to create the initial owner account from .env.
 * Usage: php backend/scripts/seed-admin.php
 * Delete INITIAL_ADMIN_PASSWORD from .env after running!
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI only.\n");
}

$backendDir = dirname(__DIR__);
require_once $backendDir . '/config/env.php';
require_once $backendDir . '/config/db.php';
require_once $backendDir . '/src/Validator.php';
require_once $backendDir . '/src/Auth.php';

Env::load();

$envOrFile = static function (string $key, string $default = ''): string {
    $proc = getenv($key);
    if ($proc !== false && trim($proc) !== '') {
        return trim($proc);
    }
    return trim((string) Env::get($key, $default));
};
$name = $envOrFile('INITIAL_ADMIN_NAME', 'Owner');
$email = strtolower($envOrFile('INITIAL_ADMIN_EMAIL', ''));
$password = (getenv('INITIAL_ADMIN_PASSWORD') !== false && getenv('INITIAL_ADMIN_PASSWORD') !== '')
    ? (string) getenv('INITIAL_ADMIN_PASSWORD')
    : (string) Env::get('INITIAL_ADMIN_PASSWORD', '');

if (!Validator::isEmail($email)) {
    fwrite(STDERR, "ERROR: Set a valid INITIAL_ADMIN_EMAIL in .env\n");
    exit(1);
}
if (strlen($password) < 8) {
    fwrite(STDERR, "ERROR: Set INITIAL_ADMIN_PASSWORD (at least 8 characters) in .env\n");
    exit(1);
}

$pdo = DB::conn();
$stmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
$stmt->execute([$email]);
if ($stmt->fetch()) {
    echo "User {$email} already exists. Nothing changed.\n";
    exit(0);
}

DB::transaction(function (PDO $tx) use ($name, $email, $password): void {
    $accId = (int) $tx->query('SELECT id FROM accounts ORDER BY id ASC LIMIT 1')->fetchColumn();
    if ($accId === 0) {
        $tx->prepare('INSERT INTO accounts (name, status) VALUES (?, "active")')->execute([$name]);
        $accId = (int) $tx->lastInsertId();
    }
    $tx->prepare(
        'INSERT INTO users (account_id, name, email, password_hash, role, permissions_json, is_active)
         VALUES (?, ?, ?, ?, "owner", ?, 1)'
    )->execute([$accId, $name, $email, Auth::hashPassword($password), json_encode(Validator::ALL_TICKS)]);
});

echo "Owner account created: {$email}\n";
echo "SECURITY: Remove INITIAL_ADMIN_PASSWORD from .env now.\n";
