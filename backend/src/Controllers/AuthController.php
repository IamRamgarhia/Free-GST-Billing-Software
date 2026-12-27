<?php
declare(strict_types=1);

final class AuthController
{
    public static function me(): void
    {
        $user = Auth::user();
        if (!$user) {
            $hasUsers = (int) DB::conn()->query('SELECT COUNT(*) FROM users')->fetchColumn() > 0;
            Response::json([
                'authenticated' => false,
                'user' => null,
                'csrfToken' => null,
                'needsSetup' => !$hasUsers,
                'allowRegistration' => Env::bool('ALLOW_PUBLIC_REGISTRATION', false),
            ], 401);
        }

        Response::json([
            'authenticated' => true,
            'user' => Auth::publicUser($user),
            'csrfToken' => Auth::csrfToken(),
            'needsSetup' => false,
            'allowRegistration' => Env::bool('ALLOW_PUBLIC_REGISTRATION', false),
        ]);
    }

    public static function login(): void
    {
        $body = Response::readJson(1);
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if (!Validator::isEmail($email) || $password === '') {
            Response::error('Enter a valid email and password.', 400, 'bad-request');
        }

        $ip = Auth::clientIp();
        $retryAfter = Auth::isRateLimited($email, $ip);
        if ($retryAfter > 0) {
            Response::error(
                'Too many failed login attempts. Try again later.',
                429,
                'rate-limited',
                ['retryAfter' => $retryAfter]
            );
        }

        $pdo = DB::conn();
        $stmt = $pdo->prepare(
            'SELECT u.id, u.account_id, u.name, u.email, u.password_hash, u.role, u.permissions_json, u.is_active,
                    a.status AS account_status
             FROM users u
             INNER JOIN accounts a ON a.id = u.account_id
             WHERE u.email = ?
             LIMIT 1'
        );
        $stmt->execute([$email]);
        $row = $stmt->fetch();

        if (!$row || !(int) $row['is_active'] || $row['account_status'] !== 'active'
            || !Auth::verifyPassword($password, (string) $row['password_hash'])) {
            Auth::recordAttempt($email, $ip, false);
            Response::error('Invalid email or password.', 401, 'invalid-credentials');
        }

        Auth::recordAttempt($email, $ip, true);

        // Opportunistic password hash upgrade if PHP defaults improved
        if (Auth::needsRehash((string) $row['password_hash'])) {
            $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
                ->execute([Auth::hashPassword($password), (int) $row['id']]);
        }

        $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([(int) $row['id']]);
        $csrf = Auth::createSession((int) $row['id'], (int) $row['account_id']);

        $perms = json_decode((string) $row['permissions_json'], true);
        $user = [
            'id' => (int) $row['id'],
            'accountId' => (int) $row['account_id'],
            'name' => (string) $row['name'],
            'email' => (string) $row['email'],
            'role' => (string) $row['role'],
            'can' => $row['role'] === 'owner' ? Validator::ALL_TICKS : Validator::cleanTicks($perms),
        ];

        Response::json([
            'ok' => true,
            'user' => Auth::publicUser($user),
            'csrfToken' => $csrf,
        ]);
    }

