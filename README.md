# RADEN KOST — Property Management System

RADEN KOST is an Indonesian-language front-desk and property-management app for a 9-room boarding house. It supports hourly, daily, weekly, and monthly bookings; room and rate management; check-in/check-out; housekeeping; payments; and financial reporting. Currency is IDR and operating time is Asia/Jakarta (WIB).

## Production deployment

- **Primary:** Cloudflare Workers — https://raden-kost-app.keuanganibsin.workers.dev
- **Repository:** https://github.com/keuanganibsin-blip/raden-kost-app
- **Database and authentication:** Supabase

The Cloudflare deployment has been migrated and login has been verified. Existing room, booking, and payment data were confirmed intact after the migration. Keep the Netlify deployment available as a fallback.

## Room inventory

- 9 active rooms (current inventory is managed in Supabase)
- Supported room types: `REGULER` and `EXECUTIVE`

## Main capabilities

- Owner/staff sign-in
- Room inventory and editable room details, facilities, and rental rates
- Hourly, daily, weekly, and monthly reservations
- Check-in, check-out, and room-cleaning status workflow
- Payment records and payment-method summaries
- Revenue reports based on the actual payment date
- Date filters, transaction history, charts, print/PDF, and CSV export

## Run locally

```bash
pnpm install
pnpm dev
```

Useful checks:

```bash
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build
```

For Cloudflare Workers, the build-time variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` must be configured in the Cloudflare build settings. Do not commit credentials or secret keys to the repository.

## Project status

The app is connected to Supabase and configured for deployment to Cloudflare Workers. The active production deployment should be verified in the Cloudflare dashboard after each release.
