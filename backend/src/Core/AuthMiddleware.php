<?php

declare(strict_types=1);

namespace Sng\Core;

use PDO;

final class AuthMiddleware
{
    public static function requireMerchant(PDO $pdo, array $config, array $allowedRoles = []): array
    {
        $claims = self::decodeBearer($config);
        if (($claims['scope'] ?? '') !== 'MERCHANT') {
            Response::error('Merchant authentication required', 401);
        }

        $shopId = (string) ($claims['shop_id'] ?? '');
        $userId = (string) ($claims['sub'] ?? '');
        if ($shopId === '' || $userId === '') {
            Response::error('Invalid token claims', 401);
        }

        // Verify shop is not suspended (unless impersonating in read/support mode)
        $stmt = $pdo->prepare('SELECT id, name, status, suspension_reason, business_type FROM shops WHERE id = :id AND deleted_at_ms IS NULL LIMIT 1');
        $stmt->execute([':id' => $shopId]);
        $shop = $stmt->fetch();
        if (!$shop) {
            Response::error('Shop not found', 404);
        }
        $isImpersonation = !empty($claims['impersonated_by']);
        if ($shop['status'] === 'SUSPENDED' && !$isImpersonation) {
            Response::error('Shop suspended: ' . ($shop['suspension_reason'] ?: 'Contact SNG Support'), 403, ['code' => 'SHOP_SUSPENDED']);
        }

        if ($allowedRoles !== [] && !in_array($claims['role'] ?? '', $allowedRoles, true)) {
            Response::error('Insufficient shop role permissions', 403);
        }

        return $claims;
    }

    public static function requirePlatformAdmin(PDO $pdo, array $config, array $allowedRoles = []): array
    {
        $claims = self::decodeBearer($config);
        if (($claims['scope'] ?? '') !== 'PLATFORM_ADMIN') {
            Response::error('HQ Super Admin authentication required', 401);
        }

        $adminId = (string) ($claims['sub'] ?? '');
        $stmt = $pdo->prepare('SELECT id, name, email, role, is_active FROM platform_admins WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $adminId]);
        $admin = $stmt->fetch();
        if (!$admin || !(bool) $admin['is_active']) {
            Response::error('Platform admin account disabled', 403);
        }

        if ($allowedRoles !== [] && !in_array($admin['role'], $allowedRoles, true)) {
            Response::error('Insufficient HQ role permissions', 403);
        }

        return array_merge($claims, ['admin' => $admin]);
    }

    private static function decodeBearer(array $config): array
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if (!preg_match('/Bearer\s+(.+)/i', $header, $m)) {
            Response::error('Missing Authorization Bearer token', 401);
        }
        $claims = Jwt::decode(trim($m[1]), $config['jwt']['secret']);
        if ($claims === null) {
            Response::error('Expired or invalid access token', 401);
        }
        return $claims;
    }
}
