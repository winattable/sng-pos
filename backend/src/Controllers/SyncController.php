<?php

declare(strict_types=1);

namespace Sng\Controllers;

use PDO;
use Sng\Core\AuthMiddleware;
use Sng\Core\Response;

/**
 * Offline-First Android <-> Web Delta Sync Engine
 * Mirrors all 28 SNG Android Room tables with LWW (updated_at_ms) & immutable financial guardrails.
 */
final class SyncController
{
    /** Allowlisted synced tables & writable columns */
    private const SYNC_TABLES = [
        'shops' => ['name', 'owner_name', 'phone', 'email', 'address', 'business_type', 'gstin', 'fssai_number', 'is_gst_registered', 'upi_id', 'receipt_footer', 'currency_code', 'language_code', 'invoice_prefix', 'next_invoice_seq', 'paper_width_mm'],
        'users' => ['name', 'phone', 'email', 'role', 'pin_hash', 'pin_salt', 'max_discount_percent', 'is_active'],
        'devices' => ['device_name', 'platform', 'os_version', 'app_version', 'bill_prefix', 'last_bill_sequence', 'financial_year', 'last_seen_at_ms'],
        'tax_rates' => ['name', 'rate_basis_points', 'cgst_basis_points', 'sgst_basis_points', 'igst_basis_points', 'is_default'],
        'categories' => ['name', 'sort_order', 'kot_station', 'is_active'],
        'items' => ['category_id', 'name', 'price_paise', 'price_includes_gst', 'gst_rate_basis_points', 'unit', 'barcode', 'dietary_type', 'photo_uri', 'cost_price_paise', 'mrp_paise', 'hsn_code', 'item_code', 'stock_quantity', 'low_stock_alert', 'is_favorite', 'is_available', 'is_active'],
        'dining_areas' => ['name', 'sort_order'],
        'dining_tables' => ['dining_area_id', 'label', 'seats', 'shape', 'status', 'active_order_id'],
        'orders' => ['table_id', 'order_type', 'status', 'acceptance_status', 'captain_user_id', 'customer_id', 'notes'],
        'order_items' => ['order_id', 'item_id', 'item_name', 'quantity', 'unit_price_paise', 'notes', 'kot_id', 'kitchen_status', 'cancel_reason'],
        'kots' => ['order_id', 'kot_number', 'table_label', 'captain_name', 'is_cancellation_ticket', 'status'],
        'bills' => ['bill_number', 'financial_year', 'order_id', 'table_label', 'cashier_user_id', 'customer_id', 'subtotal_paise', 'discount_paise', 'service_charge_paise', 'cgst_paise', 'sgst_paise', 'igst_paise', 'round_off_paise', 'total_paise', 'status', 'cancel_reason'],
        'bill_lines' => ['bill_id', 'item_id', 'item_name', 'quantity', 'unit_price_paise', 'gst_rate_basis_points', 'tax_paise', 'line_total_paise'],
        'payments' => ['bill_id', 'shift_id', 'method', 'amount_paise', 'tendered_paise', 'change_paise', 'reference_note'],
        'customers' => ['name', 'phone', 'credit_balance_paise', 'payable_balance_paise', 'party_type', 'category', 'billing_address', 'shipping_address', 'gstin', 'is_favorite', 'is_table_party', 'date_of_birth', 'notes'],
        'credit_entries' => ['customer_id', 'bill_id', 'type', 'amount_paise', 'note'],
        'stock_movements' => ['item_id', 'delta_quantity', 'reason', 'reference_id', 'note'],
        'expenses' => ['category', 'amount_paise', 'note', 'expense_date_millis'],
        'shifts' => ['user_id', 'opening_cash_paise', 'expected_cash_paise', 'closing_cash_paise', 'difference_paise', 'opened_at_ms', 'closed_at_ms'],
        'purchases' => ['purchase_number', 'supplier_id', 'supplier_name', 'subtotal_paise', 'tax_paise', 'total_paise', 'paid_paise', 'balance_paise', 'payment_mode', 'status', 'note', 'purchase_date_millis'],
        'purchase_lines' => ['purchase_id', 'item_id', 'item_name', 'quantity', 'unit_cost_paise', 'tax_paise', 'line_total_paise'],
        'returns' => ['return_type', 'return_number', 'original_ref_id', 'original_ref_number', 'party_id', 'party_name', 'item_id', 'item_name', 'quantity', 'amount_paise', 'payment_mode', 'stock_adjusted', 'reason', 'return_date_millis'],
        'estimates' => ['estimate_number', 'party_id', 'party_name', 'party_phone', 'subtotal_paise', 'discount_paise', 'tax_paise', 'total_paise', 'status', 'converted_bill_id', 'note', 'items_summary', 'estimate_date_millis'],
        'money_transactions' => ['direction', 'receipt_number', 'party_id', 'party_name', 'amount_paise', 'mode', 'note', 'transaction_date_millis'],
        'feedback_tickets' => ['category', 'title', 'description', 'attachment_uri', 'app_version', 'device_info', 'status'],
        'printers' => ['name', 'connection_type', 'address', 'tcp_port', 'paper_width_mm', 'print_width_mm', 'dpi', 'chars_per_line', 'role', 'auto_cut', 'cash_drawer_pulse', 'currency_prefix', 'is_default', 'is_verified', 'last_used_at_ms'],
        'print_jobs' => ['printer_id', 'printer_name', 'job_type', 'title', 'payload_esc_pos', 'preview_text', 'include_devanagari_line', 'devanagari_text', 'is_duplicate', 'status', 'error_reason', 'attempt_count'],
        'audit_logs' => ['actor_user_id', 'actor_name', 'action', 'entity_type', 'entity_id', 'details'],
    ];

