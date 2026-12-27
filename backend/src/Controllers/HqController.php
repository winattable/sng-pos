<?php

declare(strict_types=1);

namespace Sng\Controllers;

use PDO;
use Sng\Core\AuthMiddleware;
use Sng\Core\Jwt;
use Sng\Core\Response;

/**
 * Founder & Co-Founder Super Admin Panel (SNG HQ) Controller.
 * Completely isolated from merchant user tokens; writes immutable platform_audit_logs for every mutation.
 */
final class HqController
{
    public function __construct(private PDO $pdo, private array $config) {}

    public function overview(): never
    {
        AuthMiddleware::requirePlatformAdmin($this->pdo, $this->config);
        $sod = strtotime('today midnight') * 1000;

        $shopsCount = (int) $this->pdo->query("SELECT COUNT(*) FROM shops WHERE deleted_at_ms IS NULL")->fetchColumn();
        $activeToday = (int) $this->pdo->query("SELECT COUNT(DISTINCT shop_id) FROM bills WHERE created_at_ms >= $sod")->fetchColumn();
        $gmvRow = $this->pdo->query("SELECT COUNT(*) AS bills_today, COALESCE(SUM(total_paise), 0) AS gmv_paise FROM bills WHERE status = 'PAID' AND created_at_ms >= $sod")->fetch();
        $openTickets = (int) $this->pdo->query("SELECT COUNT(*) FROM feedback_tickets WHERE status IN ('OPEN','IN_PROGRESS','SAVED_LOCAL')")->fetchColumn();

        $mrrPaise = (int) $this->pdo->query(
            "SELECT COALESCE(SUM(CASE WHEN ss.billing_cycle = 'YEARLY' THEN ROUND(sp.price_yearly_paise / 12) ELSE sp.price_monthly_paise END), 0)
             FROM shop_subscriptions ss
             JOIN subscription_plans sp ON sp.id = ss.plan_id
             WHERE ss.status = 'ACTIVE'"
        )->fetchColumn();

        Response::ok([
            'mrr_paise' => $mrrPaise,
            'total_shops' => $shopsCount,
            'active_today' => $activeToday,
            'bills_today' => (int) ($gmvRow['bills_today'] ?? 0),
            'gmv_today_paise' => (int) ($gmvRow['gmv_paise'] ?? 0),
            'open_tickets' => $openTickets,
        ]);
    }

    public function listShops(): never
    {
        AuthMiddleware::requirePlatformAdmin($this->pdo, $this->config);
        $stmt = $this->pdo->query(
            "SELECT s.*, ss.status AS sub_status, ss.ends_at_ms AS sub_ends_at_ms, sp.name AS plan_name, sp.code AS plan_code,
                    (SELECT COUNT(*) FROM devices d WHERE d.shop_id = s.id AND d.is_revoked = 0) AS device_count,
                    (SELECT COUNT(*) FROM bills b WHERE b.shop_id = s.id) AS total_bills
             FROM shops s
             LEFT JOIN shop_subscriptions ss ON ss.shop_id = s.id
             LEFT JOIN subscription_plans sp ON sp.id = ss.plan_id
             WHERE s.deleted_at_ms IS NULL
             ORDER BY s.created_at_ms DESC"
        );
        Response::ok(['shops' => $stmt->fetchAll()]);
    }

    public function updateShopStatus(): never
    {
        $admin = AuthMiddleware::requirePlatformAdmin($this->pdo, $this->config, ['FOUNDER', 'CO_FOUNDER']);
        $body = Response::readJsonBody();
        $shopId = (string) ($body['shop_id'] ?? '');
        $status = (string) ($body['status'] ?? 'ACTIVE');
        $reason = (string) ($body['reason'] ?? '');

        $before = $this->fetchShop($shopId);
        if (!$before) {
            Response::error('Shop not found', 404);
        }

        $nowMs = Response::nowMs();
        $this->pdo->prepare('UPDATE shops SET status = :status, suspension_reason = :reason, updated_at_ms = :now WHERE id = :id')
            ->execute([':status' => $status, ':reason' => $reason, ':now' => $nowMs, ':id' => $shopId]);

        $this->writePlatformAudit($admin['admin'], 'SHOP_STATUS_CHANGED', $shopId, $before, ['status' => $status, 'reason' => $reason]);
        Response::ok(['updated' => true]);
    }

