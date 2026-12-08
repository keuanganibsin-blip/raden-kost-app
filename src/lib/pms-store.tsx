// In-browser store for the RADEN KOST product surface.
//
// All data comes from `src/data/fixtures.ts` and lives in memory, so it resets
// on reload. Every mutation goes through the action functions below, which
// already enforce the business rules (double-booking prevention, status
// transitions, payment limits). A later milestone moves these same actions to
// server routes backed by the database — the components only talk to this
// context, so they won't need to change.
import * as React from 'react'

import { buildFixtures } from '@/data/fixtures'
import { formatIDR, formatTime } from './format'
import {
  computeCheckOut,
  computeTotal,
  findConflict,
  paidFor,
  RENTAL_UNITS,
} from './pricing'
import type {
  ActionResult,
  Booking,
  CheckoutAlert,
  Payment,
  PaymentMethod,
  RentalType,
  Room,
  RoomRates,
  RoomStatus,
} from './types'

const MIN = 60 * 1000
const ALERT_LEAD_MS = 5 * MIN
const DAY = 24 * 60 * MIN

export interface NewBookingInput {
  roomId: string
  guestName: string
  phone: string
  idNumber?: string
  checkIn: string
  rentalType: RentalType
  duration: number
  discount: number
  deposit: number
  method: PaymentMethod
  notes?: string
  checkInNow: boolean
}

export interface PaymentInput {
  bookingId: string
  amount: number
  method: PaymentMethod
  notes?: string
}

interface PmsState {
  rooms: Room[]
  bookings: Booking[]
  payments: Payment[]
  alerts: CheckoutAlert[]
}

interface PmsContextValue extends PmsState {
  ready: boolean
  now: number
  // lookups
  roomById: (id: string) => Room | undefined
  activeBookingForRoom: (roomId: string) => Booking | undefined
  upcomingForRoom: (roomId: string) => Booking[]
  paidAmount: (bookingId: string) => number
  // global UI
  selectedRoomId: string | null
  openRoom: (roomId: string | null) => void
  bookingRoomId: string | null | undefined
  openBooking: (roomId?: string | null) => void
  closeBooking: () => void
  activeAlert: CheckoutAlert | null
  dismissAlert: (id: string) => void
  // actions
  createBooking: (input: NewBookingInput) => ActionResult
  checkIn: (bookingId: string) => ActionResult
  checkOut: (bookingId: string) => ActionResult
  extendStay: (bookingId: string, extraUnits: number) => ActionResult
  cancelBooking: (bookingId: string) => ActionResult
  changeRoom: (bookingId: string, newRoomId: string) => ActionResult
  recordPayment: (input: PaymentInput) => ActionResult
  setRoomStatus: (roomId: string, status: RoomStatus) => ActionResult
  updateRoomRates: (roomId: string, rates: RoomRates) => ActionResult
}

const PmsContext = React.createContext<PmsContextValue | null>(null)

export function usePms() {
  const ctx = React.useContext(PmsContext)
  if (!ctx) throw new Error('usePms must be used inside <PmsProvider>')
  return ctx
}

const fail = (error: string): ActionResult => ({ ok: false, error })

