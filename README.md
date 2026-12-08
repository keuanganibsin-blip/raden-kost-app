# RADEN KOST — Property Management System

Front-desk app for a 10–20 room kost/hotel: colour-coded room grid, bookings (hourly/daily/weekly/monthly), check-in/out, housekeeping, maintenance, payments and a 5-minute check-out alarm. All UI text is Indonesian, money in IDR, times in Asia/Jakarta (WIB).

**Stack:** TanStack Start (React 19 + Vite), TypeScript, Tailwind CSS 4, shadcn/ui, deployed on Netlify.

## Run locally
```bash
pnpm install
netlify dev --port 8889   # or: pnpm dev
```

## Status
Stage 1 (interface) is done and works on in-memory demo data that resets on reload. Next up: database, staff login and roles, receipts, server-scheduled push alerts, PWA, and financial reports. See [PLAN.md](PLAN.md).
