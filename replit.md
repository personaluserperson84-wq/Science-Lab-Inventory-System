# Science Laboratory Inventory Management System

A complete, professional web application for school science lab staff to manage equipment and supplies, track borrowing, and monitor stock levels.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port varies)
- `pnpm --filter @workspace/lab-inventory run dev` — run the frontend (port varies)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `SESSION_SECRET`

## Default Credentials

- Username: `admin`
- Password: `admin123`
- (Change via Settings → Change Password after first login)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 18 + Vite, Tailwind CSS v4, Framer Motion, Recharts, next-themes
- API: Express 5 + express-session + connect-pg-simple
- Auth: bcrypt password hashing, PostgreSQL-backed sessions
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Barcodes: JsBarcode (CODE128)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `lib/db/src/schema/` — DB schema: items, categories, borrows, returns, settings
- `artifacts/api-server/src/routes/` — Express route handlers (auth, items, borrows, returns, transactions, dashboard, settings)
- `artifacts/lab-inventory/src/pages/` — React pages (Login, Dashboard, Inventory, Borrow, Return, History, Settings)
- `artifacts/lab-inventory/src/components/layout/AppShell.tsx` — Sidebar layout
- `artifacts/lab-inventory/src/components/Barcode.tsx` — JsBarcode CODE128 barcode renderer

## Features

- **Login** — Secure admin login with bcrypt + session cookies. Change password in Settings.
- **Dashboard** — Stats cards (Total Items, Available, Borrowed, Returned, Damaged, Lost, Low Stock, Overdue), charts (borrows by month, items by category, stock status), recent transactions.
- **Inventory** — Full CRUD: add/edit/delete items. Auto-generates item codes and barcodes. Search, filter by category/status, sort. Generate + print barcodes.
- **Borrow Item** — Form: Borrower Name, Student ID, Grade & Section, Teacher, Subject, Item selector, Quantity, Borrow Date, Due Date, Remarks. Automatically deducts from available stock.
- **Return Item** — Look up active borrows by barcode or borrower search. Fields: Quantity Returned, Return Date, Condition (Good/Damaged/Lost), Remarks. Automatically updates stock.
- **History** — Full transaction log (borrows + returns). Search, filter by type and date range. Print.
- **Settings** — Edit school name, logo URL, admin username. Change password.

## Architecture decisions

- Session-based auth with PostgreSQL session store (connect-pg-simple). The `session` table is created manually (DDL in DB).
- Barcode format: `LAB{id:04d}{timestamp:6d}` — guaranteed unique per item.
- Item codes follow `ITM-{id:05d}` pattern, set immediately after insert.
- Stock deduction happens atomically in the borrow route; return condition determines whether stock is restored (good = restore, damaged/lost = don't restore, lost also reduces total quantity).
- React Query retry is configured to NOT retry on 4xx errors (critical for session 401 handling).
- The `ApiError` class from `@workspace/api-client-react` is used for retry discrimination.

## User preferences

_Populate as the user provides preferences._

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after changing `lib/api-spec/openapi.yaml`
- After DB schema changes, run `pnpm --filter @workspace/db run push`
- The `session` table must exist in the DB for sessions to work (created manually or by connect-pg-simple with `createTableIfMissing: true`)
- React Query must not retry on 4xx responses — configured in `App.tsx` QueryClient options
