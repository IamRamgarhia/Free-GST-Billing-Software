<?php
declare(strict_types=1);

/**
 * Input validation and safe identifier helpers.
 */
final class Validator
{
    public const FORBIDDEN_KEYS = ['__proto__', 'constructor', 'prototype'];

    public const ALL_TICKS = [
        'sell', 'editBills', 'delete', 'purchases',
        'stock', 'reports', 'balances', 'settings', 'backups',
    ];

    public static function isSafeKey(string $key): bool
    {
        if ($key === '' || strlen($key) > 190) {
            return false;
        }
        if (in_array($key, self::FORBIDDEN_KEYS, true)) {
            return false;
        }
        return preg_match('/^[\w.@:-]+$/u', $key) === 1;
    }

    public static function isDate(?string $d): bool
    {
        if ($d === null || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $d)) {
            return false;
        }
        [$y, $m, $day] = array_map('intval', explode('-', $d));
        return checkdate($m, $day, $y);
    }

    public static function isEmail(string $email): bool
    {
        return filter_var($email, FILTER_VALIDATE_EMAIL) !== false && strlen($email) <= 190;
    }

    public static function sanitizeId(string $id, string $prefix = 'rec_'): string
    {
        $clean = trim($id);
        if ($clean === '') {
            return $prefix . base_convert((string) (int) (microtime(true) * 1000), 10, 36) . bin2hex(random_bytes(3));
        }
        return substr($clean, 0, 150);
    }

    public static function safeFileName(string $name, string $fallback = 'Untitled'): string
    {
        $s = rawurldecode($name);
        $s = preg_replace('/[<>:"\/\\\\|?*\x00-\x1f]/', '-', $s) ?? '';
        $s = preg_replace('/\.{2,}/', '-', $s) ?? '';
        $s = trim($s, ". \t\n\r\0\x0B");
        $s = substr($s, 0, 120);
        return $s !== '' ? $s : $fallback;
    }

    /**
     * @param mixed $list
     * @return string[]
     */
    public static function cleanTicks(mixed $list): array
    {
        if (!is_array($list)) {
            return [];
        }
        return array_values(array_filter(self::ALL_TICKS, fn (string $t) => in_array($t, $list, true)));
    }

    /**
     * Business identity key matching src/utils.js businessKeyOf().
     *
     * @param array<string, mixed>|null $profile
     */
    public static function businessKey(?array $profile): string
    {
        if (!$profile) {
            return '';
        }
        $gstin = strtoupper(trim((string) ($profile['gstin'] ?? '')));
        if ($gstin !== '') {
            return $gstin;
        }
        return strtolower(trim((string) ($profile['businessName'] ?? $profile['ownerName'] ?? '')));
    }

    /**
     * Redact sensitive details from error strings before storing/returning.
     */
    public static function redact(string $text): string
    {
        $patterns = [
            '/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i' => '[email]',
            '/\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]\b/i' => '[gstin]',
            '/\b[A-Z]{5}\d{4}[A-Z]\b/i' => '[pan]',
            '/\b[A-Z]{4}0[A-Z0-9]{6}\b/i' => '[ifsc]',
            '/(?:\+91[\s-]?|\b0)?\b[6-9]\d{4}[\s-]?\d{5}\b/' => '[phone]',
        ];
        foreach ($patterns as $re => $rep) {
            $text = preg_replace($re, $rep, $text) ?? $text;
        }
        return $text;
    }
}
