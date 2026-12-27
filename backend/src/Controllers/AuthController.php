<?php

declare(strict_types=1);

namespace Sng\Controllers;

use PDO;
use Sng\Core\EmailMailer;
use Sng\Core\Jwt;
use Sng\Core\Response;
use Sng\Core\Totp;

final class AuthController
{
    public function __construct(private PDO $pdo, private array $config) {}

    public function merchantLogin(): never
    {
        $body = Response::readJsonBody();
        $phone = trim((string) ($body['phone'] ?? ''));
        $pin = trim((string) ($body['pin'] ?? ''));
        $password = (string) ($body['password'] ?? '');

        if ($phone === '') {
            Response::error('Phone number is required', 422);
        }

        $stmt = $this->pdo->prepare('SELECT * FROM users WHERE phone = :phone AND deleted_at_ms IS NULL AND is_active = 1 LIMIT 1');
        $stmt->execute([':phone' => $phone]);
        $user = $stmt->fetch();
        if (!$user) {
            Response::error('Invalid credentials', 401);
        }

        $verified = false;
        if ($password !== '' && $user['password_hash'] !== '') {
            $verified = password_verify($password, $user['password_hash']);
        } elseif ($pin !== '' && $user['pin_hash'] !== '') {
            $verified = hash_equals($user['pin_hash'], hash('sha256', $user['pin_salt'] . $pin));
        }

        if (!$verified) {
            Response::error('Invalid PIN or password', 401);
        }

        $shopStmt = $this->pdo->prepare('SELECT id, name, business_type, status, suspension_reason FROM shops WHERE id = :id LIMIT 1');
        $shopStmt->execute([':id' => $user['shop_id']]);
        $shop = $shopStmt->fetch();
        if (!$shop) {
            Response::error('Associated shop not found', 404);
        }
        if ($shop['status'] === 'SUSPENDED') {
            Response::error('Shop is suspended: ' . ($shop['suspension_reason'] ?: 'Contact SNG HQ'), 403);
        }

        $tokens = $this->issueTokenPair([
            'scope' => 'MERCHANT',
            'sub' => $user['id'],
            'shop_id' => $user['shop_id'],
            'role' => $user['role'],
            'name' => $user['name'],
        ], 'MERCHANT', $user['id'], $user['shop_id']);

        Response::ok([
            'access_token' => $tokens['access_token'],
            'expires_in' => $this->config['jwt']['access_ttl_seconds'],
            'user' => [
                'id' => $user['id'],
                'shop_id' => $user['shop_id'],
                'name' => $user['name'],
                'phone' => $user['phone'],
                'role' => $user['role'],
                'max_discount_percent' => (int) $user['max_discount_percent'],
            ],
            'shop' => $shop,
        ]);
    }

    public function emailLoginSendOtp(): never
    {
        $body = Response::readJsonBody();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Valid email ID is required', 422);
        }
        if (strlen($password) < 4) {
            Response::error('Password is required', 422);
        }

        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $nowMs = Response::nowMs();
        $expiresAtMs = $nowMs + (10 * 60 * 1000);

        $this->pdo->prepare('INSERT INTO email_otps (id, email, otp_hash, expires_at_ms, created_at_ms) VALUES (:id, :email, :hash, :exp, :now)')
            ->execute([
                ':id' => Response::uuidV4(),
                ':email' => $email,
                ':hash' => hash('sha256', $email . '|' . $otp),
                ':exp' => $expiresAtMs,
                ':now' => $nowMs,
            ]);

        $mailRes = EmailMailer::sendOtpEmail($this->config, $email, $otp, explode('@', $email)[0]);
        if (!$mailRes['sent']) {
            Response::error($mailRes['error'] ?? 'Failed to send OTP email via PHPMailer', 500);
        }