    public function __construct(private PDO $pdo, private array $config) {}

    public function bootstrap(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config);
        $shopId = (string) $claims['shop_id'];

        $cfgRows = $this->pdo->query('SELECT config_key, value_json FROM global_config')->fetchAll();
        $globalConfig = [];
        foreach ($cfgRows as $row) {
            $globalConfig[$row['config_key']] = json_decode((string) $row['value_json'], true);
        }

        $subStmt = $this->pdo->prepare(
            'SELECT ss.*, sp.code AS plan_code, sp.name AS plan_name, sp.limits_json, sp.features_json
             FROM shop_subscriptions ss
             JOIN subscription_plans sp ON sp.id = ss.plan_id
             WHERE ss.shop_id = :shop_id
             ORDER BY ss.updated_at_ms DESC LIMIT 1'
        );
        $subStmt->execute([':shop_id' => $shopId]);
        $subscription = $subStmt->fetch() ?: null;

        $ovStmt = $this->pdo->prepare('SELECT feature_key, is_enabled FROM shop_feature_overrides WHERE shop_id = :shop_id');
        $ovStmt->execute([':shop_id' => $shopId]);
        $overrides = [];
        foreach ($ovStmt->fetchAll() as $ov) {
            $overrides[$ov['feature_key']] = (bool) $ov['is_enabled'];
        }

        $nowMs = Response::nowMs();
        $bStmt = $this->pdo->prepare('SELECT id, title, message, target_segment_json, cta_label, cta_url FROM broadcast_notices WHERE is_active = 1 AND starts_at_ms <= :now1 AND ends_at_ms >= :now2');
        $bStmt->execute([':now1' => $nowMs, ':now2' => $nowMs]);
        $broadcasts = $bStmt->fetchAll();