let idCounter = 0
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${(idCounter++).toString(36)}`

export function buildAlertMessage(roomNumber: string, guest: string, checkOutIso: string) {
  return `RADEN KOST CHECK-OUT REMINDER\n\nKamar ${roomNumber}\nTamu: ${guest}\nJadwal check-out: ${formatTime(checkOutIso)} WIB\nTinggal 5 menit lagi.`
}

// ── Alarm sound (Web Audio) ──────────────────────────────────────────────────
let audioCtx: AudioContext | null = null
function unlockAudio() {
  if (typeof window === 'undefined' || audioCtx) return
  try {
    audioCtx = new AudioContext()
  } catch {
    audioCtx = null
  }
}
function playAlarm() {
  if (!audioCtx) return
  if (audioCtx.state === 'suspended') void audioCtx.resume()
  const start = audioCtx.currentTime
  for (let i = 0; i < 6; i++) {
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = 'square'
    osc.frequency.value = i % 2 === 0 ? 880 : 660
    gain.gain.setValueAtTime(0.0001, start + i * 0.3)
    gain.gain.exponentialRampToValueAtTime(0.18, start + i * 0.3 + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.3 + 0.25)
    osc.connect(gain).connect(audioCtx.destination)
    osc.start(start + i * 0.3)
    osc.stop(start + i * 0.3 + 0.27)
  }
}

export function PmsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<PmsState>({
    rooms: [],
    bookings: [],
    payments: [],
    alerts: [],
  })
  const [ready, setReady] = React.useState(false)
  const [now, setNow] = React.useState(0)
  const [selectedRoomId, setSelectedRoomId] = React.useState<string | null>(null)
  // undefined = dialog closed, null = open without a preselected room
  const [bookingRoomId, setBookingRoomId] = React.useState<string | null | undefined>(undefined)
  const [alertQueue, setAlertQueue] = React.useState<string[]>([])

  // Latest state for validation inside actions (updated by every commit).
  const stateRef = React.useRef(state)

  // Load fixtures on the client only (times are relative to the current moment).
  React.useEffect(() => {
    const t = Date.now()
    const initial: PmsState = { ...buildFixtures(t), alerts: [] }
    stateRef.current = initial
    setState(initial)
    setNow(t)
    setReady(true)
    const tick = window.setInterval(() => setNow(Date.now()), 10_000)
    window.addEventListener('pointerdown', unlockAudio, { once: true })
    window.addEventListener('keydown', unlockAudio, { once: true })
    return () => window.clearInterval(tick)
  }, [])

  const commit = React.useCallback((next: PmsState) => {
    stateRef.current = next
    setState(next)
  }, [])

  // ── Five-minute check-out monitor ──────────────────────────────────────────
  // In-app layer of the alert system. The server-side scheduler + Web Push
  // arrive in a later milestone; this keeps staff covered while the app is open.
  React.useEffect(() => {
    if (!ready) return
    const s = stateRef.current
    const fired = new Set(s.alerts.map((a) => `${a.bookingId}|${a.scheduledCheckOut}`))
    const due = s.bookings.filter((b) => {
      if (b.status !== 'checked_in') return false
      const left = new Date(b.checkOut).getTime() - now
      return left <= ALERT_LEAD_MS && left > -60 * MIN && !fired.has(`${b.id}|${b.checkOut}`)
    })
    if (due.length === 0) return
    const created: CheckoutAlert[] = due.map((b) => ({
      id: newId('alert'),
      bookingId: b.id,
      roomId: b.roomId,
      scheduledCheckOut: b.checkOut,
      firedAt: new Date(now).toISOString(),
      acknowledged: false,
    }))
    commit({ ...s, alerts: [...created, ...s.alerts] })
    setAlertQueue((q) => [...q, ...created.map((a) => a.id)])
    playAlarm()
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      for (const b of due) {
        const room = s.rooms.find((r) => r.id === b.roomId)
        try {
          new Notification('RADEN KOST CHECK-OUT REMINDER', {
            body: buildAlertMessage(room?.number ?? '-', b.guestName, b.checkOut)
              .split('\n')
              .slice(2)
              .join('\n'),
            tag: `checkout-${b.id}-${b.checkOut}`,
          })
        } catch {
          // Some mobile browsers only allow notifications from a service worker.
        }
      }
    }
  }, [now, ready, commit])

  const dismissAlert = React.useCallback(
    (id: string) => {
      const s = stateRef.current
      commit({
        ...s,
        alerts: s.alerts.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)),
      })
      setAlertQueue((q) => q.filter((x) => x !== id))
    },
    [commit],
  )

  const clearAlertsFor = (alerts: CheckoutAlert[], bookingId: string) => {
    setAlertQueue((q) => q.filter((id) => !alerts.some((a) => a.id === id && a.bookingId === bookingId)))
    return alerts.map((a) => (a.bookingId === bookingId ? { ...a, acknowledged: true } : a))
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  const setRoom = (rooms: Room[], roomId: string, status: RoomStatus) =>
    rooms.map((r) => (r.id === roomId ? { ...r, status } : r))

  const hasSoonReservation = (bookings: Booking[], roomId: string, at: number) =>
    bookings.some(
      (b) =>
        b.roomId === roomId &&
        b.status === 'reserved' &&
        new Date(b.checkIn).getTime() - at < DAY,
    )

  // ── Actions ───────────────────────────────────────────────────────────────
  const createBooking = React.useCallback(
    (input: NewBookingInput): ActionResult => {
      const s = stateRef.current
      const t = Date.now()
      const room = s.rooms.find((r) => r.id === input.roomId)
      if (!room) return fail('Pilih kamar terlebih dahulu.')
      const name = input.guestName.trim()
      if (name.length < 2) return fail('Nama tamu wajib diisi.')
      const phone = input.phone.replace(/[\s-]/g, '')
      if (!/^(\+62|62|0)8\d{7,12}$/.test(phone))
        return fail('Nomor HP tidak valid. Contoh: 081234567890.')
      if (!Number.isInteger(input.duration) || input.duration < 1)
        return fail('Durasi sewa minimal 1.')
      if (room.status === 'maintenance') return fail(`Kamar ${room.number} sedang dalam perbaikan.`)
      const checkIn = input.checkInNow ? new Date(t).toISOString() : input.checkIn
      if (!input.checkInNow && new Date(checkIn).getTime() < t - 15 * MIN)
        return fail('Waktu check-in tidak boleh di masa lalu.')
      if (input.checkInNow && room.status !== 'available')
        return fail(`Kamar ${room.number} belum siap untuk check-in (${room.status === 'occupied' ? 'masih terisi' : 'belum bersih'}).`)
      const rate = room.rates[input.rentalType]
      const subtotal = rate * input.duration
      if (input.discount < 0 || input.discount > subtotal) return fail('Diskon tidak boleh melebihi harga sewa.')
      const total = computeTotal(rate, input.duration, input.discount)
      if (input.deposit < 0 || input.deposit > total) return fail('Deposit tidak boleh melebihi total tagihan.')
      const checkOut = computeCheckOut(checkIn, input.rentalType, input.duration)
      const conflict = findConflict(s.bookings, room.id, checkIn, checkOut)
      if (conflict)
        return fail(
          `Kamar ${room.number} sudah dipakai ${conflict.guestName} pada periode tersebut. Pilih waktu atau kamar lain.`,
        )

      const id = newId('bk')
      const booking: Booking = {
        id,
        code: `RK-${String(1000 + s.bookings.length + 1)}`,
        roomId: room.id,
        guestName: name,
        phone,
        idNumber: input.idNumber?.trim() || undefined,
        checkIn,
        checkOut,
        rentalType: input.rentalType,
        duration: input.duration,
        rate,
        discount: input.discount,
        total,
        status: input.checkInNow ? 'checked_in' : 'reserved',
        notes: input.notes?.trim() || undefined,
        createdAt: new Date(t).toISOString(),
      }
      const payments = [...s.payments]
      if (input.deposit > 0) {
        payments.push({
          id: newId('pay'),
          code: `TRX-${String(5000 + payments.length + 1)}`,
          bookingId: id,
          paidAt: new Date(t).toISOString(),
          amount: input.deposit,
          method: input.method,
          kind: input.deposit >= total ? 'settlement' : 'deposit',
        })
      }
      let rooms = s.rooms
      if (input.checkInNow) rooms = setRoom(rooms, room.id, 'occupied')
      else if (room.status === 'available' && new Date(checkIn).getTime() - t < DAY)
        rooms = setRoom(rooms, room.id, 'reserved')
      commit({ ...s, rooms, bookings: [...s.bookings, booking], payments })
      return { ok: true, id }
    },
    [commit],
  )

  const checkIn = React.useCallback(
    (bookingId: string): ActionResult => {
      const s = stateRef.current
      const b = s.bookings.find((x) => x.id === bookingId)
      if (!b || b.status !== 'reserved') return fail('Reservasi tidak ditemukan atau sudah diproses.')
      const room = s.rooms.find((r) => r.id === b.roomId)!
      if (room.status !== 'available' && room.status !== 'reserved')
        return fail(`Kamar ${room.number} belum siap (status: ${room.status === 'occupied' ? 'terisi' : room.status === 'maintenance' ? 'perbaikan' : 'belum bersih'}).`)
      const t = new Date().toISOString()
      // Hourly stays start counting from the actual arrival.
      const checkOut = b.rentalType === 'hourly' ? computeCheckOut(t, 'hourly', b.duration) : b.checkOut
      const conflict = findConflict(s.bookings, b.roomId, t, checkOut, b.id)
      if (conflict) return fail(`Bentrok dengan reservasi ${conflict.guestName}.`)
      commit({
        ...s,
        rooms: setRoom(s.rooms, b.roomId, 'occupied'),
        bookings: s.bookings.map((x) =>
          x.id === bookingId ? { ...x, status: 'checked_in' as const, checkIn: t, checkOut } : x,
        ),
      })
      return { ok: true }
    },
    [commit],
  )

  const checkOut = React.useCallback(
    (bookingId: string): ActionResult => {
      const s = stateRef.current
      const b = s.bookings.find((x) => x.id === bookingId)
      if (!b || b.status !== 'checked_in') return fail('Tamu ini tidak sedang menginap.')
      const remaining = b.total - paidFor(s.payments, b.id)
      if (remaining > 0)
        return fail(`Masih ada sisa tagihan ${formatIDR(remaining)}. Catat pelunasan sebelum check-out.`)
      commit({
        ...s,
        rooms: setRoom(s.rooms, b.roomId, 'dirty'),
        bookings: s.bookings.map((x) => (x.id === bookingId ? { ...x, status: 'checked_out' as const } : x)),
        alerts: clearAlertsFor(s.alerts, bookingId),
      })
      return { ok: true }
    },
    [commit],
  )

  const extendStay = React.useCallback(
    (bookingId: string, extraUnits: number): ActionResult => {
      const s = stateRef.current
      const b = s.bookings.find((x) => x.id === bookingId)
      if (!b || (b.status !== 'checked_in' && b.status !== 'reserved'))
        return fail('Booking tidak dapat diperpanjang.')
      if (!Number.isInteger(extraUnits) || extraUnits < 1) return fail('Tambahan durasi minimal 1.')
      const duration = b.duration + extraUnits
      const newOut = computeCheckOut(b.checkIn, b.rentalType, duration)
      const conflict = findConflict(s.bookings, b.roomId, b.checkIn, newOut, b.id)
      if (conflict)
        return fail(`Tidak bisa diperpanjang: kamar sudah dipesan ${conflict.guestName} mulai ${formatTime(conflict.checkIn)} WIB.`)
      commit({
        ...s,
        bookings: s.bookings.map((x) =>
          x.id === bookingId
            ? { ...x, duration, checkOut: newOut, total: computeTotal(x.rate, duration, x.discount) }
            : x,
        ),
        // Old reminder is closed; the monitor schedules a new one for the new time.
        alerts: clearAlertsFor(s.alerts, bookingId),
      })
      return { ok: true }
    },
    [commit],
  )

  const cancelBooking = React.useCallback(
    (bookingId: string): ActionResult => {
      const s = stateRef.current
      const b = s.bookings.find((x) => x.id === bookingId)
      if (!b || b.status !== 'reserved') return fail('Hanya reservasi yang belum check-in yang dapat dibatalkan.')
      const bookings = s.bookings.map((x) => (x.id === bookingId ? { ...x, status: 'cancelled' as const } : x))
      const room = s.rooms.find((r) => r.id === b.roomId)!
      const rooms =
        room.status === 'reserved' && !hasSoonReservation(bookings, room.id, Date.now())
          ? setRoom(s.rooms, room.id, 'available')
          : s.rooms
      commit({ ...s, rooms, bookings })
      return { ok: true }
    },
    [commit],
  )

  const changeRoom = React.useCallback(
    (bookingId: string, newRoomId: string): ActionResult => {
      const s = stateRef.current
      const b = s.bookings.find((x) => x.id === bookingId)
      if (!b || (b.status !== 'checked_in' && b.status !== 'reserved'))
        return fail('Booking tidak dapat dipindahkan.')
      if (newRoomId === b.roomId) return fail('Pilih kamar yang berbeda.')
      const target = s.rooms.find((r) => r.id === newRoomId)
      if (!target) return fail('Kamar tujuan tidak ditemukan.')
      if (b.status === 'checked_in' && target.status !== 'available')
        return fail(`Kamar ${target.number} tidak tersedia untuk pindah sekarang.`)
      if (target.status === 'maintenance') return fail(`Kamar ${target.number} sedang perbaikan.`)
      const conflict = findConflict(s.bookings, newRoomId, b.checkIn, b.checkOut, b.id)
      if (conflict) return fail(`Kamar ${target.number} bentrok dengan booking ${conflict.guestName}.`)
      const rate = target.rates[b.rentalType]
      const bookings = s.bookings.map((x) =>
        x.id === bookingId
          ? { ...x, roomId: newRoomId, rate, total: computeTotal(rate, x.duration, x.discount) }
          : x,
      )
      let rooms = s.rooms
      if (b.status === 'checked_in') {
        rooms = setRoom(rooms, b.roomId, 'dirty')
        rooms = setRoom(rooms, newRoomId, 'occupied')
      } else {
        const old = s.rooms.find((r) => r.id === b.roomId)!
        if (old.status === 'reserved' && !hasSoonReservation(bookings, old.id, Date.now()))
          rooms = setRoom(rooms, old.id, 'available')
        if (target.status === 'available' && new Date(b.checkIn).getTime() - Date.now() < DAY)
          rooms = setRoom(rooms, newRoomId, 'reserved')
      }
      commit({
        ...s,
        rooms,
        bookings,
        alerts: s.alerts.map((a) => (a.bookingId === bookingId ? { ...a, roomId: newRoomId } : a)),
      })
      return { ok: true }
    },
    [commit],
  )

  const recordPayment = React.useCallback(
    (input: PaymentInput): ActionResult => {
      const s = stateRef.current
      const b = s.bookings.find((x) => x.id === input.bookingId)
      if (!b || b.status === 'cancelled') return fail('Booking tidak ditemukan.')
      const remaining = b.total - paidFor(s.payments, b.id)
      if (!Number.isFinite(input.amount) || input.amount <= 0) return fail('Jumlah pembayaran harus lebih dari 0.')
      if (input.amount > remaining) return fail(`Jumlah melebihi sisa tagihan (${formatIDR(remaining)}).`)
      const id = newId('pay')
      commit({
        ...s,
        payments: [
          ...s.payments,
          {
            id,
            code: `TRX-${String(5000 + s.payments.length + 1)}`,
            bookingId: b.id,
            paidAt: new Date().toISOString(),
            amount: input.amount,
            method: input.method,
            kind: input.amount === remaining ? 'settlement' : 'partial',
            notes: input.notes?.trim() || undefined,
          },
        ],
      })
      return { ok: true, id }
    },
    [commit],
  )

  const setRoomStatus = React.useCallback(
    (roomId: string, status: RoomStatus): ActionResult => {
      const s = stateRef.current
      const room = s.rooms.find((r) => r.id === roomId)
      if (!room) return fail('Kamar tidak ditemukan.')
      if (status === 'occupied' || status === 'reserved')
        return fail('Status terisi/dipesan diatur otomatis lewat check-in dan reservasi.')
      if (room.status === 'occupied')
        return fail(`Kamar ${room.number} masih ditempati tamu. Lakukan check-out terlebih dahulu.`)
      let next: RoomStatus = status
      // A ready room with a reservation in the next 24 hours shows as reserved.
      if (status === 'available' && hasSoonReservation(s.bookings, roomId, Date.now())) next = 'reserved'
      commit({ ...s, rooms: setRoom(s.rooms, roomId, next) })
      return { ok: true }
    },
    [commit],
  )

  const updateRoomRates = React.useCallback(
    (roomId: string, rates: RoomRates): ActionResult => {
      const s = stateRef.current
      const values = Object.values(rates)
      if (values.some((v) => !Number.isFinite(v) || v <= 0)) return fail('Semua tarif harus diisi dan lebih dari 0.')
      if (!(rates.hourly < rates.daily && rates.daily < rates.weekly && rates.weekly < rates.monthly))
        return fail('Tarif harus berurutan: per jam < harian < mingguan < bulanan.')
      commit({ ...s, rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, rates: { ...rates } } : r)) })
      return { ok: true }
    },
    [commit],
  )

  const activeAlert = React.useMemo(() => {
    const id = alertQueue[0]
    return state.alerts.find((a) => a.id === id && !a.acknowledged) ?? null
  }, [alertQueue, state.alerts])

  const value: PmsContextValue = {
    ...state,
    ready,
    now,
    roomById: (id) => state.rooms.find((r) => r.id === id),
    activeBookingForRoom: (roomId) =>
      state.bookings.find((b) => b.roomId === roomId && b.status === 'checked_in'),
    upcomingForRoom: (roomId) =>
      state.bookings
        .filter((b) => b.roomId === roomId && b.status === 'reserved')
        .sort((a, b) => a.checkIn.localeCompare(b.checkIn)),
    paidAmount: (bookingId) => paidFor(state.payments, bookingId),
    selectedRoomId,
    openRoom: setSelectedRoomId,
    bookingRoomId,
    openBooking: (roomId) => setBookingRoomId(roomId ?? null),
    closeBooking: () => setBookingRoomId(undefined),
    activeAlert,
    dismissAlert,
    createBooking,
    checkIn,
    checkOut,
    extendStay,
    cancelBooking,
    changeRoom,
    recordPayment,
    setRoomStatus,
    updateRoomRates,
  }

  return <PmsContext.Provider value={value}>{children}</PmsContext.Provider>
}

export function unitLabel(type: RentalType, n: number) {
  return `${n} ${RENTAL_UNITS[type]}`
}
