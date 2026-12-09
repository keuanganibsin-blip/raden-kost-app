import * as React from 'react'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react'

import { PaymentMethodPicker } from '@/components/payment-method-picker'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime, formatIDR, fromJakartaInput, toJakartaInput } from '@/lib/format'
import { usePms } from '@/lib/pms-store'
import {
  computeCheckOut,
  computeTotal,
  findConflict,
  PAYMENT_STATUS_LABELS,
  paymentStatus,
  RENTAL_LABELS,
  RENTAL_UNITS,
} from '@/lib/pricing'
import { ROOM_STATUS } from '@/lib/room-status'
import type { PaymentMethod, RentalType } from '@/lib/types'
import { cn } from '@/lib/utils'

const RENTAL_TYPES: RentalType[] = ['hourly', 'daily', 'weekly', 'monthly']

export function BookingDialog() {
  const { bookingRoomId, closeBooking } = usePms()
  const open = bookingRoomId !== undefined
  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeBooking()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl">Booking Baru</DialogTitle>
          <DialogDescription>Harga, waktu check-out, dan sisa tagihan dihitung otomatis.</DialogDescription>
        </DialogHeader>
        {open && <BookingForm initialRoomId={bookingRoomId ?? ''} onDone={closeBooking} />}
      </DialogContent>
    </Dialog>
  )
}

function parseMoney(v: string) {
  return Number(v.replace(/\D/g, '') || 0)
}

