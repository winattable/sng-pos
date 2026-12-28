<?php

declare(strict_types=1);

/**
 * Standalone PHPMailer Email OTP endpoint (works on ProFreeHost even without MySQL).
 * Actions:
 *   POST { "action": "send", "email": "...", "password": "..." }
 *   POST { "action": "verify", "email": "...", "otp": "123456", "challenge_token": "..." }
 */

require_once __DIR__ . '/../src/Core/Response.php';
require_once __DIR__ . '/../src/Core/EmailMailer.php';

use Sng\Core\EmailMailer;
use Sng\Core\Response;

$configPath = file_exists(__DIR__ . '/../config/config.php')
    ? __DIR__ . '/../config/config.php'
    : __DIR__ . '/../config/config.example.php';
$config = require $configPath;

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

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET' && isset($_GET['status'])) {
    $smtp = $config['smtp'] ?? [];
    $u = trim((string) ($smtp['username'] ?? ''));
    $p = trim((string) ($smtp['password'] ?? ''));
    $configured = $u !== '' && $p !== '' && !str_contains($u, 'your-gmail') && !str_contains($p, 'YOUR_GMAIL_APP_PASSWORD');
    Response::ok([
        'phpmailer_ready' => class_exists(\PHPMailer\PHPMailer\PHPMailer::class),
        'smtp_configured' => $configured,
        'smtp_host' => (string) ($smtp['host'] ?? 'smtp.gmail.com'),
    ]);
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed', 405);
}

$body = Response::readJsonBody();
$action = strtolower(trim((string) ($body['action'] ?? 'send')));
$email = strtolower(trim((string) ($body['email'] ?? '')));
$secret = (string) ($config['jwt']['secret'] ?? 'sng-otp-secret');

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    Response::error('Enter a valid email address.', 422);
}

if ($action === 'send') {
    $password = (string) ($body['password'] ?? '');
    if (strlen($password) < 4) {
        Response::error('Enter your password (at least 4 characters).', 422);
    }

    // If this client was onboarded via Super Admin, verify their password against merchants.json
    $merchantsFile = __DIR__ . '/../storage/merchants.json';
    if (file_exists($merchantsFile)) {
        $rawMerchants = file_get_contents($merchantsFile);
        $merchants = $rawMerchants ? json_decode($rawMerchants, true) : [];
        if (is_array($merchants)) {
            foreach ($merchants as $m) {
                if (strtolower((string) ($m['email'] ?? '')) === $email) {
                    $hash = (string) ($m['password_hash'] ?? '');
                    if ($hash !== '' && !password_verify($password, $hash)) {
                        Response::error('Incorrect password for this onboarded account.', 401);
                    }
                    break;
                }
            }
        }
    }

    $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $expiresAt = time() + 600; // 10 minutes
    $payload = base64_encode(json_encode(['email' => $email, 'exp' => $expiresAt], JSON_THROW_ON_ERROR));
    $sig = hash_hmac('sha256', $payload . '|' . $otp, $secret);
    $challengeToken = $payload . '.' . $sig;

    $mailResult = EmailMailer::sendOtpEmail($config, $email, $otp, explode('@', $email)[0]);
    if (!$mailResult['sent']) {
        Response::error($mailResult['error'] ?? 'Could not send OTP email.', 500, ['smtp_configured' => false]);
    }

    Response::ok([
        'sent' => true,
        'email' => $email,
        'expires_in' => 600,
        'challenge_token' => $challengeToken,
    ]);
}

if ($action === 'verify') {
    $otp = trim((string) ($body['otp'] ?? ''));
    $token = trim((string) ($body['challenge_token'] ?? ''));
    $parts = explode('.', $token, 2);
    if (count($parts) !== 2) {
        Response::error('Invalid or expired OTP session. Please resend OTP.', 400);
    }

    [$payload, $sig] = $parts;
    $decoded = json_decode((string) base64_decode($payload, true), true);
    if (!is_array($decoded) || ($decoded['email'] ?? '') !== $email) {
        Response::error('OTP session does not match this email.', 400);
    }
    if ((int) ($decoded['exp'] ?? 0) < time()) {
        Response::error('OTP has expired. Please request a new code.', 401);
    }

    $expectedSig = hash_hmac('sha256', $payload . '|' . $otp, $secret);
    if (!hash_equals($expectedSig, $sig)) {
        Response::error('Incorrect 6-digit OTP code.', 401);
    }

    Response::ok([
        'verified' => true,
        'email' => $email,
    ]);
}

Response::error('Unknown action.', 400);
