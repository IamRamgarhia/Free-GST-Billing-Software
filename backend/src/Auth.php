<?php
declare(strict_types=1);

/**
 * Server-side authentication, DB-backed sessions, CSRF protection,
 * login rate limiting, and RBAC matching src/utils/staffAccess.js.
 */
final class Auth
{
    /** @var array<string, mixed>|null */
    private static ?array $currentUser = null;
    private static ?string $currentSessionId = null;
    private static ?string $currentCsrf = null;
    private static bool $resolved = false;

    public static function cookieName(): string
    {
        return Env::get('SESSION_NAME', 'fgsb_session') ?? 'fgsb_session';
    }

    public static function hashPassword(string $password): string
    {
        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
        return password_hash($password, $algo);
    }

    public static function verifyPassword(string $password, string $hash): bool
    {
        return password_verify($password, $hash);
    }

    public static function needsRehash(string $hash): bool
    {
        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
        return password_needs_rehash($hash, $algo);
    }

    public static function clientIp(): string
    {
        // Only trust REMOTE_ADDR by default so spoofed X-Forwarded-For cannot bypass rate limiting
        return substr((string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
    }

    public static function isRateLimited(string $email, string $ip): int
    {
        $max = max(1, Env::int('LOGIN_MAX_ATTEMPTS', 5));
        $window = max(60, Env::int('LOGIN_LOCKOUT_SECONDS', 900));

        $pdo = DB::conn();
        $stmt = $pdo->prepare(
            'SELECT COUNT(*) AS cnt, MAX(attempted_at) AS last_at
             FROM login_attempts
             WHERE (email = ? OR ip_address = ?)
               AND succeeded = 0
               AND attempted_at >= DATE_SUB(NOW(), INTERVAL ? SECOND)'
        );
        $stmt->execute([strtolower($email), $ip, $window]);
        $row = $stmt->fetch();
        $count = (int) ($row['cnt'] ?? 0);
        if ($count < $max) {
            return 0;
        }
        $lastAt = strtotime((string) ($row['last_at'] ?? 'now'));
        $retryAfter = ($lastAt + $window) - time();
        return max(1, $retryAfter);
    }

    public static function recordAttempt(string $email, string $ip, bool $succeeded): void
    {
        $pdo = DB::conn();
        $pdo->prepare('INSERT INTO login_attempts (email, ip_address, succeeded) VALUES (?, ?, ?)')
            ->execute([strtolower($email), $ip, $succeeded ? 1 : 0]);
        if ($succeeded) {
            $pdo->prepare('DELETE FROM login_attempts WHERE email = ? AND ip_address = ? AND succeeded = 0')
                ->execute([strtolower($email), $ip]);
        }
        // Opportunistic cleanup of attempts older than 24h
        if (random_int(1, 20) === 1) {
            $pdo->exec('DELETE FROM login_attempts WHERE attempted_at < DATE_SUB(NOW(), INTERVAL 1 DAY)');
        }
    }

    public static function createSession(int $userId, int $accountId): string
    {
        $rawToken = bin2hex(random_bytes(32));
        $sessionHash = hash('sha256', $rawToken);
        $csrf = bin2hex(random_bytes(32));
        $lifetime = max(900, Env::int('SESSION_LIFETIME', 28800));
        $expiresAt = date('Y-m-d H:i:s', time() + $lifetime);
        $ua = substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255);

        $pdo = DB::conn();
        // Clean expired sessions opportunistically
        $pdo->exec('DELETE FROM sessions WHERE expires_at < NOW()');
        $stmt = $pdo->prepare(
            'INSERT INTO sessions (id, user_id, account_id, csrf_token, ip_address, user_agent, expires_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$sessionHash, $userId, $accountId, $csrf, self::clientIp(), $ua, $expiresAt]);

        self::setSessionCookie($rawToken, time() + $lifetime);
        self::$currentSessionId = $sessionHash;
        self::$currentCsrf = $csrf;
        self::$resolved = false;
        return $csrf;
    }

    public static function destroySession(): void
    {
        $rawToken = (string) ($_COOKIE[self::cookieName()] ?? '');
        if ($rawToken !== '') {
            $hash = hash('sha256', $rawToken);
            DB::conn()->prepare('DELETE FROM sessions WHERE id = ?')->execute([$hash]);
        }
        self::setSessionCookie('', time() - 3600);
        self::$currentUser = null;
        self::$currentSessionId = null;
        self::$currentCsrf = null;
        self::$resolved = true;
    }

    public static function revokeUserSessions(int $userId, ?string $exceptSessionId = null): void
    {
        if ($exceptSessionId) {
            DB::conn()->prepare('DELETE FROM sessions WHERE user_id = ? AND id <> ?')->execute([$userId, $exceptSessionId]);
        } else {
            DB::conn()->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$userId]);
        }
    }

