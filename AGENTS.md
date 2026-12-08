# AGENTS.md

RADEN KOST property management app (TanStack Start + React 19 + Tailwind 4 + shadcn/ui on Netlify). **Read PLAN.md first** for what is done and what comes next.

## Architecture
- `src/lib/pms-store.tsx` — React context holding all state + every action (createBooking, checkIn, checkOut, extendStay, cancelBooking, changeRoom, recordPayment, setRoomStatus, updateRoomRates). Actions validate and return `ActionResult`. Also runs the in-app 5-minute check-out monitor and alarm sound. Components only talk to this context, so persistence can be swapped in behind it.
- `src/data/fixtures.ts` — demo data, generated relative to "now" (loaded client-side in `useEffect` to avoid hydration mismatch). Replace with database queries in Stage 2.
- `src/lib/pricing.ts` — pure rules (checkout calc, totals, overlap detection, payment status); reuse on the server.
- `src/lib/format.ts` — IDR + Asia/Jakarta formatting; WIB is fixed UTC+7.
- `src/lib/room-status.ts` — status labels/colours (full Tailwind class strings).
- `src/components/app-shell.tsx` — sidebar, top bar, mobile nav; mounts global RoomDetailSheet, BookingDialog, CheckoutAlertDialog.
- `src/routes/` — Indonesian URL slugs (`/front-desk`, `/kamar`, `/reservasi`, `/check-in-out`, `/housekeeping`, `/perbaikan`, `/pembayaran`, `/laporan`, `/pengguna`, `/pengaturan`). Laporan/Pengguna/Pengaturan are preview pages (`ModulePreview`).

## Conventions
- All user-facing text in Indonesian; currency IDR; timezone Asia/Jakarta.
- Store dates as UTC ISO strings; convert only for display/input.
- Use `@/` imports; strict TS (no unused locals).
- Persist data with Netlify platform primitives (Netlify Database) when building Stage 2.
