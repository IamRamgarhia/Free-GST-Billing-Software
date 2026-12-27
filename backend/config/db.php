<?php
declare(strict_types=1);

require_once __DIR__ . '/env.php';

/**
 * Singleton PDO connection to MySQL / MariaDB using .env settings.
 * Always uses real prepared statements (EMULATE_PREPARES = false) and utf8mb4.
 */
final class DB
{
    private static ?PDO $pdo = null;

    public static function conn(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        Env::load();
        $host = Env::get('DB_HOST', '127.0.0.1');
        $port = Env::int('DB_PORT', 3306);
        $name = Env::get('DB_NAME', 'gst_billing');
        $user = Env::get('DB_USER', 'root');
        $pass = Env::get('DB_PASS', '');
        $charset = Env::get('DB_CHARSET', 'utf8mb4');

        $dsn = "mysql:host={$host};port={$port};dbname={$name};charset={$charset}";
        self::$pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);

        // Keep DB session timezone aligned with app timezone (IST = +05:30)
        $tz = Env::get('APP_TIMEZONE', 'Asia/Kolkata') ?? 'Asia/Kolkata';
        date_default_timezone_set($tz);
        $offset = (new DateTimeImmutable('now', new DateTimeZone($tz)))->format('P');
        self::$pdo->exec("SET time_zone = '{$offset}'");

        return self::$pdo;
    }

    /**
     * Run a callback inside a database transaction with automatic rollback on error.
     *
     * @template T
     * @param callable(PDO): T $fn
     * @return T
     */
    public static function transaction(callable $fn): mixed
    {
        $pdo = self::conn();
        $started = !$pdo->inTransaction();
        if ($started) {
            $pdo->beginTransaction();
        }
        try {
            $result = $fn($pdo);
            if ($started) {
                $pdo->commit();
            }
            return $result;
        } catch (Throwable $e) {
            if ($started && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}
