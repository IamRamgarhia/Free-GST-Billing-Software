<?php
declare(strict_types=1);

/**
 * JSON & HTTP response helpers with safe error messaging (no leaked paths/SQL).
 */
final class Response
{
    public static function json(mixed $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'HEAD') {
            echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
        exit;
    }

    public static function error(string $message, int $status = 400, string $code = 'bad-request', array $extra = []): never
    {
        self::json(array_merge(['error' => $message, 'code' => $code], $extra), $status);
    }

    public static function serverError(Throwable $e, string $source = 'api'): never
    {
        $logMsg = '[' . date('c') . "] [{$source}] " . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine();
        error_log($logMsg);
        try {
            $pdo = DB::conn();
            $stmt = $pdo->prepare('INSERT INTO error_logs (account_id, source, message) VALUES (?, ?, ?)');
            $stmt->execute([Auth::accountIdOrNull(), substr($source, 0, 40), substr($logMsg, 0, 4000)]);
        } catch (Throwable) {
            // Do not crash while logging an error
        }

        $payload = ['error' => 'Internal server error', 'code' => 'server-error'];
        if (Env::bool('APP_DEBUG', false)) {
            $payload['detail'] = $e->getMessage();
        }
        self::json($payload, 500);
    }

    /**
     * Read and decode JSON request body safely with configurable max MB limit.
     *
     * @return array<string, mixed>
     */
    public static function readJson(int $maxMb = 5): array
    {
        $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        $maxBytes = $maxMb * 1024 * 1024;
        if ($contentLength > $maxBytes) {
            self::error("Request body too large (max {$maxMb} MB)", 413, 'payload-too-large');
        }
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }
        if (strlen($raw) > $maxBytes) {
            self::error("Request body too large (max {$maxMb} MB)", 413, 'payload-too-large');
        }
        $decoded = json_decode($raw, true);
        if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
            self::error('Invalid JSON body', 400, 'bad-request');
        }
        return $decoded;
    }

    public static function readRaw(int $maxMb = 20): string
    {
        $maxBytes = $maxMb * 1024 * 1024;
        $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($contentLength > $maxBytes) {
            self::error("File too large (max {$maxMb} MB)", 413, 'payload-too-large');
        }
        $raw = file_get_contents('php://input');
        if ($raw === false) {
            self::error('Could not read upload body', 400, 'bad-request');
        }
        if (strlen($raw) > $maxBytes) {
            self::error("File too large (max {$maxMb} MB)", 413, 'payload-too-large');
        }
        return $raw;
    }
}
