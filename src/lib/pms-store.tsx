// RADEN KOST operational state loaded from Supabase. UI components consume this context.
import * as React from 'react'

import { toast } from 'sonner'
import { getSupabaseBrowserClient } from '@/lib/supabase'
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


interface DbRoom {
  id: string; room_number: string; room_type: Room['type']; floor: number; status: RoomStatus
  rate_hourly: number; rate_daily: number; rate_weekly: number; rate_monthly: number
  facilities: string[] | null; note: string | null
}
interface DbBooking {
  id: string; booking_code: string; room_id: string; guest_name: string; phone: string
  id_number: string | null; check_in: string; check_out: string; rental_type: RentalType
  duration: number; rate: number; discount: number; total: number; status: Booking['status']
  notes: string | null; created_at: string
}
interface DbPayment {
  id: string; payment_code: string; booking_id: string; paid_at: string; amount: number
  method: PaymentMethod; kind: Payment['kind']; notes: string | null
}
function mapRoom(r: DbRoom): Room {
  return { id:r.id, number:r.room_number, type:r.room_type, floor:r.floor, status:r.status,
    rates:{hourly:Number(r.rate_hourly),daily:Number(r.rate_daily),weekly:Number(r.rate_weekly),monthly:Number(r.rate_monthly)},
    facilities:r.facilities ?? [], note:r.note ?? undefined }
}
function mapBooking(b: DbBooking): Booking {
  return { id:b.id, code:b.booking_code, roomId:b.room_id, guestName:b.guest_name, phone:b.phone,
    idNumber:b.id_number ?? undefined, checkIn:b.check_in, checkOut:b.check_out, rentalType:b.rental_type,
    duration:b.duration, rate:Number(b.rate), discount:Number(b.discount), total:Number(b.total),
    status:b.status, notes:b.notes ?? undefined, createdAt:b.created_at }
}
function mapPayment(p: DbPayment): Payment {
  return { id:p.id, code:p.payment_code, bookingId:p.booking_id, paidAt:p.paid_at,
    amount:Number(p.amount), method:p.method, kind:p.kind, notes:p.notes ?? undefined }
}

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
  refresh: () => Promise<void>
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
  createBooking: (input: NewBookingInput) => Promise<ActionResult>
  checkIn: (bookingId: string) => Promise<ActionResult>
  checkOut: (bookingId: string) => Promise<ActionResult>
  extendStay: (bookingId: string, extraUnits: number) => Promise<ActionResult>
  cancelBooking: (bookingId: string) => Promise<ActionResult>
  changeRoom: (bookingId: string, newRoomId: string) => Promise<ActionResult>
  recordPayment: (input: PaymentInput) => Promise<ActionResult>
  setRoomStatus: (roomId: string, status: RoomStatus) => Promise<ActionResult>
  updateRoomRates: (roomId: string, rates: RoomRates) => Promise<ActionResult>
}

const PmsContext = React.createContext<PmsContextValue | null>(null)

export function usePms() {
  const ctx = React.useContext(PmsContext)
  if (!ctx) throw new Error('usePms must be used inside <PmsProvider>')
  return ctx
}

const fail = (error: string): ActionResult => ({ ok: false, error })

let idCounter = 0
const newId = (prefix: string) => prefix === 'alert'
  ? `alert-${Date.now().toString(36)}-${(idCounter++).toString(36)}`
  : crypto.randomUUID()
