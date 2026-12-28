<?php
declare(strict_types=1);

/**
 * Front Controller for all /api/* requests on Hostinger Shared Hosting.
 * Deploy this file to: public_html/api/index.php
 * Place backend/ one level above public_html/: /home/<user>/backend/
 */

// Locate backend directory (supports both Hostinger layout and local repo layout)
$backendCandidates = [
    dirname(__DIR__, 2) . '/backend',   // Hostinger: public_html/api/index.php -> ../backend (above public_html)
    dirname(__DIR__) . '/backend',      // Local repo: public_api/index.php -> backend/
];
$backendDir = null;
foreach ($backendCandidates as $cand) {
    if (is_dir($cand . '/config') && is_dir($cand . '/src')) {
        $backendDir = $cand;
        break;
    }
}
if ($backendDir === null) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Backend directory not found', 'code' => 'misconfigured']);
    exit;
}

require_once $backendDir . '/config/env.php';
require_once $backendDir . '/config/db.php';
require_once $backendDir . '/src/Response.php';
require_once $backendDir . '/src/Validator.php';
require_once $backendDir . '/src/Router.php';
require_once $backendDir . '/src/Auth.php';
require_once $backendDir . '/src/Helpers/Pictures.php';
require_once $backendDir . '/src/Controllers/AuthController.php';
require_once $backendDir . '/src/Controllers/DataController.php';
require_once $backendDir . '/src/Controllers/MediaAndSystemController.php';
require_once $backendDir . '/src/Controllers/NotificationsController.php';

Env::load();
date_default_timezone_set(Env::get('APP_TIMEZONE', 'Asia/Kolkata') ?? 'Asia/Kolkata');

// Security headers for all API responses
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');

// Strict CORS allowlist (only needed for local dev with separate Vite port)
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
$allowedOrigins = array_filter(array_map('trim', explode(',', (string) Env::get('CORS_ALLOWED_ORIGINS', ''))));
if ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: {$origin}");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token');
    header('Vary: Origin');
}
if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Extract normalized /api/... path
$reqUri = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
$apiPos = strpos($reqUri, '/api/');
$routePath = $apiPos !== false ? substr($reqUri, $apiPos) : $reqUri;
if ($routePath === '/api') {
    $routePath = '/api/health';
}

set_exception_handler(static function (Throwable $e): never {
    Response::serverError($e, 'uncaught');
});

$router = new Router();

// --- Public / System ---
$router->get('/api/health', fn () => MediaAndSystemController::health());
$router->get('/api/version', fn () => MediaAndSystemController::version());
$router->get('/api/check-update', fn () => MediaAndSystemController::checkUpdate());
$router->post('/api/client-errors', fn () => MediaAndSystemController::clientErrors());
$router->get('/api/errors-log', fn () => MediaAndSystemController::errorsLog());
$router->get('/api/folder-safety', fn () => MediaAndSystemController::folderSafety());
$router->get('/api/control-panel/status', fn () => MediaAndSystemController::controlPanelStatus());
$router->get('/api/changelog', fn () => Response::json(['text' => '']));
$router->get('/api/report-details', function (): void {
    Auth::requireAuth(false);
    Response::json([
        'version' => '1.10.90',
        'installType' => 'Web (PHP + MySQL)',
        'platform' => 'web',
        'os' => PHP_OS_FAMILY . ', PHP ' . PHP_VERSION,
        'errors' => [],
        'startupProblem' => [],
        'startupErrors' => [],
    ]);
});

// --- Authentication & Staff Users ---
$router->get('/api/auth/me', fn () => AuthController::me());
$router->post('/api/auth/login', fn () => AuthController::login());
$router->post('/api/auth/register', fn () => AuthController::register());
$router->post('/api/auth/logout', fn () => AuthController::logout());
$router->post('/api/auth/change-password', fn () => AuthController::changePassword());
$router->get('/api/auth/users', fn () => AuthController::listUsers());
$router->post('/api/auth/users', fn () => AuthController::saveUser());
$router->delete('/api/auth/users/:id', fn (array $p) => AuthController::deleteUser($p));

// Legacy local lock compatibility
$router->get('/api/lock', fn () => AuthController::lockStatus());
$router->get('/api/lock/staff', fn () => AuthController::listUsers());
$router->post('/api/lock/verify', fn () => Response::json(['ok' => true, 'staff' => null]));
$router->post('/api/lock/set', fn () => MediaAndSystemController::desktopDisabled());

