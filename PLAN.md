# RADEN KOST — Roadmap

1. **Stage 1 – Visual interface & responsive dashboard** ✅ Done. Navy sidebar, mobile bottom nav, dashboard, Front Desk room grid with stats/filters, room detail sheet, booking dialog, in-app 5-minute alert, reservations, check-in/out, housekeeping, maintenance, payments list, rate editing. Data is in-memory demo data (`src/data/fixtures.ts`) behind `src/lib/pms-store.tsx`.
2. **Stage 2 – Database & authentication** ⏳ Postgres tables (profiles, rooms, bookings, payments, pricing_settings, notification_logs, push_subscriptions, room_status_history, activity_logs), staff login, Owner/Admin/Receptionist roles.
3. **Stage 3 – Rooms & pricing persisted** ⏳ Move room/rate actions to server functions.
4. **Stage 4 – Reservations & check-in/out persisted** ⏳ Server-side overlap validation (port `src/lib/pricing.ts`).
5. **Stage 5 – Payments & receipts** ⏳ Receipts (print, PDF, WhatsApp, thermal layout, reprint).
6. **Stage 6 – Server-scheduled 5-minute alerts** ⏳ Scheduled function + Web Push + service worker, dedupe, notification history, PWA manifest.
7. **Stage 7 – Financial reports** ⏳ Ranges, by room/rental type, charts, PDF/Excel export.
8. **Stage 8 – Testing & production readiness** ⏳
