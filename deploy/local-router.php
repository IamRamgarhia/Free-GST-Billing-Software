<?php
declare(strict_types=1);

/**
 * Local development router for PHP's built-in web server.
 * Serves built frontend from dist/ and routes /api/* to public_api/index.php.
 *
 * Usage (from project root):
 *   php -S 127.0.0.1:8000 deploy/local-router.php
 * (Do NOT upload this file to Hostinger — Hostinger uses .htaccess instead.)
 */

$root = dirname(__DIR__);
$uriPath = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);

// Route all /api/* requests to PHP front controller
if ($uriPath === '/api' || str_starts_with($uriPath, '/api/')) {
    require $root . '/public_api/index.php';
    return true;
}

// Serve static files from dist/ if they exist
$distDir = realpath($root . '/dist');
if ($distDir !== false) {
    $candidate = realpath($distDir . $uriPath);
    if ($candidate !== false && str_starts_with($candidate, $distDir) && is_file($candidate)) {
        $ext = strtolower(pathinfo($candidate, PATHINFO_EXTENSION));
        $mimes = [
            'html' => 'text/html; charset=utf-8',
            'js' => 'application/javascript; charset=utf-8',
            'mjs' => 'application/javascript; charset=utf-8',
            'css' => 'text/css; charset=utf-8',
            'json' => 'application/json; charset=utf-8',
            'svg' => 'image/svg+xml',
            'png' => 'image/png',
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            'ico' => 'image/x-icon',
            'woff' => 'font/woff',
            'woff2' => 'font/woff2',
            'wasm' => 'application/wasm',
            'webmanifest' => 'application/manifest+json',
        ];
        if (isset($mimes[$ext])) {
            header('Content-Type: ' . $mimes[$ext]);
        }
        readfile($candidate);
        return true;
    }

    // SPA fallback to dist/index.html
    $index = $distDir . DIRECTORY_SEPARATOR . 'index.html';
    if (is_file($index)) {
        header('Content-Type: text/html; charset=utf-8');
        readfile($index);
        return true;
    }
}

http_response_code(503);
echo 'Frontend build (dist/) not found. Run: npm run build:web';
return true;