        Response::ok(['sent' => true, 'email' => $email, 'expires_in' => 600]);
    }

    public function emailVerifyOtp(): never
    {
        $body = Response::readJsonBody();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $otp = trim((string) ($body['otp'] ?? ''));

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^\d{6}$/', $otp)) {
            Response::error('Enter a valid email and 6-digit OTP', 422);
        }

        $nowMs = Response::nowMs();
        $stmt = $this->pdo->prepare('SELECT * FROM email_otps WHERE email = :email AND used_at_ms IS NULL AND expires_at_ms > :now ORDER BY created_at_ms DESC LIMIT 1');
        $stmt->execute([':email' => $email, ':now' => $nowMs]);
        $row = $stmt->fetch();

        if (!$row || !hash_equals((string) $row['otp_hash'], hash('sha256', $email . '|' . $otp))) {
            Response::error('Invalid or expired OTP code', 401);
        }

        $this->pdo->prepare('UPDATE email_otps SET used_at_ms = :now WHERE id = :id')
            ->execute([':now' => $nowMs, ':id' => $row['id']]);

        $tokens = $this->issueTokenPair([
            'scope' => 'MERCHANT',
            'sub' => 'email_' . md5($email),
            'role' => 'OWNER',
            'name' => explode('@', $email)[0],
            'email' => $email,
        ], 'MERCHANT', 'email_' . md5($email), null);

        Response::ok([
            'verified' => true,
            'email' => $email,
            'access_token' => $tokens['access_token'],
        ]);
    }

    public function hqLogin(): never
    {
        $body = Response::readJsonBody();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $totpCode = trim((string) ($body['totp_code'] ?? ''));

        $stmt = $this->pdo->prepare('SELECT * FROM platform_admins WHERE email = :email AND is_active = 1 LIMIT 1');
        $stmt->execute([':email' => $email]);
        $admin = $stmt->fetch();

        if (!$admin || !password_verify($password, $admin['password_hash'])) {
            Response::error('Invalid HQ email or password', 401);
        }

        if ((int) $admin['totp_enabled'] === 1) {
            if ($totpCode === '' || !Totp::verify((string) $admin['totp_secret'], $totpCode)) {
                Response::error('Valid 6-digit Google Authenticator TOTP code required', 401, ['code' => 'TOTP_REQUIRED']);
            }
        }

        $nowMs = Response::nowMs();
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        $this->pdo->prepare('UPDATE platform_admins SET last_login_at_ms = :now, last_login_ip = :ip, updated_at_ms = :now WHERE id = :id')
            ->execute([':now' => $nowMs, ':ip' => $ip, ':id' => $admin['id']]);

        $tokens = $this->issueTokenPair([
            'scope' => 'PLATFORM_ADMIN',
            'sub' => $admin['id'],
            'role' => $admin['role'],
            'name' => $admin['name'],
        ], 'PLATFORM_ADMIN', $admin['id'], null);

        Response::ok([
            'access_token' => $tokens['access_token'],
            'expires_in' => $this->config['jwt']['access_ttl_seconds'],
            'admin' => [
                'id' => $admin['id'],
                'name' => $admin['name'],
                'email' => $admin['email'],
                'role' => $admin['role'],
            ],
        ]);
    }

    public function refresh(): never
    {
        $rawCookie = $_COOKIE['sng_refresh_token'] ?? '';
        if ($rawCookie === '') {
            Response::error('No refresh token cookie present', 401);
        }
        $tokenHash = hash('sha256', $rawCookie);
        $nowMs = Response::nowMs();

        $stmt = $this->pdo->prepare('SELECT * FROM refresh_tokens WHERE token_hash = :hash AND revoked_at_ms IS NULL AND expires_at_ms > :now LIMIT 1');
        $stmt->execute([':hash' => $tokenHash, ':now' => $nowMs]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Refresh token expired or revoked', 401);
        }

        if ($row['subject_type'] === 'PLATFORM_ADMIN') {
            $aStmt = $this->pdo->prepare('SELECT id, name, role, is_active FROM platform_admins WHERE id = :id LIMIT 1');
            $aStmt->execute([':id' => $row['subject_id']]);
            $admin = $aStmt->fetch();
            if (!$admin || !(bool) $admin['is_active']) {
                Response::error('Admin account inactive', 401);
            }
            $access = Jwt::encode([
                'scope' => 'PLATFORM_ADMIN',
                'sub' => $admin['id'],
                'role' => $admin['role'],
                'name' => $admin['name'],
            ], $this->config['jwt']['secret'], $this->config['jwt']['access_ttl_seconds'], $this->config['jwt']['issuer']);
            Response::ok(['access_token' => $access]);
        }

        $uStmt = $this->pdo->prepare('SELECT id, shop_id, name, role, is_active FROM users WHERE id = :id LIMIT 1');
        $uStmt->execute([':id' => $row['subject_id']]);
        $user = $uStmt->fetch();
        if (!$user || !(bool) $user['is_active']) {
            Response::error('User inactive', 401);
        }
        $access = Jwt::encode([
            'scope' => 'MERCHANT',
            'sub' => $user['id'],
            'shop_id' => $user['shop_id'],
            'role' => $user['role'],
            'name' => $user['name'],
        ], $this->config['jwt']['secret'], $this->config['jwt']['access_ttl_seconds'], $this->config['jwt']['issuer']);

        Response::ok(['access_token' => $access]);
    }

    public function logout(): never
    {
        $rawCookie = $_COOKIE['sng_refresh_token'] ?? '';
        if ($rawCookie !== '') {
            $this->pdo->prepare('UPDATE refresh_tokens SET revoked_at_ms = :now WHERE token_hash = :hash')
                ->execute([':now' => Response::nowMs(), ':hash' => hash('sha256', $rawCookie)]);
        }
        setcookie('sng_refresh_token', '', [
            'expires' => time() - 3600,
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        Response::ok(['logged_out' => true]);
    }

    private function issueTokenPair(array $claims, string $subjectType, string $subjectId, ?string $shopId): array
    {
        $jwtCfg = $this->config['jwt'];
        $accessToken = Jwt::encode($claims, $jwtCfg['secret'], $jwtCfg['access_ttl_seconds'], $jwtCfg['issuer']);

        $rawRefresh = bin2hex(random_bytes(32));
        $nowMs = Response::nowMs();
        $expiresAtMs = $nowMs + ($jwtCfg['refresh_ttl_seconds'] * 1000);

        $this->pdo->prepare('INSERT INTO refresh_tokens (id, subject_type, subject_id, shop_id, token_hash, expires_at_ms, created_at_ms) VALUES (:id, :stype, :sid, :shop, :hash, :exp, :now)')
            ->execute([
                ':id' => Response::uuidV4(),
                ':stype' => $subjectType,
                ':sid' => $subjectId,
                ':shop' => $shopId,
                ':hash' => hash('sha256', $rawRefresh),
                ':exp' => $expiresAtMs,
                ':now' => $nowMs,
            ]);

        setcookie('sng_refresh_token', $rawRefresh, [
            'expires' => time() + $jwtCfg['refresh_ttl_seconds'],
            'path' => '/',
            'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);

        return ['access_token' => $accessToken];
    }
}
