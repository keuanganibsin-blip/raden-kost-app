// Pure pricing and scheduling logic. Kept free of React so the same rules can
// run on the server when bookings move to the database.
import type { Booking, Payment, PaymentStatus, RentalType, RoomRates } from './types'

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000

export const RENTAL_LABELS: Record<RentalType, string> = {
  hourly: 'Per Jam',
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
}

export const RENTAL_UNITS: Record<RentalType, string> = {
  hourly: 'jam',
  daily: 'hari',
  weekly: 'minggu',
  monthly: 'bulan',
}

export function rateFor(rates: RoomRates, type: RentalType) {
  return rates[type]
}

/** Adds the rental duration to a check-in instant (months follow the Jakarta calendar). */
export function computeCheckOut(checkInIso: string, type: RentalType, duration: number) {
  const start = new Date(checkInIso).getTime()
  switch (type) {
    case 'hourly':
      return new Date(start + duration * HOUR).toISOString()
    case 'daily':
      return new Date(start + duration * 24 * HOUR).toISOString()
    case 'weekly':
      return new Date(start + duration * 7 * 24 * HOUR).toISOString()
    case 'monthly': {
      const wall = new Date(start + WIB_OFFSET_MS)
      wall.setUTCMonth(wall.getUTCMonth() + duration)
      return new Date(wall.getTime() - WIB_OFFSET_MS).toISOString()
    }
  }
}

export function computeTotal(rate: number, duration: number, discount: number) {
  return Math.max(rate * duration - discount, 0)
}

export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd)
}

/** Returns the first active booking in the room that clashes with the period. */
export function findConflict(
  bookings: Booking[],
  roomId: string,
  checkIn: string,
  checkOut: string,
  ignoreBookingId?: string,
) {
  return bookings.find(
    (b) =>
      b.roomId === roomId &&
      b.id !== ignoreBookingId &&
      (b.status === 'reserved' || b.status === 'checked_in') &&
      overlaps(checkIn, checkOut, b.checkIn, b.checkOut),
  )
}

export function paidFor(payments: Payment[], bookingId: string) {
  return payments.filter((p) => p.bookingId === bookingId).reduce((s, p) => s + p.amount, 0)
}

export function paymentStatus(total: number, paid: number): PaymentStatus {
  if (paid <= 0) return total <= 0 ? 'paid' : 'unpaid'
  return paid >= total ? 'paid' : 'partial'
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  paid: 'Lunas',
  partial: 'Sebagian',
  unpaid: 'Belum Bayar',
}