    public function impersonateShop(): never
    {
        $admin = AuthMiddleware::requirePlatformAdmin($this->pdo, $this->config, ['FOUNDER', 'CO_FOUNDER']);
        $body = Response::readJsonBody();
        $shopId = (string) ($body['shop_id'] ?? '');

        $shop = $this->fetchShop($shopId);
        if (!$shop) {
            Response::error('Shop not found', 404);
        }

        $token = Jwt::encode([
            'scope' => 'MERCHANT',
            'sub' => 'impersonation-' . $admin['admin']['id'],
            'shop_id' => $shopId,
            'role' => 'OWNER',
            'name' => $admin['admin']['name'] . ' (HQ Support)',
            'impersonated_by' => $admin['admin']['id'],
        ], $this->config['jwt']['secret'], 900, $this->config['jwt']['issuer']);

        $this->writePlatformAudit($admin['admin'], 'IMPERSONATION_STARTED', $shopId, null, ['shop_name' => $shop['name']]);

        Response::ok([
            'impersonation_token' => $token,
            'shop' => $shop,
        ]);
    }

    public function updateGlobalConfig(): never
    {
        $admin = AuthMiddleware::requirePlatformAdmin($this->pdo, $this->config, ['FOUNDER', 'CO_FOUNDER']);
        $body = Response::readJsonBody();
        $key = (string) ($body['config_key'] ?? '');
        $value = $body['value'] ?? [];

        if ($key === '') {
            Response::error('config_key required', 422);
        }

        $prevStmt = $this->pdo->prepare('SELECT value_json FROM global_config WHERE config_key = :k');
        $prevStmt->execute([':k' => $key]);
        $before = $prevStmt->fetchColumn();

        $nowMs = Response::nowMs();
        $json = json_encode($value, JSON_UNESCAPED_UNICODE);

        $this->pdo->prepare(
            'INSERT INTO global_config (config_key, value_json, updated_by_admin_id, updated_at_ms)
             VALUES (:k, :v, :aid, :now1)
             ON DUPLICATE KEY UPDATE value_json = VALUES(value_json), updated_by_admin_id = VALUES(updated_by_admin_id), updated_at_ms = VALUES(updated_at_ms)'
        )->execute([':k' => $key, ':v' => $json, ':aid' => $admin['admin']['id'], ':now1' => $nowMs]);

        $this->writePlatformAudit($admin['admin'], 'GLOBAL_CONFIG_UPDATED', null, $before ? json_decode((string) $before, true) : null, ['config_key' => $key, 'value' => $value]);
        Response::ok(['updated' => true]);
    }

    public function listAuditLogs(): never
    {
        AuthMiddleware::requirePlatformAdmin($this->pdo, $this->config);
        $stmt = $this->pdo->query('SELECT * FROM platform_audit_logs ORDER BY created_at_ms DESC LIMIT 300');
        Response::ok(['logs' => $stmt->fetchAll()]);
    }

    private function fetchShop(string $shopId): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM shops WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $shopId]);
        return $stmt->fetch() ?: null;
    }

    private function writePlatformAudit(array $admin, string $action, ?string $shopId, mixed $before, mixed $after): void
    {
        $this->pdo->prepare(
            'INSERT INTO platform_audit_logs (id, admin_id, admin_name, admin_role, action, target_shop_id, before_json, after_json, ip_address, user_agent, created_at_ms)
             VALUES (:id, :aid, :aname, :arole, :act, :sid, :before_j, :after_j, :ip, :ua, :now)'
        )->execute([
            ':id' => Response::uuidV4(),
            ':aid' => $admin['id'],
            ':aname' => $admin['name'],
            ':arole' => $admin['role'],
            ':act' => $action,
            ':sid' => $shopId,
            ':before_j' => $before !== null ? json_encode($before, JSON_UNESCAPED_UNICODE) : null,
            ':after_j' => $after !== null ? json_encode($after, JSON_UNESCAPED_UNICODE) : null,
            ':ip' => $_SERVER['REMOTE_ADDR'] ?? '',
            ':ua' => substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
            ':now' => Response::nowMs(),
        ]);
    }
}