// --- Business Profiles ---
$router->get('/api/profile', fn () => DataController::getProfile());
$router->post('/api/profile', fn () => DataController::saveProfile());
$router->get('/api/profiles', fn () => DataController::listProfiles());
$router->post('/api/profiles', fn () => DataController::saveProfilesItem());
$router->delete('/api/profiles/:id', fn (array $p) => DataController::deleteProfile($p));
$router->post('/api/business-owner/rename', fn () => DataController::renameBusinessOwner());
$router->post('/api/number-series/rename', fn () => DataController::renameNumberSeries());

// --- Bills & Trash ---
$router->get('/api/bills', fn () => DataController::listBills());
$router->post('/api/bills', fn () => DataController::saveBill());
$router->delete('/api/bills/:id', fn (array $p) => DataController::deleteBill($p));
$router->get('/api/trash', fn () => DataController::listTrash());
$router->post('/api/trash/:id/restore', fn (array $p) => DataController::restoreTrash($p));
$router->delete('/api/trash/:id', fn (array $p) => DataController::deleteTrash($p));

// --- All 19 Business Collections ---
foreach (array_keys(DataController::COLLECTIONS) as $col) {
    $router->get("/api/{$col}", fn () => DataController::listRecords($col));
    $router->post("/api/{$col}", fn () => DataController::saveRecord($col));
    $router->delete("/api/{$col}/:id", fn (array $p) => DataController::deleteRecord($col, $p));
}
$router->post('/api/products/price-update', fn () => DataController::priceUpdate());

// --- Meta, Counters, Prefs, Period Lock, Edit History ---
$router->get('/api/meta/:key', fn (array $p) => DataController::getMeta($p));
$router->post('/api/meta/:key', fn (array $p) => DataController::setMeta($p));
$router->post('/api/meta/:key/increment', fn (array $p) => DataController::incrementCounter($p));
$router->post('/api/meta/:key/raise', fn (array $p) => DataController::raiseCounter($p));
$router->get('/api/local-prefs', fn () => DataController::getLocalPrefs());
$router->post('/api/local-prefs', fn () => DataController::saveLocalPrefs());
$router->get('/api/period-lock', fn () => DataController::getPeriodLock());
$router->post('/api/period-lock', fn () => DataController::setPeriodLock());
$router->get('/api/edit-history', fn () => DataController::getEditHistory());

// --- Server Notifications & Reminders ---
$router->get('/api/notifications', fn () => NotificationsController::list());
$router->post('/api/notifications', fn () => NotificationsController::create());
$router->post('/api/notifications/read', fn () => NotificationsController::markRead());
$router->delete('/api/notifications/:id', fn (array $p) => NotificationsController::delete($p));

// --- Pictures, PDFs, Backups, Export/Import ---
$router->get('/api/pictures/:name', fn (array $p) => MediaAndSystemController::servePicture($p));
$router->get('/api/pictures-to-slim', fn () => MediaAndSystemController::picturesToSlim());
$router->post('/api/save-pdf', fn () => MediaAndSystemController::savePdf());
$router->get('/api/export', fn () => MediaAndSystemController::exportAll());
$router->get('/api/export/sql', fn () => MediaAndSystemController::exportSql());
$router->get('/api/schema/sql', fn () => MediaAndSystemController::downloadSchemaSql());
$router->post('/api/import', fn () => MediaAndSystemController::importAll());
$router->get('/api/backups', fn () => MediaAndSystemController::backupsList());
$router->post('/api/backups/now', fn () => MediaAndSystemController::backupNow());

// --- Disabled Desktop-Only Routes ---
$disabledPosts = [
    '/api/phone-access', '/api/phone-access/pairing-code', '/api/pair',
    '/api/backup-folder', '/api/trash-pdf', '/api/saved-pdf/cancel-mark',
    '/api/control-panel/backup', '/api/control-panel/copy-pdf',
    '/api/control-panel/launch-script', '/api/control-panel/update-from-file',
    '/api/control-panel/restart', '/api/control-panel/uninstall',
    '/api/control-panel/open-folder', '/api/control-panel/open-data-folder',
    '/api/control-panel/open-backups-folder', '/api/control-panel/open-apps-settings',
    '/api/control-panel/open-reset-folder', '/api/control-panel/pick-folder',
    '/api/control-panel/company-backup-folder',
];
foreach ($disabledPosts as $dp) {
    $router->post($dp, fn () => MediaAndSystemController::desktopDisabled());
}
$router->get('/api/phone-access', fn () => Response::json(['enabled' => false, 'listening' => false, 'devices' => [], 'webMode' => true]));
$router->get('/api/backup-folder', fn () => Response::json(['path' => '', 'copiesIn' => null, 'error' => '']));

$router->dispatch((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'), $routePath);