    private static function setSessionCookie(string $value, int $expires): void
    {
        $secure = Env::bool('SESSION_SECURE', false);
        // Auto-enable secure flag if request actually came over HTTPS
        if (!$secure && (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')) {
            $secure = true;
        }
        $sameSite = Env::get('SESSION_SAMESITE', 'Lax') ?? 'Lax';
        if (!in_array($sameSite, ['Lax', 'Strict', 'None'], true)) {
            $sameSite = 'Lax';
        }
        setcookie(self::cookieName(), $value, [
            'expires' => $expires,
            'path' => '/',
            'httponly' => true,
            'secure' => $secure,
            'samesite' => $sameSite,
        ]);
    }

    /**
     * Resolve authenticated user from HttpOnly session cookie.
     *
     * @return array<string, mixed>|null
     */
    public static function user(): ?array
    {
        if (self::$resolved) {
            return self::$currentUser;
        }
        self::$resolved = true;

        $rawToken = (string) ($_COOKIE[self::cookieName()] ?? '');
        if ($rawToken === '' || !preg_match('/^[a-f0-9]{64}$/', $rawToken)) {
            return null;
        }

        $hash = hash('sha256', $rawToken);
        $pdo = DB::conn();
        $stmt = $pdo->prepare(
            'SELECT s.id AS session_id, s.csrf_token, s.account_id, s.expires_at,
                    u.id, u.name, u.email, u.role, u.permissions_json, u.is_active
             FROM sessions s
             INNER JOIN users u ON u.id = s.user_id
             INNER JOIN accounts a ON a.id = s.account_id
             WHERE s.id = ? AND s.expires_at > NOW() AND u.is_active = 1 AND a.status = "active"
             LIMIT 1'
        );
        $stmt->execute([$hash]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }

        $perms = json_decode((string) $row['permissions_json'], true);
        self::$currentSessionId = (string) $row['session_id'];
        self::$currentCsrf = (string) $row['csrf_token'];
        self::$currentUser = [
            'id' => (int) $row['id'],
            'accountId' => (int) $row['account_id'],
            'name' => (string) $row['name'],
            'email' => (string) $row['email'],
            'role' => (string) $row['role'],
            'can' => $row['role'] === 'owner' ? Validator::ALL_TICKS : Validator::cleanTicks($perms),
        ];
        return self::$currentUser;
    }

    public static function csrfToken(): ?string
    {
        self::user();
        return self::$currentCsrf;
    }

    public static function sessionId(): ?string
    {
        self::user();
        return self::$currentSessionId;
    }

    public static function accountIdOrNull(): ?int
    {
        $u = self::user();
        return $u ? (int) $u['accountId'] : null;
    }

    /**
     * Require authenticated session (and CSRF header on mutating methods).
     *
     * @return array<string, mixed>
     */
    public static function requireAuth(bool $checkCsrf = true): array
    {
        $user = self::user();
        if (!$user) {
            Response::error('Authentication required', 401, 'unauthenticated');
        }
        $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
        if ($checkCsrf && in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            $header = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
            if ($header === '' || !self::$currentCsrf || !hash_equals(self::$currentCsrf, $header)) {
                Response::error('Invalid or missing CSRF token', 403, 'csrf-invalid');
            }
        }
        return $user;
    }

    public static function isOwner(array $user): bool
    {
        return ($user['role'] ?? '') === 'owner';
    }

    public static function can(array $user, string $tick): bool
    {
        if (self::isOwner($user)) {
            return true;
        }
        return in_array($tick, $user['can'] ?? [], true);
    }

    /** @param string[] $ticks */
    public static function canAny(array $user, array $ticks): bool
    {
        if (self::isOwner($user)) {
            return true;
        }
        foreach ($ticks as $t) {
            if (in_array($t, $user['can'] ?? [], true)) {
                return true;
            }
        }
        return false;
    }

    /** @param string[] $ticks */
    public static function requireAny(array $user, array $ticks, string $message = "Your login can't do this."): void
    {
        if (!self::canAny($user, $ticks)) {
            Response::error($message, 403, 'staff-no-access');
        }
    }

    public static function requireOwner(array $user, string $message = 'Owner access required.'): void
    {
        if (!self::isOwner($user)) {
            Response::error($message, 403, 'forbidden');
        }
    }

    public static function publicUser(array $user): array
    {
        return [
            'id' => $user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'role' => $user['role'],
            'can' => $user['can'],
            'isOwner' => self::isOwner($user),
        ];
    }
}
