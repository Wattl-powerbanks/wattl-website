# Private finance dashboard

The marketing site serves the login shell at /dashboard. This version runs on one persistent Node server. The browser receives the reduced ledger only after Google verification. The live website has no data connection yet.

## Local use

Use Node 24 or later. Run `npm run finance:sync` to refresh once or `npm run finance:watch` in a separate terminal for hourly updates while the process runs. Reload the dashboard to see a new snapshot. The importer opens the reporting tunnel for each run and needs the existing local read-only Stripe and MySQL configuration. If the reporting tunnel is already running, use `node scripts/finance.mjs` instead. Failed imports leave the previous snapshot intact.

Run `npm run build` and `npm run finance:serve`. Visit http://localhost:3210/dashboard. Only approved Google accounts can sign in. The session lasts eight hours. Use the exact hostname and port registered with Google.

## Confidential configuration

Keep .env.local and .env.finance private and backed up outside source control. Never commit, upload as build artefacts or expose either to the marketing site. The private settings file includes invoice history, commissions, venue dates, payment records and reconciliation decisions. Snapshot imports replace only snapshot.json. Use the Settings, Expenses, Revenue, Venues and Refunds forms to maintain the other data. Save changes after editing. The schema lives in src/app/dashboard/model.ts.

Server configuration uses FINANCE_CLIENT_ID (Google web client), FINANCE_USERS (comma-separated verified emails), FINANCE_SECRET (random server-only signing key of at least 32 bytes) and FINANCE_ORIGIN (exact origin, no trailing slash). Register the HTTPS origin before public hosting. Keep the importer separate from the web process. File storage requires a single writer on a persistent volume. Serverless deployment needs an approved private store with atomic revision checks, a scheduled importer, and a secure migration of the private settings. Do not ship the local files with a Vercel build.

## Reconciliation

Sydney reporting starts in October 2026. A lookback matches earlier charges with later refunds. Review unknown payments before settling. Each correction applies to a Stripe charge and its refunds. Stripe payouts are excluded. Only distinct rental orders with positive remaining rental income count as paid rentals. Commission is rounded per charge and adjusted as refunds occur. Enter actual invoices by service month. Missing months use the available preceding invoices in the chosen window. A monthly extra applies from its first service month.

Venue start estimates determine quarterly due dates. All recorded commission counts, including activity before a launch post. Previous payments must be entered before relying on outstanding balances. No payment or refund is initiated by this dashboard. Changing rates recomputes history. Confirm device losses before enabling replacement costs, especially where a manual invoice and an order may describe the same loss.

Run `npm run finance:test` for model checks. With the server running, `node scripts/finance-browser.mjs` checks unauthenticated access and exercises the UI with synthetic records using Playwright Chromium.

## Monthly invoices

The local monthly job reads supplier records from the company mailbox and calls `node scripts/finance-invoice.mjs <aws|google> <YYYY-MM> <AUD-cents>` for each verified service month. It leaves missing invoices estimated and refuses conflicting amounts. It uses the same write lock as the dashboard. Refresh the dashboard after an import. Venue spelling corrections live in the private .env.finance/aliases.json mapping.
