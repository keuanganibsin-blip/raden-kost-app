# RADEN KOST — Delivery Status & Roadmap

Last reviewed: 8 December 2026

## Delivered

1. **Core interface and front-desk workflow** ✅
   - Dashboard, room grid, room details, reservations, check-in/check-out, housekeeping, maintenance, and payment views.
   - Indonesian UI, IDR currency, and Asia/Jakarta (WIB) time conventions.

2. **Database and authentication** ✅
   - Supabase is used for persistent application data and authentication.
   - Owner account and staff-facing login are in place.
   - The production login was verified after the Cloudflare migration.

3. **Room inventory and pricing** ✅
   - 18 rooms are available in the application.
   - Room details and rental rates can be edited without replacing the existing room inventory.

4. **Reservations and stay lifecycle** ✅
   - Hourly, daily, weekly, and monthly booking flows.
   - Check-in/check-out and housekeeping status transitions.
   - Existing production bookings were confirmed intact after migration.

5. **Payments and transaction history** ✅
   - Payment records and payment methods are available in the application.
   - Revenue reporting uses the actual payment date, not the booking creation date.
   - Do not alter or delete production booking/payment records during maintenance.

6. **Financial reports** ✅
   - Date filters, revenue totals, transaction counts, payment-method summaries, room/rental-type breakdowns, and daily trend.
   - Searchable transaction history, print/PDF, and CSV export.

7. **Cloudflare deployment migration** ✅
   - Cloudflare Workers deployment is live and login has been tested.
   - Supabase build-time variables are configured in Cloudflare build settings.
   - Netlify is retained as a fallback deployment.

## Optional follow-up work

8. **Automated regression and production-readiness checks** 🟡
   - Run typecheck, lint, automated tests, and production build in CI.
   - Add targeted tests for booking overlap prevention, payment idempotency, and report date boundaries.
   - Review backup/restore procedures before making any database or schema changes.

9. **Receipts and notifications** 🟡
   - Confirm whether printable receipts and reprints are required.
   - Server-scheduled reminders, Web Push, notification history, and PWA support are optional enhancements, not prerequisites for the current front-desk workflow.

## Operational safeguards

- Preserve all existing Supabase production data.
- Do not change working Cloudflare deployment settings without a concrete issue.
- Keep Netlify available as a fallback until Cloudflare stability is established over time.
- Never commit Supabase secret/service-role keys; only the browser publishable key belongs in the Vite build configuration.
- No paid plan or service upgrade without explicit owner approval.
