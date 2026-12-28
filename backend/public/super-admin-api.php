<?php

declare(strict_types=1);

/**
 * SNG POS — Super Admin & Gmail SMTP Setup API (ProFreeHost PHP 8+ compatible, zero MySQL required)
 *
 * Actions:
 *   admin_login      — Authenticate Super Admin and issue signed HMAC session token
 *   get_state        — Read SMTP status (without raw password) + Sales Onboarding Dashboard list
 *   save_smtp        — Configure Gmail SMTP (username + 16-char App Password) & optional Super Admin credentials
 *   test_smtp        — Send a real test OTP email via PHPMailer to verify Gmail delivery
 *   onboard_merchant — Onboard a new shop/client with Gmail + Password, Business Type, Location & Plan
 *   revoke_access    — Permanently remove Super Admin setup access (Hand Over to Owner) while keeping sales metadata
 */

require_once __DIR__ . '/../src/Core/Response.php';
require_once __DIR__ . '/../src/Core/EmailMailer.php';

use Sng\Core\EmailMailer;
use Sng\Core\Response;

$configDir = __DIR__ . '/../config';
$storageDir = __DIR__ . '/../storage';
$configFile = $configDir . '/config.php';
$exampleFile = $configDir . '/config.example.php';
$merchantsFile = $storageDir . '/merchants.json';

if (!is_dir($storageDir)) {
    @mkdir($storageDir, 0755, true);
}

$config = file_exists($configFile) ? require $configFile : require $exampleFile;

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, $config['cors']['allowed_origins'] ?? [], true)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed', 405);
}

$body = Response::readJsonBody();
$action = strtolower(trim((string) ($body['action'] ?? '')));

$secret = (string) ($config['jwt']['secret'] ?? 'sng-super-admin-secret');
$adminCfg = $config['super_admin'] ?? [];
$adminEmail = strtolower(trim((string) ($adminCfg['email'] ?? 'admin@sngpos.in')));
$adminPassHash = (string) ($adminCfg['password_hash'] ?? '');
$defaultAdminPass = 'SngAdmin@2026';

function issueAdminToken(string $email, string $secret): string {
    $payload = base64_encode(json_encode(['email' => $email, 'exp' => time() + 86400 * 7], JSON_THROW_ON_ERROR));
    $sig = hash_hmac('sha256', 'super_admin|' . $payload, $secret);
    return $payload . '.' . $sig;
}

function verifyAdminToken(string $token, string $expectedEmail, string $secret): bool {
    $parts = explode('.', $token, 2);
    if (count($parts) !== 2) return false;
    [$payload, $sig] = $parts;
    $expected = hash_hmac('sha256', 'super_admin|' . $payload, $secret);
    if (!hash_equals($expected, $sig)) return false;
    $data = json_decode((string) base64_decode($payload, true), true);
    if (!is_array($data)) return false;
    if (strtolower((string) ($data['email'] ?? '')) !== $expectedEmail) return false;
    return (int) ($data['exp'] ?? 0) >= time();
}

function loadMerchants(string $path): array {
    if (!file_exists($path)) return [];
    $raw = file_get_contents($path);
    $decoded = $raw ? json_decode($raw, true) : [];
    return is_array($decoded) ? $decoded : [];
}

