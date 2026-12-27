<?php
declare(strict_types=1);

/**
 * Lightweight, dependency-free .env loader for PHP 8.1+ (Hostinger compatible).
 * Searches explicit path first, then backend/.env, then project root /.env.
 */
final class Env
{
    private static bool $loaded = false;
    /** @var array<string, string> */
    private static array $values = [];

    public static function load(?string $path = null): void
    {
        if (self::$loaded && $path === null) {
            return;
        }

        $candidates = [];
        if ($path !== null) {
            $candidates[] = $path;
        } else {
            // Hostinger layout: backend/ sits one level above public_html/
            $backendRoot = dirname(__DIR__);
            $projectRoot = dirname($backendRoot);
            $candidates[] = $backendRoot . DIRECTORY_SEPARATOR . '.env';
            $candidates[] = $projectRoot . DIRECTORY_SEPARATOR . '.env';
        }

        $file = null;
        foreach ($candidates as $candidate) {
            if (is_file($candidate) && is_readable($candidate)) {
                $file = $candidate;
                break;
            }
        }

        if ($file === null) {
            self::$loaded = true;
            return;
        }

        $lines = file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            self::$loaded = true;
            return;
        }

        foreach ($lines as $rawLine) {
            $line = trim($rawLine);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            if (str_starts_with($line, 'export ')) {
                $line = trim(substr($line, 7));
            }
            $eqPos = strpos($line, '=');
            if ($eqPos === false) {
                continue;
            }
            $key = trim(substr($line, 0, $eqPos));
            if ($key === '' || !preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $key)) {
                continue;
            }
            $val = trim(substr($line, $eqPos + 1));

            // Strip matching surrounding quotes; preserve inline # inside quotes
            $len = strlen($val);
            if ($len >= 2 && (($val[0] === '"' && $val[$len - 1] === '"') || ($val[0] === "'" && $val[$len - 1] === "'"))) {
                $quote = $val[0];
                $val = substr($val, 1, -1);
                if ($quote === '"') {
                    $val = str_replace(['\\n', '\\r', '\\t', '\\"', '\\\\'], ["\n", "\r", "\t", '"', '\\'], $val);
                }
            } else {
                // Strip unquoted inline comments (preceded by whitespace)
                $commentPos = preg_replace('/\s+#.*$/', '', $val);
                $val = trim($commentPos ?? $val);
            }

            self::$values[$key] = $val;
            if (getenv($key) === false) {
                putenv("{$key}={$val}");
                $_ENV[$key] = $val;
            }
        }

        self::$loaded = true;
    }

    public static function get(string $key, ?string $default = null): ?string
    {
        self::load();
        if (array_key_exists($key, self::$values)) {
            return self::$values[$key];
        }
        $envVal = getenv($key);
        if ($envVal !== false) {
            return $envVal;
        }
        return $default;
    }

    public static function bool(string $key, bool $default = false): bool
    {
        $val = self::get($key);
        if ($val === null || $val === '') {
            return $default;
        }
        return in_array(strtolower($val), ['1', 'true', 'yes', 'on'], true);
    }

    public static function int(string $key, int $default = 0): int
    {
        $val = self::get($key);
        if ($val === null || $val === '' || !is_numeric($val)) {
            return $default;
        }
        return (int) $val;
    }

    /**
     * Resolve storage directory path relative to backend root or project root.
     */
    public static function storagePath(): string
    {
        $configured = self::get('STORAGE_PATH', './backend/storage') ?? './backend/storage';
        if (preg_match('/^([A-Za-z]:[\\\\\/]|\/)/', $configured)) {
            return rtrim($configured, "\\/");
        }
        $backendRoot = dirname(__DIR__);
        $projectRoot = dirname($backendRoot);
        $rel = ltrim($configured, './\\');
        if (str_starts_with(str_replace('\\', '/', $rel), 'backend/')) {
            return rtrim($projectRoot . DIRECTORY_SEPARATOR . $rel, "\\/");
        }
        return rtrim($backendRoot . DIRECTORY_SEPARATOR . $rel, "\\/");
    }

    public static function requireSecret(string $key): string
    {
        $val = (string) self::get($key, '');
        if ($val === '' || str_starts_with($val, 'CHANGE_ME')) {
            throw new RuntimeException("Missing or placeholder secret in .env: {$key}");
        }
        return $val;
    }
}