function BookingForm({ initialRoomId, onDone }: { initialRoomId: string; onDone: () => void }) {
  const { rooms, bookings, createBooking, openRoom } = usePms()
  const [roomId, setRoomId] = React.useState(initialRoomId)
  const [guestName, setGuestName] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [idNumber, setIdNumber] = React.useState('')
  const [rentalType, setRentalType] = React.useState<RentalType>('daily')
  const [duration, setDuration] = React.useState('1')
  const [checkInNow, setCheckInNow] = React.useState(() => {
    const r = rooms.find((x) => x.id === initialRoomId)
    return !r || r.status === 'available'
  })
  const [checkInLocal, setCheckInLocal] = React.useState(() =>
    toJakartaInput(new Date(Math.ceil(Date.now() / (15 * 60000)) * 15 * 60000).toISOString()),
  )
  const [discount, setDiscount] = React.useState('0')
  const [deposit, setDeposit] = React.useState('')
  const [method, setMethod] = React.useState<PaymentMethod>('cash')
  const [notes, setNotes] = React.useState('')
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [submitting, setSubmitting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const room = rooms.find((r) => r.id === roomId)
  const n = Math.max(Math.floor(Number(duration) || 0), 0)
  const rate = room ? room.rates[rentalType] : 0
  const subtotal = rate * n
  const disc = parseMoney(discount)
  const total = computeTotal(rate, n, disc)
  const dep = deposit === '' ? total : parseMoney(deposit)
  const remaining = Math.max(total - dep, 0)
  const pStatus = paymentStatus(total, dep)

  // Recomputed on each render so "check-in sekarang" tracks the clock.
  const checkInIso = checkInNow ? new Date().toISOString() : fromJakartaInput(checkInLocal)
  const checkOutIso = checkInIso && n > 0 ? computeCheckOut(checkInIso, rentalType, n) : null
  const conflict =
    room && checkInIso && checkOutIso ? findConflict(bookings, room.id, checkInIso, checkOutIso) : undefined
  const notReadyNow = checkInNow && room && room.status !== 'available'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!roomId) errs.room = 'Pilih kamar.'
    if (guestName.trim().length < 2) errs.guestName = 'Nama tamu wajib diisi.'
    if (!/^(\+62|62|0)8\d{7,12}$/.test(phone.replace(/[\s-]/g, ''))) errs.phone = 'Contoh format: 081234567890'
    if (n < (rentalType === 'hourly' ? 2 : 1)) errs.duration = rentalType === 'hourly' ? 'Minimal booking per jam adalah 2 jam.' : 'Minimal 1.'
    if (!checkInIso) errs.checkIn = 'Tanggal & jam check-in wajib diisi.'
    if (disc > subtotal) errs.discount = 'Diskon melebihi harga sewa.'
    if (dep > total) errs.deposit = 'Melebihi total tagihan.'
    setErrors(errs)
    setFormError(null)
    if (Object.keys(errs).length) return
    setSubmitting(true)
    const result = await createBooking({
      roomId,
      guestName,
      phone,
      idNumber,
      checkIn: checkInIso!,
      rentalType,
      duration: n,
      discount: disc,
      deposit: dep,
      method,
      notes,
      checkInNow,
    })
    setSubmitting(false)
    if (!result.ok) {
      setFormError(result.error)
      return
    }
    toast.success(
      checkInNow
        ? `${guestName.trim()} check-in di kamar ${room?.number}`
        : `Reservasi ${guestName.trim()} untuk kamar ${room?.number} tersimpan`,
    )
    onDone()
    openRoom(roomId)
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">Data tamu</legend>
        <Field label="Nama tamu" error={errors.guestName} htmlFor="bk-name">
          <Input id="bk-name" value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="cth. Budi Santoso" autoComplete="off" />
        </Field>
        <Field label="Nomor HP / WhatsApp" error={errors.phone} htmlFor="bk-phone">
          <Input id="bk-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xxxxxxxxxx" />
        </Field>
        <Field label="No. identitas (opsional)" htmlFor="bk-id" className="sm:col-span-2">
          <Input id="bk-id" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} placeholder="NIK / SIM / Paspor" />
        </Field>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">Kamar & waktu</legend>
        <Field label="Nomor kamar" error={errors.room} htmlFor="bk-room">
          <Select value={roomId} onValueChange={setRoomId}>
            <SelectTrigger id="bk-room" className="w-full">
              <SelectValue placeholder="Pilih kamar" />
            </SelectTrigger>
            <SelectContent>
              {rooms
                .filter((r) => r.status !== 'maintenance')
                .map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    <span className={cn('size-2.5 rounded-full', ROOM_STATUS[r.status].dot)} aria-hidden="true" />
                    Kamar {r.number} · {r.type} · {ROOM_STATUS[r.status].label}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Jenis sewa" htmlFor="bk-type">
          <div id="bk-type" role="radiogroup" aria-label="Jenis sewa" className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1">
            {RENTAL_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={rentalType === t}
                onClick={() => {
                  setRentalType(t)
                  if (t === 'hourly') setDuration((current) => String(Math.max(2, Number(current) || 0)))
                }}
                className={cn(
                  'rounded-md px-1 py-1.5 text-xs font-semibold transition-colors motion-reduce:transition-none',
                  rentalType === t ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {RENTAL_LABELS[t]}
              </button>
            ))}
          </div>
        </Field>
        <Field label={`Durasi (${RENTAL_UNITS[rentalType]})`} error={errors.duration} htmlFor="bk-dur">
          <Input id="bk-dur" type="number" min={rentalType === 'hourly' ? 2 : 1} value={duration} onChange={(e) => setDuration(String(Math.max(rentalType === 'hourly' ? 2 : 1, Math.min(90, Number(e.target.value) || (rentalType === 'hourly' ? 2 : 1)))))} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="bk-in">Check-in</Label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch checked={checkInNow} onCheckedChange={setCheckInNow} aria-label="Check-in sekarang" />
              Sekarang
            </label>
          </div>
          {checkInNow ? (
            <div className="flex h-9 items-center rounded-md border bg-muted/60 px-3 text-sm font-medium">Langsung check-in saat disimpan</div>
          ) : (
            <Input id="bk-in" type="datetime-local" value={checkInLocal} onChange={(e) => setCheckInLocal(e.target.value)} />
          )}
          {errors.checkIn && <p className="text-xs text-destructive">{errors.checkIn}</p>}
        </div>
        <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm sm:col-span-2">
          <span className="text-muted-foreground">Check-out otomatis: </span>
          <b>{checkOutIso ? formatDateTime(checkOutIso) : '—'}</b>
        </div>
        {(conflict || notReadyNow) && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800 sm:col-span-2" role="alert">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            {conflict
              ? `Bentrok: kamar ${room?.number} sudah dipakai ${conflict.guestName} (${formatDateTime(conflict.checkIn)} – ${formatDateTime(conflict.checkOut)}).`
              : `Kamar ${room?.number} berstatus ${room ? ROOM_STATUS[room.status].label.toLowerCase() : ''}. Matikan "Sekarang" untuk membuat reservasi, atau pilih kamar lain.`}
          </div>
        )}
        {room && !conflict && !notReadyNow && checkOutIso && (
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 sm:col-span-2">
            <CheckCircle2 className="size-4" /> Kamar {room.number} tersedia untuk periode ini.
          </div>
        )}
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">Pembayaran</legend>
        <Field label="Harga kamar" htmlFor="bk-rate">
          <Input id="bk-rate" readOnly value={room ? `${formatIDR(rate)} / ${RENTAL_UNITS[rentalType]}` : '—'} className="bg-muted/60" />
        </Field>
        <Field label="Diskon (Rp)" error={errors.discount} htmlFor="bk-disc">
          <Input id="bk-disc" inputMode="numeric" value={discount} onChange={(e) => setDiscount(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <Field label="Deposit / dibayar sekarang (Rp)" error={errors.deposit} htmlFor="bk-dep">
          <Input
            id="bk-dep"
            inputMode="numeric"
            value={deposit}
            placeholder={total ? String(total) : '0'}
            onChange={(e) => setDeposit(e.target.value.replace(/\D/g, ''))}
          />
        </Field>
        <Field label="Metode pembayaran" htmlFor="bk-method">
          <PaymentMethodPicker value={method} onChange={setMethod} />
        </Field>
        <div className="rounded-xl bg-[#0f1b3d] p-4 text-white sm:col-span-2">
          <div className="grid grid-cols-2 gap-y-1 text-sm sm:grid-cols-4">
            <Summary label="Subtotal" value={formatIDR(subtotal)} />
            <Summary label="Total" value={formatIDR(total)} big />
            <Summary label="Dibayar" value={formatIDR(dep)} />
            <Summary label="Sisa" value={formatIDR(remaining)} big gold={remaining > 0} />
          </div>
          <div className="mt-2 text-xs text-white/70">
            Status pembayaran: <b className="text-white">{PAYMENT_STATUS_LABELS[pStatus]}</b>
            {n > 0 && room && ` · ${n} ${RENTAL_UNITS[rentalType]} × ${formatIDR(rate)}`}
          </div>
        </div>
        <Field label="Catatan" htmlFor="bk-notes" className="sm:col-span-2">
          <Textarea id="bk-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Permintaan khusus, kendaraan, dll." />
        </Field>
      </fieldset>

      {formError && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {formError}
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onDone}>
          Batal
        </Button>
        <Button type="submit" disabled={submitting || !!conflict || !!notReadyNow}>
          {submitting && <Loader2 className="animate-spin" />}
          {checkInNow ? 'Simpan & Check-in' : 'Simpan Reservasi'}
        </Button>
      </div>
    </form>
  )
}

function Field({
  label,
  htmlFor,
  error,
  className,
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

function Summary({ label, value, big, gold }: { label: string; value: string; big?: boolean; gold?: boolean }) {
  return (
    <div>
      <div className="text-[11px] text-white/60">{label}</div>
      <div className={cn('font-bold tabular-nums', big && 'text-base', gold && 'text-[#e0b34a]')}>{value}</div>
    </div>
  )
}