function saveMerchants(string $path, array $list): void {
    file_put_contents($path, json_encode(array_values($list), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

function sanitizeMerchantsForDashboard(array $list): array {
    // Strip password_hash so only safe sales/onboarding metadata is returned
    return array_map(static function ($m) {
        unset($m['password_hash']);
        return $m;
    }, $list);
}

if ($action === 'admin_login') {
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');
    if ($email !== $adminEmail) {
        Response::error('Invalid Super Admin email.', 401);
    }
    $validPass = $adminPassHash !== ''
        ? password_verify($password, $adminPassHash)
        : hash_equals($defaultAdminPass, $password);

    if (!$validPass) {
        Response::error('Invalid Super Admin password.', 401);
    }

    Response::ok([
        'admin_token' => issueAdminToken($adminEmail, $secret),
        'admin_email' => $adminEmail,
    ]);
}

// All subsequent actions require valid admin_token
$token = trim((string) ($body['admin_token'] ?? ''));
if (!verifyAdminToken($token, $adminEmail, $secret)) {
    Response::error('Super Admin session expired. Please sign in again.', 401);
}

if ($action === 'get_state') {
    $smtp = $config['smtp'] ?? [];
    $u = trim((string) ($smtp['username'] ?? ''));
    $p = trim((string) ($smtp['password'] ?? ''));
    $configured = $u !== '' && $p !== '' && !str_contains($u, 'your-gmail') && !str_contains($p, 'YOUR_GMAIL_APP_PASSWORD');

    Response::ok([
        'admin_email' => $adminEmail,
        'smtp' => [
            'configured' => $configured,
            'host' => (string) ($smtp['host'] ?? 'smtp.gmail.com'),
            'port' => (int) ($smtp['port'] ?? 587),
            'encryption' => (string) ($smtp['encryption'] ?? 'tls'),
            'username' => str_contains($u, 'your-gmail') ? '' : $u,
            'from_name' => (string) ($smtp['from_name'] ?? 'SNG POS Security'),
            'has_password' => $configured,
        ],
        'merchants' => sanitizeMerchantsForDashboard(loadMerchants($merchantsFile)),
    ]);
}

if ($action === 'save_smtp') {
    $username = strtolower(trim((string) ($body['username'] ?? '')));
    $password = trim((string) ($body['password'] ?? ''));
    $fromName = trim((string) ($body['from_name'] ?? 'SNG POS Security')) ?: 'SNG POS Security';
    $host = trim((string) ($body['host'] ?? 'smtp.gmail.com')) ?: 'smtp.gmail.com';
    $port = (int) ($body['port'] ?? 587);
    $encryption = strtolower(trim((string) ($body['encryption'] ?? 'tls'))) === 'ssl' ? 'ssl' : 'tls';

    if (!filter_var($username, FILTER_VALIDATE_EMAIL)) {
        Response::error('Enter a valid Gmail address.', 422);
    }

    // Keep existing SMTP password if user left blank while updating other fields
    $existingPass = trim((string) ($config['smtp']['password'] ?? ''));
    if ($password === '' && $existingPass !== '' && !str_contains($existingPass, 'YOUR_GMAIL_APP_PASSWORD')) {
        $password = $existingPass;
    }
    if ($password === '') {
        Response::error('Enter your 16-character Gmail App Password.', 422);
    }

    $nextConfig = $config;
    $nextConfig['smtp'] = [
        'host' => $host,
        'port' => $port > 0 ? $port : 587,
        'encryption' => $encryption,
        'username' => $username,
        'password' => $password,
        'from_email' => $username,
        'from_name' => $fromName,
    ];

    // Optional Super Admin credential update
    $newAdminEmail = strtolower(trim((string) ($body['new_admin_email'] ?? '')));
    $newAdminPass = (string) ($body['new_admin_password'] ?? '');
    if ($newAdminEmail !== '' && filter_var($newAdminEmail, FILTER_VALIDATE_EMAIL)) {
        $nextConfig['super_admin']['email'] = $newAdminEmail;
        $adminEmail = $newAdminEmail;
    } else {
        $nextConfig['super_admin']['email'] = $adminEmail;
    }
    if (strlen($newAdminPass) >= 6) {
        $nextConfig['super_admin']['password_hash'] = password_hash($newAdminPass, PASSWORD_DEFAULT);
    } elseif ($adminPassHash !== '') {
        $nextConfig['super_admin']['password_hash'] = $adminPassHash;
    }

    if (str_contains((string) ($nextConfig['jwt']['secret'] ?? ''), 'CHANGE_THIS')) {
        $nextConfig['jwt']['secret'] = bin2hex(random_bytes(32));
        $secret = $nextConfig['jwt']['secret'];
    }

    $phpCode = "<?php\n\ndeclare(strict_types=1);\n\nreturn " . var_export($nextConfig, true) . ";\n";
    if (@file_put_contents($configFile, $phpCode, LOCK_EX) === false) {
        Response::error('Could not write backend/config/config.php. Check folder permissions.', 500);
    }

    Response::ok([
        'saved' => true,
        'admin_token' => issueAdminToken($adminEmail, $secret),
        'admin_email' => $adminEmail,
        'smtp_configured' => true,
    ]);
}

if ($action === 'test_smtp') {
    $toEmail = strtolower(trim((string) ($body['to_email'] ?? '')));
    if (!filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
        Response::error('Enter a valid test recipient email.', 422);
    }
    $testOtp = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
    $res = EmailMailer::sendOtpEmail($config, $toEmail, $testOtp, 'SNG Admin Test');
    if (!$res['sent']) {
        Response::error($res['error'] ?? 'SMTP test failed.', 500);
    }
    Response::ok(['sent' => true, 'to' => $toEmail]);
}

if ($action === 'onboard_merchant') {
    $shopName = trim((string) ($body['shopName'] ?? ''));
    $ownerName = trim((string) ($body['ownerName'] ?? ''));
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');
    $phone = trim((string) ($body['phone'] ?? ''));
    $businessType = trim((string) ($body['businessType'] ?? 'GENERAL_STORE'));
    $location = trim((string) ($body['location'] ?? ''));
    $plan = strtoupper(trim((string) ($body['plan'] ?? 'GOLD')));
    $dealAmountInr = max(0, (int) ($body['dealAmountInr'] ?? 0));
    $notes = trim((string) ($body['notes'] ?? ''));

    if ($shopName === '' || $ownerName === '') {
        Response::error('Shop name and Owner name are required.', 422);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        Response::error('Enter a valid client Gmail address.', 422);
    }
    if (strlen($password) < 4) {
        Response::error('Set a client password (min 4 characters).', 422);
    }

    $list = loadMerchants($merchantsFile);
    foreach ($list as $m) {
        if (strtolower((string) ($m['email'] ?? '')) === $email) {
            Response::error('A client with this Gmail is already onboarded.', 409);
        }
    }

    $nowMs = (int) round(microtime(true) * 1000);
    $oneYearMs = 365 * 24 * 60 * 60 * 1000;
    $record = [
        'id' => 'm_' . bin2hex(random_bytes(6)),
        'shopName' => $shopName,
        'ownerName' => $ownerName,
        'email' => $email,
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        'phone' => $phone,
        'businessType' => $businessType,
        'location' => $location !== '' ? $location : 'India',
        'plan' => in_array($plan, ['BASIC', 'SILVER', 'GOLD'], true) ? $plan : 'GOLD',
        'dealAmountInr' => $dealAmountInr,
        'notes' => $notes,
        'onboardedAt' => $nowMs,
        'renewalAt' => $nowMs + $oneYearMs,
        'adminAccessState' => 'SETUP_ACCESS',
        'handedOverAt' => null,
    ];

    array_unshift($list, $record);
    saveMerchants($merchantsFile, $list);

    unset($record['password_hash']);
    Response::ok(['merchant' => $record, 'merchants' => sanitizeMerchantsForDashboard($list)]);
}

if ($action === 'revoke_access') {
    $merchantId = trim((string) ($body['merchant_id'] ?? ''));
    $list = loadMerchants($merchantsFile);
    $found = false;
    $nowMs = (int) round(microtime(true) * 1000);
    foreach ($list as &$m) {
        if (($m['id'] ?? '') === $merchantId) {
            $m['adminAccessState'] = 'HANDED_OVER';
            $m['handedOverAt'] = $nowMs;
            $found = true;
            break;
        }
    }
    unset($m);

    if (!$found) {
        Response::error('Client record not found.', 404);
    }
    saveMerchants($merchantsFile, $list);
    Response::ok(['merchants' => sanitizeMerchantsForDashboard($list)]);
}

Response::error('Unknown action.', 400);
