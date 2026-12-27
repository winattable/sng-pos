<?php

declare(strict_types=1);

require_once __DIR__ . '/../src/Core/Response.php';
require_once __DIR__ . '/../src/Core/Database.php';
require_once __DIR__ . '/../src/Core/Jwt.php';
require_once __DIR__ . '/../src/Core/Totp.php';
require_once __DIR__ . '/../src/Core/EmailMailer.php';
require_once __DIR__ . '/../src/Core/AuthMiddleware.php';
require_once __DIR__ . '/../src/Controllers/AuthController.php';
require_once __DIR__ . '/../src/Controllers/SyncController.php';
require_once __DIR__ . '/../src/Controllers/MerchantController.php';
require_once __DIR__ . '/../src/Controllers/AdminController.php';
require_once __DIR__ . '/../src/Controllers/HqController.php';

use Sng\Controllers\AdminController;
use Sng\Controllers\AuthController;
use Sng\Controllers\HqController;
use Sng\Controllers\MerchantController;
use Sng\Controllers\SyncController;
use Sng\Core\Database;
use Sng\Core\Response;

$configPath = file_exists(__DIR__ . '/../config/config.php')
    ? __DIR__ . '/../config/config.php'
    : __DIR__ . '/../config/config.example.php';
$config = require $configPath;

// CORS handling
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $config['cors']['allowed_origins'] ?? [], true)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Device-Id');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = preg_replace('#^/api/v1#', '', $uriPath) ?: '/';

if ($method === 'GET' && ($path === '/' || $path === '/health')) {
    Response::ok(['service' => 'SNG POS API', 'version' => '1.0.0', 'php' => PHP_VERSION]);
}

$pdo = Database::connection($config);

$auth = new AuthController($pdo, $config);
$sync = new SyncController($pdo, $config);
$merchant = new MerchantController($pdo, $config);
$admin = new AdminController($pdo, $config);
$hq = new HqController($pdo, $config);

match ("$method $path") {
    // Auth
    'POST /auth/merchant/login' => $auth->merchantLogin(),
    'POST /auth/email/login' => $auth->emailLoginSendOtp(),
    'POST /auth/email/verify-otp' => $auth->emailVerifyOtp(),
    'POST /auth/hq/login' => $auth->hqLogin(),
    'POST /auth/refresh' => $auth->refresh(),
    'POST /auth/logout' => $auth->logout(),

    // Offline-First Sync & Bootstrap
    'GET /config/bootstrap' => $sync->bootstrap(),
    'POST /sync/push' => $sync->push(),
    'GET /sync/pull' => $sync->pull(),
    'GET /sync/pulse' => $sync->pulse(),

    // Merchant Web App
    'GET /merchant/dashboard' => $merchant->dashboard(),
    'POST /merchant/bills' => $merchant->createBill(),
    'GET /merchant/items' => $merchant->listItems(),
    'GET /merchant/customers' => $merchant->listCustomers(),

    // Shop Admin Panel
    'GET /admin/shop' => $admin->getShopProfile(),
    'PUT /admin/shop' => $admin->updateShopProfile(),
    'GET /admin/staff' => $admin->listStaff(),
    'GET /admin/devices' => $admin->listDevices(),
    'POST /admin/devices/revoke' => $admin->revokeDevice(),
    'GET /admin/audit' => $admin->listAuditLogs(),

    // Founder & Co-Founder HQ Super Admin
    'GET /hq/overview' => $hq->overview(),
    'GET /hq/shops' => $hq->listShops(),
    'POST /hq/shops/status' => $hq->updateShopStatus(),
    'POST /hq/shops/impersonate' => $hq->impersonateShop(),
    'PUT /hq/config' => $hq->updateGlobalConfig(),
    'GET /hq/audit' => $hq->listAuditLogs(),

    default => Response::error("Endpoint not found: $method $path", 404),
};
