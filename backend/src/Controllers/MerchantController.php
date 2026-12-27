<?php

declare(strict_types=1);

namespace Sng\Controllers;

use PDO;
use Sng\Core\AuthMiddleware;
use Sng\Core\Response;

final class MerchantController
{
    public function __construct(private PDO $pdo, private array $config) {}

    public function dashboard(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config);
        $shopId = (string) $claims['shop_id'];

        $startOfDayMs = strtotime('today midnight') * 1000;

        $kpiStmt = $this->pdo->prepare(
            "SELECT COUNT(*) AS bill_count, COALESCE(SUM(total_paise), 0) AS sales_paise
             FROM bills
             WHERE shop_id = :shop_id AND status = 'PAID' AND deleted_at_ms IS NULL AND created_at_ms >= :sod"
        );
        $kpiStmt->execute([':shop_id' => $shopId, ':sod' => $startOfDayMs]);
        $kpi = $kpiStmt->fetch();

        $itemsStmt = $this->pdo->prepare(
            "SELECT bl.item_id, bl.item_name, SUM(bl.quantity) AS qty_sold, SUM(bl.line_total_paise) AS revenue_paise
             FROM bill_lines bl
             JOIN bills b ON b.id = bl.bill_id
             WHERE bl.shop_id = :shop_id AND b.status = 'PAID' AND b.deleted_at_ms IS NULL AND b.created_at_ms >= :sod
             GROUP BY bl.item_id, bl.item_name
             ORDER BY qty_sold DESC
             LIMIT 10"
        );
        $itemsStmt->execute([':shop_id' => $shopId, ':sod' => $startOfDayMs]);
        $topItems = $itemsStmt->fetchAll();

        $recentStmt = $this->pdo->prepare(
            'SELECT * FROM bills WHERE shop_id = :shop_id AND deleted_at_ms IS NULL ORDER BY created_at_ms DESC LIMIT 20'
        );
        $recentStmt->execute([':shop_id' => $shopId]);
        $recentBills = $recentStmt->fetchAll();