    public static function register(): void
    {
        $pdo = DB::conn();
        $userCount = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        $isFirstSetup = ($userCount === 0);

        if (!$isFirstSetup && !Env::bool('ALLOW_PUBLIC_REGISTRATION', false)) {
            Response::error('Registration is disabled.', 403, 'registration-disabled');
        }

        $body = Response::readJson(1);
        $name = trim((string) ($body['name'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $businessName = trim((string) ($body['businessName'] ?? $name));

        if ($name === '' || strlen($name) > 100) {
            Response::error('Enter your name (max 100 characters).', 400, 'bad-request');
        }
        if (!Validator::isEmail($email)) {
            Response::error('Enter a valid email address.', 400, 'bad-request');
        }
        if (strlen($password) < 8 || strlen($password) > 200) {
            Response::error('Password must be at least 8 characters.', 400, 'weak-password');
        }

        $check = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $check->execute([$email]);
        if ($check->fetch()) {
            Response::error('An account with this email already exists.', 409, 'email-taken');
        }

        $result = DB::transaction(function (PDO $tx) use ($name, $email, $password, $businessName): array {
            $tx->prepare('INSERT INTO accounts (name, status) VALUES (?, "active")')
                ->execute([$businessName !== '' ? substr($businessName, 0, 150) : $name]);
            $accountId = (int) $tx->lastInsertId();

            $perms = json_encode(Validator::ALL_TICKS);
            $tx->prepare(
                'INSERT INTO users (account_id, name, email, password_hash, role, permissions_json, is_active)
                 VALUES (?, ?, ?, ?, "owner", ?, 1)'
            )->execute([$accountId, $name, $email, Auth::hashPassword($password), $perms]);
            $userId = (int) $tx->lastInsertId();

            return ['userId' => $userId, 'accountId' => $accountId];
        });

        $csrf = Auth::createSession($result['userId'], $result['accountId']);
        Response::json([
            'ok' => true,
            'user' => [
                'id' => $result['userId'],
                'name' => $name,
                'email' => $email,
                'role' => 'owner',
                'can' => Validator::ALL_TICKS,
                'isOwner' => true,
            ],
            'csrfToken' => $csrf,
        ], 201);
    }

    public static function logout(): void
    {
        Auth::destroySession();
        Response::json(['ok' => true]);
    }

    public static function changePassword(): void
    {
        $user = Auth::requireAuth(true);
        $body = Response::readJson(1);
        $current = (string) ($body['currentPassword'] ?? '');
        $next = (string) ($body['newPassword'] ?? '');

        if (strlen($next) < 8 || strlen($next) > 200) {
            Response::error('New password must be at least 8 characters.', 400, 'weak-password');
        }

        $pdo = DB::conn();
        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = ? LIMIT 1');
        $stmt->execute([$user['id']]);
        $row = $stmt->fetch();
        if (!$row || !Auth::verifyPassword($current, (string) $row['password_hash'])) {
            Response::error('Current password is incorrect.', 401, 'wrong-password');
        }

        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
            ->execute([Auth::hashPassword($next), $user['id']]);

        // Log out all other sessions for this user
        Auth::revokeUserSessions((int) $user['id'], Auth::sessionId());
        Response::json(['ok' => true]);
    }

    public static function listUsers(): void
    {
        $user = Auth::requireAuth(false);
        Auth::requireOwner($user);

        $stmt = DB::conn()->prepare(
            'SELECT id, name, email, role, permissions_json, is_active, last_login_at, created_at
             FROM users
             WHERE account_id = ?
             ORDER BY role = "owner" DESC, name ASC'
        );
        $stmt->execute([$user['accountId']]);
        $rows = $stmt->fetchAll();
        $out = array_map(fn (array $r) => [
            'id' => (int) $r['id'],
            'name' => (string) $r['name'],
            'email' => (string) $r['email'],
            'role' => (string) $r['role'],
            'can' => $r['role'] === 'owner' ? Validator::ALL_TICKS : Validator::cleanTicks(json_decode((string) $r['permissions_json'], true)),
            'isActive' => (bool) $r['is_active'],
            'lastLoginAt' => $r['last_login_at'],
            'createdAt' => $r['created_at'],
        ], $rows);

        Response::json(['users' => $out]);
    }

    public static function saveUser(): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireOwner($user);

        $body = Response::readJson(1);
        $id = isset($body['id']) ? (int) $body['id'] : 0;
        $name = trim((string) ($body['name'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = isset($body['password']) ? (string) $body['password'] : '';
        $ticks = Validator::cleanTicks($body['can'] ?? []);
        $isActive = array_key_exists('isActive', $body) ? ($body['isActive'] ? 1 : 0) : 1;

        if ($name === '' || strlen($name) > 100) {
            Response::error('Enter a valid name.', 400, 'bad-request');
        }
        if (!Validator::isEmail($email)) {
            Response::error('Enter a valid email address.', 400, 'bad-request');
        }

        $pdo = DB::conn();
        if ($id > 0) {
            $stmt = $pdo->prepare('SELECT id, role FROM users WHERE id = ? AND account_id = ? LIMIT 1');
            $stmt->execute([$id, $user['accountId']]);
            $existing = $stmt->fetch();
            if (!$existing) {
                Response::error('User not found.', 404, 'not-found');
            }
            if ($existing['role'] === 'owner') {
                Response::error('Cannot modify owner permissions here.', 403, 'forbidden');
            }

            $dup = $pdo->prepare('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1');
            $dup->execute([$email, $id]);
            if ($dup->fetch()) {
                Response::error('Another user already uses this email.', 409, 'email-taken');
            }

            if ($password !== '') {
                if (strlen($password) < 8) {
                    Response::error('Password must be at least 8 characters.', 400, 'weak-password');
                }
                $pdo->prepare('UPDATE users SET name = ?, email = ?, password_hash = ?, permissions_json = ?, is_active = ? WHERE id = ? AND account_id = ?')
                    ->execute([$name, $email, Auth::hashPassword($password), json_encode($ticks), $isActive, $id, $user['accountId']]);
            } else {
                $pdo->prepare('UPDATE users SET name = ?, email = ?, permissions_json = ?, is_active = ? WHERE id = ? AND account_id = ?')
                    ->execute([$name, $email, json_encode($ticks), $isActive, $id, $user['accountId']]);
            }
            if (!$isActive) {
                Auth::revokeUserSessions($id);
            }
            Response::json(['ok' => true, 'id' => $id]);
        }

        if (strlen($password) < 8) {
            Response::error('Password must be at least 8 characters.', 400, 'weak-password');
        }
        $dup = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $dup->execute([$email]);
        if ($dup->fetch()) {
            Response::error('A user with this email already exists.', 409, 'email-taken');
        }

        $pdo->prepare(
            'INSERT INTO users (account_id, name, email, password_hash, role, permissions_json, is_active)
             VALUES (?, ?, ?, ?, "staff", ?, ?)'
        )->execute([$user['accountId'], $name, $email, Auth::hashPassword($password), json_encode($ticks), $isActive]);

        Response::json(['ok' => true, 'id' => (int) $pdo->lastInsertId()], 201);
    }

    public static function deleteUser(array $params): void
    {
        $user = Auth::requireAuth(true);
        Auth::requireOwner($user);

        $id = (int) ($params['id'] ?? 0);
        if ($id <= 0 || $id === (int) $user['id']) {
            Response::error('Cannot delete this user.', 400, 'bad-request');
        }

        $pdo = DB::conn();
        $stmt = $pdo->prepare('SELECT role FROM users WHERE id = ? AND account_id = ? LIMIT 1');
        $stmt->execute([$id, $user['accountId']]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('User not found.', 404, 'not-found');
        }
        if ($row['role'] === 'owner') {
            Response::error('Cannot delete the owner account.', 403, 'forbidden');
        }

        $pdo->prepare('DELETE FROM users WHERE id = ? AND account_id = ?')->execute([$id, $user['accountId']]);
        Response::json(['ok' => true]);
    }

    /**
     * Legacy /api/lock compatibility: in web mode, real email+password auth replaces the local PIN lock.
     */
    public static function lockStatus(): void
    {
        $user = Auth::requireAuth(false);
        Response::json([
            'enabled' => false,
            'length' => 0,
            'lengths' => [],
            'staffOn' => false,
            'webAuth' => true,
            'me' => Auth::isOwner($user) ? null : [
                'id' => (string) $user['id'],
                'name' => $user['name'],
                'length' => 0,
                'can' => $user['can'],
            ],
        ]);
    }
}