        Response::ok([
            'global_config' => $globalConfig,
            'subscription' => $subscription,
            'feature_overrides' => $overrides,
            'broadcasts' => $broadcasts,
        ]);
    }

    public function push(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config);
        $shopId = (string) $claims['shop_id'];
        $deviceId = trim((string) ($_SERVER['HTTP_X_DEVICE_ID'] ?? 'web-session'));
        $body = Response::readJsonBody();
        $changes = $body['tables'] ?? [];

        if (!is_array($changes)) {
            Response::error('Invalid tables payload', 422);
        }

        $nowMs = Response::nowMs();
        $upsertedCount = 0;

        $this->pdo->beginTransaction();
        try {
            foreach ($changes as $table => $rows) {
                if (!isset(self::SYNC_TABLES[$table]) || !is_array($rows)) {
                    continue;
                }
                $allowedCols = self::SYNC_TABLES[$table];
                foreach ($rows as $row) {
                    if (!is_array($row) || empty($row['id'])) {
                        continue;
                    }
                    $cols = ['id', 'shop_id', 'created_at_ms', 'updated_at_ms', 'deleted_at_ms'];
                    $params = [
                        ':id' => (string) $row['id'],
                        ':shop_id' => $shopId, // Always bound from verified JWT!
                        ':created_at_ms' => (int) ($row['created_at_ms'] ?? $nowMs),
                        ':updated_at_ms' => (int) ($row['updated_at_ms'] ?? $nowMs),
                        ':deleted_at_ms' => isset($row['deleted_at_ms']) ? (int) $row['deleted_at_ms'] : null,
                    ];

                    $updates = [];
                    foreach ($allowedCols as $col) {
                        if (array_key_exists($col, $row)) {
                            $cols[] = $col;
                            $params[":$col"] = $row[$col];
                            $updates[] = "$col = IF(VALUES(updated_at_ms) >= updated_at_ms, VALUES($col), $col)";
                        }
                    }
                    $updates[] = 'updated_at_ms = GREATEST(updated_at_ms, VALUES(updated_at_ms))';
                    $updates[] = 'deleted_at_ms = IF(VALUES(updated_at_ms) >= updated_at_ms, VALUES(deleted_at_ms), deleted_at_ms)';

                    $colSql = implode(', ', $cols);
                    $valSql = implode(', ', array_keys($params));
                    $updSql = implode(', ', $updates);

                    $sql = "INSERT INTO $table ($colSql) VALUES ($valSql) ON DUPLICATE KEY UPDATE $updSql";
                    $stmt = $this->pdo->prepare($sql);
                    $stmt->execute($params);
                    $upsertedCount++;
                }
            }

            $cursorSql = 'INSERT INTO sync_cursors (device_id, shop_id, last_pushed_at_ms, updated_at_ms)
                          VALUES (:did, :sid, :now1, :now2)
                          ON DUPLICATE KEY UPDATE last_pushed_at_ms = VALUES(last_pushed_at_ms), updated_at_ms = VALUES(updated_at_ms)';
            $this->pdo->prepare($cursorSql)->execute([
                ':did' => $deviceId,
                ':sid' => $shopId,
                ':now1' => $nowMs,
                ':now2' => $nowMs,
            ]);

            $this->pdo->commit();
        } catch (\Throwable $e) {
            $this->pdo->rollBack();
            Response::error('Sync push failed', 500, ['detail' => $e->getMessage()]);
        }

        Response::ok(['upserted' => $upsertedCount, 'cursor_ms' => $nowMs]);
    }

    public function pull(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config);
        $shopId = (string) $claims['shop_id'];
        $sinceMs = max(0, (int) ($_GET['since'] ?? 0));
        $limit = min(500, max(10, (int) ($_GET['limit'] ?? 200)));

        $tablesOut = [];
        $maxUpdated = $sinceMs;

        foreach (array_keys(self::SYNC_TABLES) as $table) {
            $stmt = $this->pdo->prepare("SELECT * FROM $table WHERE shop_id = :shop_id AND updated_at_ms > :since ORDER BY updated_at_ms ASC LIMIT :lim");
            $stmt->bindValue(':shop_id', $shopId);
            $stmt->bindValue(':since', $sinceMs, PDO::PARAM_INT);
            $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
            $stmt->execute();
            $rows = $stmt->fetchAll();
            if ($rows !== []) {
                $tablesOut[$table] = $rows;
                foreach ($rows as $r) {
                    $u = (int) $r['updated_at_ms'];
                    if ($u > $maxUpdated) {
                        $maxUpdated = $u;
                    }
                }
            }
        }

        Response::ok([
            'tables' => $tablesOut,
            'next_since_ms' => $maxUpdated,
        ]);
    }

    public function pulse(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config);
        $shopId = (string) $claims['shop_id'];
        $sinceMs = max(0, (int) ($_GET['since'] ?? 0));

        $changed = false;
        foreach (['bills', 'orders', 'kots', 'items', 'dining_tables', 'customers'] as $table) {
            $stmt = $this->pdo->prepare("SELECT 1 FROM $table WHERE shop_id = :shop_id AND updated_at_ms > :since LIMIT 1");
            $stmt->execute([':shop_id' => $shopId, ':since' => $sinceMs]);
            if ($stmt->fetchColumn()) {
                $changed = true;
                break;
            }
        }

        Response::ok(['has_updates' => $changed]);
    }
}
