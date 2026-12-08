// ─────────────────────────────────────────────────────────────────────────────
// STUB DATA — the single source of demo data for the product surface.
// A later milestone replaces `buildFixtures()` with database queries
// (see PLAN.md). Times are generated relative to "now" so the front desk
// always looks like a live day, and one guest is due to check out a few
// minutes after the app opens to demonstrate the 5-minute alert.
// ─────────────────────────────────────────────────────────────────────────────
import { computeCheckOut, computeTotal } from '@/lib/pricing'
import type {
  Booking,
  Payment,
  PaymentKind,
  PaymentMethod,
  RentalType,
  Room,
  RoomRates,
  RoomStatus,
  RoomType,
} from '@/lib/types'

const MIN = 60 * 1000
const HOUR = 60 * MIN
const WIB = 7 * HOUR

const BASE_RATES: Record<RoomType, RoomRates> = {
  Standar: { hourly: 35_000, daily: 150_000, weekly: 850_000, monthly: 2_500_000 },
  Superior: { hourly: 45_000, daily: 200_000, weekly: 1_100_000, monthly: 3_200_000 },
  Deluxe: { hourly: 60_000, daily: 275_000, weekly: 1_500_000, monthly: 4_200_000 },
  VIP: { hourly: 85_000, daily: 400_000, weekly: 2_200_000, monthly: 6_000_000 },
}

const FACILITIES: Record<RoomType, string[]> = {
  Standar: ['Kipas angin', 'Kasur single', 'Wi-Fi'],
  Superior: ['AC', 'Kasur queen', 'Wi-Fi', 'Kamar mandi dalam'],
  Deluxe: ['AC', 'Kasur queen', 'Smart TV', 'Wi-Fi', 'Air panas'],
  VIP: ['AC', 'Kasur king', 'Smart TV', 'Wi-Fi', 'Air panas', 'Kulkas mini', 'Balkon'],
}

const ROOM_PLAN: { number: string; floor: number; type: RoomType; status: RoomStatus; note?: string }[] = [
  { number: '01', floor: 1, type: 'Standar', status: 'available' },
  { number: '02', floor: 1, type: 'Standar', status: 'occupied' },
  { number: '03', floor: 1, type: 'Standar', status: 'available' },
  { number: '04', floor: 1, type: 'Superior', status: 'reserved' },
  { number: '05', floor: 1, type: 'Superior', status: 'occupied' },
  { number: '06', floor: 1, type: 'Superior', status: 'dirty' },
  { number: '07', floor: 2, type: 'Standar', status: 'occupied' },
  { number: '08', floor: 2, type: 'Standar', status: 'available' },
  { number: '09', floor: 2, type: 'Superior', status: 'maintenance', note: 'AC bocor, menunggu teknisi' },
  { number: '10', floor: 2, type: 'Deluxe', status: 'occupied' },
  { number: '11', floor: 2, type: 'Deluxe', status: 'reserved' },
  { number: '12', floor: 2, type: 'Deluxe', status: 'cleaning' },
  { number: '13', floor: 3, type: 'Superior', status: 'occupied' },
  { number: '14', floor: 3, type: 'Deluxe', status: 'dirty' },
  { number: '15', floor: 3, type: 'Deluxe', status: 'available' },
  { number: '16', floor: 3, type: 'VIP', status: 'occupied' },
  { number: '17', floor: 3, type: 'VIP', status: 'available' },
  { number: '18', floor: 3, type: 'VIP', status: 'available' },
]

/** Instant for a Jakarta wall-clock time `dayOffset` days from today. */
function atJakarta(now: number, dayOffset: number, hh: number, mm = 0) {
  const wall = new Date(now + WIB)
  wall.setUTCDate(wall.getUTCDate() + dayOffset)
  wall.setUTCHours(hh, mm, 0, 0)
  return new Date(wall.getTime() - WIB).toISOString()
}

/** Rounds to the start of the current minute so alerts line up with the clock. */
function minuteFloor(t: number) {
  return Math.floor(t / MIN) * MIN
}

export interface Fixtures {
  rooms: Room[]
  bookings: Booking[]
  payments: Payment[]
}