        Response::ok([
            'today_sales_paise' => (int) ($kpi['sales_paise'] ?? 0),
            'today_bill_count' => (int) ($kpi['bill_count'] ?? 0),
            'top_items' => $topItems,
            'recent_bills' => $recentBills,
        ]);
    }

    public function createBill(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config);
        $shopId = (string) $claims['shop_id'];
        $body = Response::readJsonBody();

        $lines = $body['lines'] ?? [];
        if (!is_array($lines) || $lines === []) {
            Response::error('At least one line item is required', 422);
        }

        $nowMs = Response::nowMs();
        $billId = (string) ($body['id'] ?? Response::uuidV4());
        $billNumber = (string) ($body['bill_number'] ?? ('INV-' . date('Ymd-His')));

        $this->pdo->beginTransaction();
        try {
            $stmt = $this->pdo->prepare(
                'INSERT INTO bills (id, shop_id, bill_number, financial_year, order_id, table_label, cashier_user_id, customer_id, subtotal_paise, discount_paise, service_charge_paise, cgst_paise, sgst_paise, igst_paise, round_off_paise, total_paise, status, created_at_ms, updated_at_ms)
                 VALUES (:id, :shop_id, :bill_number, :fy, :order_id, :table_label, :cashier, :customer_id, :sub, :disc, :svc, :cgst, :sgst, :igst, :rnd, :tot, :status, :now1, :now2)'
            );
            $stmt->execute([
                ':id' => $billId,
                ':shop_id' => $shopId,
                ':bill_number' => $billNumber,
                ':fy' => (string) ($body['financial_year'] ?? '2026-27'),
                ':order_id' => $body['order_id'] ?? null,
                ':table_label' => (string) ($body['table_label'] ?? ''),
                ':cashier' => (string) $claims['sub'],
                ':customer_id' => $body['customer_id'] ?? null,
                ':sub' => (int) ($body['subtotal_paise'] ?? 0),
                ':disc' => (int) ($body['discount_paise'] ?? 0),
                ':svc' => (int) ($body['service_charge_paise'] ?? 0),
                ':cgst' => (int) ($body['cgst_paise'] ?? 0),
                ':sgst' => (int) ($body['sgst_paise'] ?? 0),
                ':igst' => (int) ($body['igst_paise'] ?? 0),
                ':rnd' => (int) ($body['round_off_paise'] ?? 0),
                ':tot' => (int) ($body['total_paise'] ?? 0),
                ':status' => (string) ($body['status'] ?? 'PAID'),
                ':now1' => $nowMs,
                ':now2' => $nowMs,
            ]);

            $lineStmt = $this->pdo->prepare(
                'INSERT INTO bill_lines (id, shop_id, bill_id, item_id, item_name, quantity, unit_price_paise, gst_rate_basis_points, tax_paise, line_total_paise, created_at_ms, updated_at_ms)
                 VALUES (:id, :shop_id, :bill_id, :item_id, :item_name, :qty, :unit_price, :gst_bp, :tax, :line_total, :now1, :now2)'
            );
            $stockStmt = $this->pdo->prepare('UPDATE items SET stock_quantity = GREATEST(0, stock_quantity - :qty), updated_at_ms = :now WHERE id = :item_id AND shop_id = :shop_id');

            foreach ($lines as $line) {
                $qty = (int) ($line['quantity'] ?? 1);
                $lineStmt->execute([
                    ':id' => Response::uuidV4(),
                    ':shop_id' => $shopId,
                    ':bill_id' => $billId,
                    ':item_id' => (string) $line['item_id'],
                    ':item_name' => (string) $line['item_name'],
                    ':qty' => $qty,
                    ':unit_price' => (int) ($line['unit_price_paise'] ?? 0),
                    ':gst_bp' => (int) ($line['gst_rate_basis_points'] ?? 0),
                    ':tax' => (int) ($line['tax_paise'] ?? 0),
                    ':line_total' => (int) ($line['line_total_paise'] ?? 0),
                    ':now1' => $nowMs,
                    ':now2' => $nowMs,
                ]);
                $stockStmt->execute([':qty' => $qty, ':now' => $nowMs, ':item_id' => (string) $line['item_id'], ':shop_id' => $shopId]);
            }

            $payments = $body['payments'] ?? [];
            $payStmt = $this->pdo->prepare(
                'INSERT INTO payments (id, shop_id, bill_id, method, amount_paise, tendered_paise, change_paise, reference_note, created_at_ms, updated_at_ms)
                 VALUES (:id, :shop_id, :bill_id, :method, :amount, :tendered, :change, :note, :now1, :now2)'
            );
            foreach ($payments as $p) {
                $payStmt->execute([
                    ':id' => Response::uuidV4(),
                    ':shop_id' => $shopId,
                    ':bill_id' => $billId,
                    ':method' => (string) ($p['method'] ?? 'CASH'),
                    ':amount' => (int) ($p['amount_paise'] ?? 0),
                    ':tendered' => (int) ($p['tendered_paise'] ?? 0),
                    ':change' => (int) ($p['change_paise'] ?? 0),
                    ':note' => (string) ($p['reference_note'] ?? ''),
                    ':now1' => $nowMs,
                    ':now2' => $nowMs,
                ]);
            }

            $this->pdo->commit();
        } catch (\Throwable $e) {
            $this->pdo->rollBack();
            Response::error('Failed to create bill', 500, ['detail' => $e->getMessage()]);
        }

        Response::ok(['bill_id' => $billId, 'bill_number' => $billNumber], 201);
    }

    public function listItems(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config);
        $stmt = $this->pdo->prepare('SELECT * FROM items WHERE shop_id = :shop_id AND deleted_at_ms IS NULL ORDER BY name ASC');
        $stmt->execute([':shop_id' => $claims['shop_id']]);
        Response::ok(['items' => $stmt->fetchAll()]);
    }

    public function listCustomers(): never
    {
        $claims = AuthMiddleware::requireMerchant($this->pdo, $this->config);
        $stmt = $this->pdo->prepare('SELECT * FROM customers WHERE shop_id = :shop_id AND deleted_at_ms IS NULL ORDER BY name ASC');
        $stmt->execute([':shop_id' => $claims['shop_id']]);
        Response::ok(['customers' => $stmt->fetchAll()]);
    }
}
