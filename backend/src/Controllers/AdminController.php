<?php

declare(strict_types=1);

namespace Sng\Controllers;

use PDO;
use Sng\Core\AuthMiddleware;
use Sng\Core\Response;

final class AdminController
{
    public function __construct(private PDO $pdo, private array $config) {}

    public function getShopProfile(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config, ['OWNER', 'MANAGER']);
        $stmt = $this->pdo->prepare('SELECT * FROM shops WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $claims['shop_id']]);
        Response::ok(['shop' => $stmt->fetch()]);
    }

    public function updateShopProfile(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config, ['OWNER']);
        $shopId = (string) $claims['shop_id'];
        $body = Response::readJsonBody();
        $nowMs = Response::nowMs();

        $stmt = $this->pdo->prepare(
            'UPDATE shops SET name = :name, owner_name = :owner_name, phone = :phone, email = :email, address = :address,
             business_type = :business_type, gstin = :gstin, fssai_number = :fssai, is_gst_registered = :is_gst,
             upi_id = :upi_id, receipt_footer = :footer, invoice_prefix = :prefix, paper_width_mm = :paper,
             updated_at_ms = :now
             WHERE id = :id'
        );
        $stmt->execute([
            ':name' => (string) ($body['name'] ?? ''),
            ':owner_name' => (string) ($body['owner_name'] ?? ''),
            ':phone' => (string) ($body['phone'] ?? ''),
            ':email' => (string) ($body['email'] ?? ''),
            ':address' => (string) ($body['address'] ?? ''),
            ':business_type' => (string) ($body['business_type'] ?? 'RESTAURANT'),
            ':gstin' => (string) ($body['gstin'] ?? ''),
            ':fssai' => (string) ($body['fssai_number'] ?? ''),
            ':is_gst' => !empty($body['is_gst_registered']) ? 1 : 0,
            ':upi_id' => (string) ($body['upi_id'] ?? ''),
            ':footer' => (string) ($body['receipt_footer'] ?? 'Thank you! Visit again.'),
            ':prefix' => (string) ($body['invoice_prefix'] ?? 'INV'),
            ':paper' => (int) ($body['paper_width_mm'] ?? 58),
            ':now' => $nowMs,
            ':id' => $shopId,
        ]);

        $this->writeShopAudit($shopId, (string) $claims['sub'], (string) ($claims['name'] ?? ''), 'SHOP_PROFILE_UPDATED', 'shops', $shopId, 'Updated shop settings & branding');
        Response::ok(['updated' => true]);
    }

    public function listStaff(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config, ['OWNER', 'MANAGER']);
        $stmt = $this->pdo->prepare('SELECT id, shop_id, name, phone, email, role, max_discount_percent, is_active, created_at_ms, updated_at_ms FROM users WHERE shop_id = :shop_id AND deleted_at_ms IS NULL ORDER BY created_at_ms ASC');
        $stmt->execute([':shop_id' => $claims['shop_id']]);
        Response::ok(['staff' => $stmt->fetchAll()]);
    }

    public function listDevices(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config, ['OWNER', 'MANAGER']);
        $stmt = $this->pdo->prepare('SELECT * FROM devices WHERE shop_id = :shop_id AND deleted_at_ms IS NULL ORDER BY last_seen_at_ms DESC');
        $stmt->execute([':shop_id' => $claims['shop_id']]);
        Response::ok(['devices' => $stmt->fetchAll()]);
    }

    public function revokeDevice(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config, ['OWNER']);
        $body = Response::readJsonBody();
        $deviceId = (string) ($body['device_id'] ?? '');
        $nowMs = Response::nowMs();

        $this->pdo->prepare('UPDATE devices SET is_revoked = 1, updated_at_ms = :now WHERE id = :id AND shop_id = :shop_id')
            ->execute([':now' => $nowMs, ':id' => $deviceId, ':shop_id' => $claims['shop_id']]);

        $this->writeShopAudit((string) $claims['shop_id'], (string) $claims['sub'], (string) ($claims['name'] ?? ''), 'DEVICE_REVOKED', 'devices', $deviceId, 'Revoked terminal session');
        Response::ok(['revoked' => true]);
    }

    public function listAuditLogs(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config, ['OWNER', 'MANAGER']);
        $stmt = $this->pdo->prepare('SELECT * FROM audit_logs WHERE shop_id = :shop_id ORDER BY created_at_ms DESC LIMIT 200');
        $stmt->execute([':shop_id' => $claims['shop_id']]);
        Response::ok(['logs' => $stmt->fetchAll()]);
    }

    private function writeShopAudit(string $shopId, string $actorId, string $actorName, string $action, string $entityType, string $entityId, string $details): void
    {
        $nowMs = Response::nowMs();
        $this->pdo->prepare('INSERT INTO audit_logs (id, shop_id, actor_user_id, actor_name, action, entity_type, entity_id, details, created_at_ms, updated_at_ms) VALUES (:id, :sid, :aid, :aname, :act, :etype, :eid, :det, :now1, :now2)')
            ->execute([
                ':id' => Response::uuidV4(),
                ':sid' => $shopId,
                ':aid' => $actorId,
                ':aname' => $actorName,
                ':act' => $action,
                ':etype' => $entityType,
                ':eid' => $entityId,
                ':det' => $details,
                ':now1' => $nowMs,
                ':now2' => $nowMs,
            ]);
    }
}
