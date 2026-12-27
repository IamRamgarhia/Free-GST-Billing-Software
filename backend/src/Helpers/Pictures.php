<?php
declare(strict_types=1);

/**
 * Deduplicated picture storage helper (mirrors src/utils/pictureStore.js).
 * Extracts base64 data URLs from logo/signature/stamp fields and saves binary
 * files once under STORAGE_PATH/pictures/{accountId}/.
 */
final class Pictures
{
    public const NAME_RE = '/^[a-f0-9]{32}\.(png|jpg|gif|webp|svg)$/';
    public const URL_PREFIX = '/api/pictures/';
    private const KEYS = ['logo', 'signature', 'stamp'];
    private const MIME_BY_EXT = [
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'gif' => 'image/gif',
        'webp' => 'image/webp',
        'svg' => 'image/svg+xml',
    ];
    private const EXT_BY_MIME = [
        'png' => 'png',
        'jpeg' => 'jpg',
        'gif' => 'gif',
        'webp' => 'webp',
        'svg+xml' => 'svg',
    ];

    public static function dir(int $accountId): string
    {
        $d = Env::storagePath() . DIRECTORY_SEPARATOR . 'pictures' . DIRECTORY_SEPARATOR . $accountId;
        if (!is_dir($d)) {
            @mkdir($d, 0750, true);
        }
        return $d;
    }

    public static function looksLike(string $bytes, string $ext): bool
    {
        if ($ext === 'png') {
            return strlen($bytes) > 4 && substr($bytes, 0, 4) === "\x89PNG";
        }
        if ($ext === 'jpg') {
            return strlen($bytes) > 3 && substr($bytes, 0, 3) === "\xFF\xD8\xFF";
        }
        if ($ext === 'gif') {
            return strlen($bytes) > 4 && substr($bytes, 0, 4) === 'GIF8';
        }
        if ($ext === 'webp') {
            return strlen($bytes) > 12 && substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP';
        }
        if ($ext === 'svg') {
            return str_contains(strtolower(substr($bytes, 0, 512)), '<svg');
        }
        return false;
    }

    public static function saveBytes(int $accountId, string $name, string $bytes): void
    {
        if (!preg_match(self::NAME_RE, $name)) {
            throw new InvalidArgumentException('Invalid picture name');
        }
        $ext = pathinfo($name, PATHINFO_EXTENSION);
        if (!self::looksLike($bytes, $ext)) {
            throw new InvalidArgumentException('File contents do not match picture format');
        }
        $maxBytes = max(1, Env::int('MAX_PICTURE_MB', 5)) * 1024 * 1024;
        if (strlen($bytes) > $maxBytes) {
            throw new InvalidArgumentException('Picture exceeds size limit');
        }

        $dir = self::dir($accountId);
        $path = $dir . DIRECTORY_SEPARATOR . $name;
        if (!is_file($path)) {
            $tmp = $path . '.tmp';
            file_put_contents($tmp, $bytes, LOCK_EX);
            rename($tmp, $path);
        }

        $mime = self::MIME_BY_EXT[$ext] ?? 'application/octet-stream';
        $sha = hash('sha256', $bytes);
        $pdo = DB::conn();
        $stmt = $pdo->prepare(
            'INSERT IGNORE INTO pictures (account_id, name, mime_type, size_bytes, sha256)
             VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([$accountId, $name, $mime, strlen($bytes), $sha]);
    }

    /**
     * Recursively extract data URLs from logo/signature/stamp fields in a record.
     *
     * @param mixed $value
     * @return mixed
     */
    public static function pull(int $accountId, mixed $value): mixed
    {
        if (!is_array($value)) {
            return $value;
        }
        $isAssoc = array_keys($value) !== range(0, count($value) - 1);
        foreach ($value as $k => $v) {
            if ($isAssoc && in_array((string) $k, self::KEYS, true) && is_string($v) && strlen($v) >= 1024) {
                if (preg_match('#^data:image/(png|jpeg|gif|webp|svg\+xml);base64,(.+)$#s', $v, $m)) {
                    $ext = self::EXT_BY_MIME[$m[1]] ?? null;
                    $bytes = base64_decode($m[2], true);
                    if ($ext && $bytes !== false && self::looksLike($bytes, $ext)) {
                        $name = substr(hash('sha256', $bytes), 0, 32) . '.' . $ext;
                        try {
                            self::saveBytes($accountId, $name, $bytes);
                            $value[$k] = self::URL_PREFIX . $name;
                            continue;
                        } catch (Throwable) {
                            // Keep inline value if oversized/invalid
                        }
                    }
                }
            }
            if (is_array($v)) {
                $value[$k] = self::pull($accountId, $v);
            }
        }
        return $value;
    }

    /**
     * Export all pictures for an account as [name => base64].
     *
     * @return array<string, string>
     */
    public static function exportAll(int $accountId): array
    {
        $dir = self::dir($accountId);
        $out = [];
        $files = @scandir($dir) ?: [];
        foreach ($files as $f) {
            if (!preg_match(self::NAME_RE, $f)) {
                continue;
            }
            $bytes = @file_get_contents($dir . DIRECTORY_SEPARATOR . $f);
            if ($bytes !== false) {
                $out[$f] = base64_encode($bytes);
            }
        }
        return $out;
    }

    public static function mimeFor(string $name): string
    {
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        return self::MIME_BY_EXT[$ext] ?? 'application/octet-stream';
    }
}