export function buildFixtures(nowMs: number = Date.now()): Fixtures {
  const now = minuteFloor(nowMs)
  const rooms: Room[] = ROOM_PLAN.map((r) => ({
    id: `room-${r.number}`,
    number: r.number,
    type: r.type,
    floor: r.floor,
    status: r.status,
    rates: { ...BASE_RATES[r.type] },
    facilities: FACILITIES[r.type],
    note: r.note,
  }))
  const rateOf = (roomNo: string, t: RentalType) =>
    rooms.find((r) => r.number === roomNo)!.rates[t]

  const bookings: Booking[] = []
  const payments: Payment[] = []
  let seq = 1
  let paySeq = 1

  const addBooking = (b: {
    room: string
    guest: string
    phone: string
    idNumber?: string
    checkIn: string
    type: RentalType
    duration: number
    discount?: number
    status: Booking['status']
    checkOut?: string
    notes?: string
    pays?: { amount: number | 'full'; method: PaymentMethod; kind: PaymentKind; at: string; notes?: string }[]
  }) => {
    const rate = rateOf(b.room, b.type)
    const discount = b.discount ?? 0
    const total = computeTotal(rate, b.duration, discount)
    const id = `bk-${String(seq).padStart(4, '0')}`
    bookings.push({
      id,
      code: `RK-${String(1000 + seq)}`,
      roomId: `room-${b.room}`,
      guestName: b.guest,
      phone: b.phone,
      idNumber: b.idNumber,
      checkIn: b.checkIn,
      checkOut: b.checkOut ?? computeCheckOut(b.checkIn, b.type, b.duration),
      rentalType: b.type,
      duration: b.duration,
      rate,
      discount,
      total,
      status: b.status,
      notes: b.notes,
      createdAt: b.checkIn,
    })
    seq++
    for (const p of b.pays ?? []) {
      payments.push({
        id: `pay-${String(paySeq).padStart(4, '0')}`,
        code: `TRX-${String(5000 + paySeq)}`,
        bookingId: id,
        paidAt: p.at,
        amount: p.amount === 'full' ? total : p.amount,
        method: p.method,
        kind: p.kind,
        notes: p.notes,
      })
      paySeq++
    }
  }

  const iso = (t: number) => new Date(t).toISOString()

  // ── Completed stays this month (history for revenue) ──────────────────────
  const history: [string, string, RentalType, number, PaymentMethod][] = [
    ['03', 'Fajar Nugroho', 'daily', 2, 'cash'],
    ['08', 'Lina Marlina', 'hourly', 4, 'qris'],
    ['15', 'Bambang Susilo', 'daily', 1, 'transfer'],
    ['17', 'Ratna Sari', 'daily', 3, 'transfer'],
    ['01', 'Yusuf Maulana', 'hourly', 3, 'cash'],
    ['06', 'Putri Ayu', 'daily', 1, 'qris'],
    ['18', 'Teguh Prasetyo', 'weekly', 1, 'transfer'],
    ['14', 'Indah Permata', 'daily', 2, 'qris'],
    ['12', 'Wahyu Saputra', 'hourly', 5, 'cash'],
    ['03', 'Nur Aini', 'daily', 1, 'cash'],
    ['08', 'Galih Ramadhan', 'hourly', 2, 'qris'],
    ['15', 'Sri Wahyuni', 'daily', 2, 'transfer'],
    ['01', 'Eko Purnomo', 'daily', 1, 'cash'],
    ['06', 'Rina Anggraini', 'hourly', 3, 'qris'],
  ]
  history.forEach(([room, guest, type, duration, method], i) => {
    const daysAgo = 13 - i
    const startDay = -daysAgo - (type === 'weekly' ? 7 : type === 'daily' ? duration - 1 : 0)
    const checkIn = atJakarta(now, startDay, type === 'hourly' ? 10 + (i % 6) : 13, 0)
    addBooking({
      room,
      guest,
      phone: `08${String(1234567890 + i * 7919).slice(0, 10)}`,
      checkIn,
      type,
      duration,
      status: 'checked_out',
      pays: [{ amount: 'full', method, kind: 'settlement', at: checkIn }],
    })
  })

  // ── Current guests ────────────────────────────────────────────────────────
  // Room 05: due out in ~6 minutes → triggers the 5-minute alert shortly after load.
  const room05Out = now + 6 * MIN
  addBooking({
    room: '05',
    guest: 'Budi Santoso',
    phone: '081234567801',
    idNumber: '3273012304880002',
    checkIn: iso(room05Out - 3 * HOUR),
    checkOut: iso(room05Out),
    type: 'hourly',
    duration: 3,
    status: 'checked_in',
    notes: 'Tamu transit, minta handuk tambahan.',
    pays: [{ amount: 'full', method: 'cash', kind: 'settlement', at: iso(room05Out - 3 * HOUR) }],
  })
  // Room 13: hourly, out in ~45 minutes
  const room13Out = now + 45 * MIN
  addBooking({
    room: '13',
    guest: 'Rizky Hidayat',
    phone: '081398765432',
    checkIn: iso(room13Out - 2 * HOUR),
    checkOut: iso(room13Out),
    type: 'hourly',
    duration: 2,
    status: 'checked_in',
    pays: [{ amount: 45_000, method: 'qris', kind: 'deposit', at: iso(room13Out - 2 * HOUR) }],
  })
  // Room 07: daily, checked in yesterday 14:00, out in ~3 hours
  const room07Out = now + 3 * HOUR + 20 * MIN
  addBooking({
    room: '07',
    guest: 'Andi Pratama',
    phone: '085712345678',
    checkIn: iso(room07Out - 24 * HOUR),
    checkOut: iso(room07Out),
    type: 'daily',
    duration: 1,
    status: 'checked_in',
    pays: [{ amount: 'full', method: 'transfer', kind: 'settlement', at: iso(room07Out - 24 * HOUR) }],
  })
  // Room 16: VIP daily, 2 nights, out tomorrow 12:00
  addBooking({
    room: '16',
    guest: 'Agus Wijaya',
    phone: '082112223334',
    idNumber: '3174050101850007',
    checkIn: atJakarta(now, -1, 12),
    type: 'daily',
    duration: 2,
    discount: 50_000,
    status: 'checked_in',
    notes: 'Tamu langganan — diskon Rp50.000.',
    pays: [{ amount: 400_000, method: 'qris', kind: 'deposit', at: atJakarta(now, -1, 12, 10) }],
  })
  // Room 10: weekly, checked in 3 days ago
  addBooking({
    room: '10',
    guest: 'Dewi Lestari',
    phone: '087855512345',
    checkIn: atJakarta(now, -3, 15),
    type: 'weekly',
    duration: 1,
    status: 'checked_in',
    pays: [
      { amount: 750_000, method: 'transfer', kind: 'deposit', at: atJakarta(now, -3, 15, 5) },
      { amount: 500_000, method: 'transfer', kind: 'partial', at: iso(now - 2 * HOUR) },
    ],
  })
  // Room 02: monthly tenant
  addBooking({
    room: '02',
    guest: 'Siti Rahmawati',
    phone: '081311122233',
    idNumber: '3201024508950003',
    checkIn: atJakarta(now, -12, 10),
    type: 'monthly',
    duration: 1,
    status: 'checked_in',
    notes: 'Penyewa bulanan, mahasiswi.',
    pays: [{ amount: 'full', method: 'transfer', kind: 'settlement', at: atJakarta(now, -12, 10, 15) }],
  })

  // ── Upcoming reservations ─────────────────────────────────────────────────
  const room04In = now + 2 * HOUR
  addBooking({
    room: '04',
    guest: 'Maya Putri',
    phone: '089612345670',
    checkIn: iso(room04In),
    type: 'daily',
    duration: 1,
    status: 'reserved',
    pays: [{ amount: 100_000, method: 'qris', kind: 'deposit', at: iso(now - 40 * MIN) }],
  })
  addBooking({
    room: '11',
    guest: 'Hendra Kusuma',
    phone: '081277788899',
    checkIn: atJakarta(now, 1, 14),
    type: 'weekly',
    duration: 1,
    status: 'reserved',
    notes: 'Dinas kantor, minta faktur.',
  })

  // A few walk-in cash/QRIS payments today from stays that already ended.
  addBooking({
    room: '01',
    guest: 'Doni Saputra',
    phone: '081355566677',
    checkIn: iso(now - 5 * HOUR),
    type: 'hourly',
    duration: 2,
    status: 'checked_out',
    pays: [{ amount: 'full', method: 'cash', kind: 'settlement', at: iso(now - 5 * HOUR) }],
  })
  addBooking({
    room: '17',
    guest: 'Kartika Dewi',
    phone: '085244433322',
    checkIn: atJakarta(now, -1, 13),
    type: 'daily',
    duration: 1,
    status: 'checked_out',
    pays: [{ amount: 'full', method: 'qris', kind: 'settlement', at: iso(now - 90 * MIN) }],
  })

  return { rooms, bookings, payments }
}

export const STAFF_ON_DUTY = { name: 'Rina Kartika', role: 'Resepsionis' }
