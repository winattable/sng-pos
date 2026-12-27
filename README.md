# SNG POS — Unified 3-Portal Web Platform & PHP 8.2 / MySQL Backend

Responsive web platform with **100% visual, color, typography, and component parity** with the **SNG Android POS App** (`com.aistudio.raseedpos.kx7m2p`), covering all three portals plus a Hostinger-ready PHP 8.2 + MySQL 8.0/MariaDB REST & delta-sync backend.

## Architecture

| Path | Description |
| :--- | :--- |
| `frontend/` | React 19 + TypeScript + Vite + Tailwind CSS v4 SPA (builds to static `dist/` for Hostinger) |
| `backend/database/schema.sql` | 28 exact Android Room entity tables + 10 SaaS HQ tables (all money stored as `BIGINT` paise) |
| `backend/database/seed.sql` | Starter plans, global config, demo coupon, and Founder/Co-Founder admin rows |
| `backend/public/index.php` | Lightweight PHP 8.2 PDO REST API router (`/api/v1/*`) with JWT + RFC 6238 TOTP 2FA |
| `backend/src/Controllers/` | `AuthController`, `SyncController` (`/push`, `/pull`, `/pulse`, `/bootstrap`), `MerchantController`, `AdminController`, `HqController` |

### Three Portals in `frontend/`
1. **Merchant Web App (`/`)**: Home Dashboard, 3-Tap POS Billing + dynamic UPI QR + `F2`/`Ctrl+Enter` shortcuts, 58mm/80mm `JetBrains Mono` Thermal Receipt print/WhatsApp share, Items & CSV Bulk Import, Customers & Party Ledger, Restaurant Tables & Kitchen KOT Kanban, Unified Transactions, Reports Hub (CSV/Excel/PDF), and More Hub.
2. **Shop Admin Panel (`/admin/*`)**: Shop Profile & Branding (logo upload, GSTIN, UPI VPA preview), Staff & RBAC Permission Matrix, Active Devices & Sync manager, Billing/Tax/Receipt Designer with live preview, Printers & KOT Station Routing, Plan & Subscription, Data Backup & Shop Audit Log.
3. **Founder & Co-Founder Super Admin Panel (`/hq/*`)**: HQ Executive Dashboard (MRR, Active Shops, GMV, Sync Health, 12-week growth chart, Plan donut), Tenants Directory & Inspector (Plan/Trial override, Per-shop feature overrides, Suspend/Activate, Audited Support Impersonation), Plans & Promo Coupons, Remote Feature Flags & Android APK Version Gate, Support Inbox, Broadcast Notices, and Founder Team & Immutable Audit Log.

## Local Frontend Development

```powershell
cd frontend
pnpm install   # or npm install
pnpm dev       # starts http://localhost:5173
pnpm build     # type-checks and outputs static dist/
```

## Hostinger Deployment Checklist

1. **MySQL 8.0 / MariaDB**: Import `backend/database/schema.sql` and `backend/database/seed.sql` in phpMyAdmin. Rotate the seeded Founder/Co-Founder password hashes immediately.
2. **PHP 8.2+ Backend**: Copy `backend/` to your API subdomain (`api.sngpos.in`), point document root to `backend/public/`, copy `backend/config/config.example.php` to `backend/config/config.php`, and set DB credentials & a 64-char random `jwt.secret`. Enable OPcache in hPanel.
3. **Frontend Static Hosting**: Build `frontend/` (`pnpm build`) and upload `frontend/dist/*` to `app.sngpos.in` (add an `.htaccess` SPA fallback to `index.html`). Set `VITE_API_BASE_URL=https://api.sngpos.in/api/v1` before building.
4. **Daily Backup Cron**: Schedule a daily Hostinger cron job running `mysqldump` to encrypted offsite storage.