const dbError = (cause: unknown) => cause instanceof Error ? cause.message : 'Gagal menyimpan perubahan ke database.'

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

  // Load real operational records from Supabase; never display demo fixtures as live data.
  React.useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) setNow(Date.now()) })
    const load = async () => {
      try {
        const client = getSupabaseBrowserClient()
        const [roomResult, bookingResult, paymentResult] = await Promise.all([
          client.from('rooms').select('*').eq('is_active', true).order('room_number'),
          client.from('bookings').select('*').order('created_at', { ascending: false }),
          client.from('payments').select('*').order('paid_at', { ascending: false }),
        ])
        if (roomResult.error) throw roomResult.error
        if (bookingResult.error) throw bookingResult.error
        if (paymentResult.error) throw paymentResult.error
        if (!active) return
        const initial: PmsState = {
          rooms: (roomResult.data ?? []).map((r) => mapRoom(r as DbRoom)),
          bookings: (bookingResult.data ?? []).map((b) => mapBooking(b as DbBooking)),
          payments: (paymentResult.data ?? []).map((p) => mapPayment(p as DbPayment)),
          alerts: [],
        }
        stateRef.current = initial
        setState(initial)
      } catch (cause) {
        if (active) {
          const message = cause instanceof Error ? cause.message : 'Gagal memuat data operasional.'
          toast.error(`Data RADEN KOST gagal dimuat: ${message}`)
          stateRef.current = { rooms: [], bookings: [], payments: [], alerts: [] }
          setState(stateRef.current)
        }
      } finally {
        if (active) setReady(true)
      }
    }
    queueMicrotask(() => { if (active) void load() })
    const tick = window.setInterval(() => setNow(Date.now()), 10_000)
    window.addEventListener('pointerdown', unlockAudio, { once: true })
    window.addEventListener('keydown', unlockAudio, { once: true })
    return () => { active = false; window.clearInterval(tick) }
  }, [])

  const commitLocal = React.useCallback((next: PmsState) => {
    stateRef.current = next
    setState(next)
  }, [])

  const refresh = React.useCallback(async () => {
    const client = getSupabaseBrowserClient()
    const [roomResult, bookingResult, paymentResult] = await Promise.all([
      client.from('rooms').select('*').eq('is_active', true).order('room_number'),
      client.from('bookings').select('*').order('created_at', { ascending: false }),
      client.from('payments').select('*').order('paid_at', { ascending: false }),
    ])
    if (roomResult.error) throw roomResult.error
    if (bookingResult.error) throw bookingResult.error
    if (paymentResult.error) throw paymentResult.error
    commitLocal({
      rooms: (roomResult.data ?? []).map((r) => mapRoom(r as DbRoom)),
      bookings: (bookingResult.data ?? []).map((b) => mapBooking(b as DbBooking)),
      payments: (paymentResult.data ?? []).map((p) => mapPayment(p as DbPayment)),
      alerts: stateRef.current.alerts,
    })
  }, [commitLocal])

  // Persist only changed records. State is updated only after Supabase confirms every write.
  // Persist the whole operational change through one PostgreSQL function call.
  // PostgreSQL rolls back every booking, payment, and room change if any part fails.
  const commit = React.useCallback(async (next: PmsState): Promise<string | null> => {
    const previous = stateRef.current
    try {
      const bookingChanges = next.bookings.flatMap((booking) => {
        const old = previous.bookings.find((item) => item.id === booking.id)
        if (old && JSON.stringify(old) === JSON.stringify(booking)) return []
        return [{
          operation: old ? 'update' : 'insert',
          id: booking.id,
          booking_code: booking.code,
          room_id: booking.roomId,
          guest_name: booking.guestName,
          phone: booking.phone,
          id_number: booking.idNumber ?? null,
          check_in: booking.checkIn,
          check_out: booking.checkOut,
          rental_type: booking.rentalType,
          duration: booking.duration,
          rate: booking.rate,
          discount: booking.discount,
          total: booking.total,
          status: booking.status,
          notes: booking.notes ?? null,
        }]
      })
      const paymentChanges = next.payments
        .filter((payment) => !previous.payments.some((item) => item.id === payment.id))
        .map((payment) => ({
          id: payment.id,
          payment_code: payment.code,
          booking_id: payment.bookingId,
          paid_at: payment.paidAt,
          amount: payment.amount,
          method: payment.method,
          kind: payment.kind,
          notes: payment.notes ?? null,
        }))
      const roomChanges = next.rooms.flatMap((room) => {
        const old = previous.rooms.find((item) => item.id === room.id)
        if (!old) return []
        const change: Record<string, string | number> = { id: room.id }
        if (old.status !== room.status) change.status = room.status
        if (JSON.stringify(old.rates) !== JSON.stringify(room.rates)) {
          change.rate_hourly = room.rates.hourly
          change.rate_daily = room.rates.daily
          change.rate_weekly = room.rates.weekly
          change.rate_monthly = room.rates.monthly
        }
        return Object.keys(change).length > 1 ? [change] : []
      })

      const { error } = await getSupabaseBrowserClient().rpc('staff_commit_pms_changes', {
        p_bookings: bookingChanges,
        p_payments: paymentChanges,
        p_rooms: roomChanges,
      })
      if (error) throw error
      stateRef.current = next
      setState(next)
      return null
    } catch (cause) {
      return dbError(cause)
    }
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
    commitLocal({ ...s, alerts: [...created, ...s.alerts] })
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
  }, [now, ready, commit, commitLocal])

  const dismissAlert = React.useCallback(
    (id: string) => {
      const s = stateRef.current
      commitLocal({
        ...s,
        alerts: s.alerts.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)),
      })
      setAlertQueue((q) => q.filter((x) => x !== id))
    },
    [commitLocal],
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
    async (input: NewBookingInput): Promise<ActionResult> => {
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
        code: `RK-${Date.now()}-${id.slice(0, 8).toUpperCase()}`,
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
        const depositPaymentId = newId('pay')
        payments.push({
          id: depositPaymentId,
          code: `TRX-${Date.now()}-${depositPaymentId.slice(0, 8).toUpperCase()}`,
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
      const error = await commit({ ...s, rooms, bookings: [...s.bookings, booking], payments })
      return error ? fail(`Booking gagal disimpan: ${error}`) : { ok: true, id }
    },
    [commit],
  )

  const checkIn = React.useCallback(
    async (bookingId: string): Promise<ActionResult> => {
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
      const error = await commit({
        ...s,
        rooms: setRoom(s.rooms, b.roomId, 'occupied'),
        bookings: s.bookings.map((x) =>
          x.id === bookingId ? { ...x, status: 'checked_in' as const, checkIn: t, checkOut } : x,
        ),
      })
      return error ? fail(`Check-in gagal disimpan: ${error}`) : { ok: true }
    },
    [commit],
  )

  const checkOut = React.useCallback(
    async (bookingId: string): Promise<ActionResult> => {
      const s = stateRef.current
      const b = s.bookings.find((x) => x.id === bookingId)
      if (!b || b.status !== 'checked_in') return fail('Tamu ini tidak sedang menginap.')
      const remaining = b.total - paidFor(s.payments, b.id)
      if (remaining > 0)
        return fail(`Masih ada sisa tagihan ${formatIDR(remaining)}. Catat pelunasan sebelum check-out.`)
      const error = await commit({
        ...s,
        rooms: setRoom(s.rooms, b.roomId, 'dirty'),
        bookings: s.bookings.map((x) => (x.id === bookingId ? { ...x, status: 'checked_out' as const } : x)),
        alerts: clearAlertsFor(s.alerts, bookingId),
      })
      return error ? fail(`Check-out gagal disimpan: ${error}`) : { ok: true }
    },
    [commit],
  )

  const extendStay = React.useCallback(
    async (bookingId: string, extraUnits: number): Promise<ActionResult> => {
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
      const error = await commit({
        ...s,
        bookings: s.bookings.map((x) =>
          x.id === bookingId
            ? { ...x, duration, checkOut: newOut, total: computeTotal(x.rate, duration, x.discount) }
            : x,
        ),
        // Old reminder is closed; the monitor schedules a new one for the new time.
        alerts: clearAlertsFor(s.alerts, bookingId),
      })
      return error ? fail(`Perpanjangan gagal disimpan: ${error}`) : { ok: true }
    },
    [commit],
  )

  const cancelBooking = React.useCallback(
    async (bookingId: string): Promise<ActionResult> => {
      const s = stateRef.current
      const b = s.bookings.find((x) => x.id === bookingId)
      if (!b || b.status !== 'reserved') return fail('Hanya reservasi yang belum check-in yang dapat dibatalkan.')
      const bookings = s.bookings.map((x) => (x.id === bookingId ? { ...x, status: 'cancelled' as const } : x))
      const room = s.rooms.find((r) => r.id === b.roomId)!
      const rooms =
        room.status === 'reserved' && !hasSoonReservation(bookings, room.id, Date.now())
          ? setRoom(s.rooms, room.id, 'available')
          : s.rooms
      const error = await commit({ ...s, rooms, bookings })
      return error ? fail(`Pembatalan gagal disimpan: ${error}`) : { ok: true }
    },
    [commit],
  )

  const changeRoom = React.useCallback(
    async (bookingId: string, newRoomId: string): Promise<ActionResult> => {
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
      const error = await commit({
        ...s,
        rooms,
        bookings,
        alerts: s.alerts.map((a) => (a.bookingId === bookingId ? { ...a, roomId: newRoomId } : a)),
      })
      return error ? fail(`Pindah kamar gagal disimpan: ${error}`) : { ok: true }
    },
    [commit],
  )

  const recordPayment = React.useCallback(
    async (input: PaymentInput): Promise<ActionResult> => {
      const s = stateRef.current
      const b = s.bookings.find((x) => x.id === input.bookingId)
      if (!b || b.status === 'cancelled') return fail('Booking tidak ditemukan.')
      const remaining = b.total - paidFor(s.payments, b.id)
      if (!Number.isFinite(input.amount) || input.amount <= 0) return fail('Jumlah pembayaran harus lebih dari 0.')
      if (input.amount > remaining) return fail(`Jumlah melebihi sisa tagihan (${formatIDR(remaining)}).`)
      const id = newId('pay')
      const error = await commit({
        ...s,
        payments: [
          ...s.payments,
          {
            id,
            code: `TRX-${Date.now()}-${id.slice(0, 8).toUpperCase()}`,
            bookingId: b.id,
            paidAt: new Date().toISOString(),
            amount: input.amount,
            method: input.method,
            kind: input.amount === remaining ? 'settlement' : 'partial',
            notes: input.notes?.trim() || undefined,
          },
        ],
      })
      return error ? fail(`Pembayaran gagal disimpan: ${error}`) : { ok: true, id }
    },
    [commit],
  )

  const setRoomStatus = React.useCallback(
    async (roomId: string, status: RoomStatus): Promise<ActionResult> => {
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
      const error = await commit({ ...s, rooms: setRoom(s.rooms, roomId, next) })
      return error ? fail(`Perubahan status gagal disimpan: ${error}`) : { ok: true }
    },
    [commit],
  )

  const updateRoomRates = React.useCallback(
    async (roomId: string, rates: RoomRates): Promise<ActionResult> => {
      const s = stateRef.current
      const values = Object.values(rates)
      if (values.some((v) => !Number.isFinite(v) || v <= 0)) return fail('Semua tarif harus diisi dan lebih dari 0.')
      if (!(rates.hourly < rates.daily && rates.daily < rates.weekly && rates.weekly < rates.monthly))
        return fail('Tarif harus berurutan: per jam < harian < mingguan < bulanan.')
      const error = await commit({ ...s, rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, rates: { ...rates } } : r)) })
      return error ? fail(`Perubahan tarif gagal disimpan: ${error}`) : { ok: true }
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
    refresh,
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
