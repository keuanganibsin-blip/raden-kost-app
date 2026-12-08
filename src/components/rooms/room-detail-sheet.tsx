import * as React from 'react'
import { toast } from 'sonner'
import {
  ArrowRightLeft,
  BedDouble,
  CalendarPlus,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  Wallet,
  Wrench,
  XCircle,
} from 'lucide-react'

import { PaymentMethodPicker } from '@/components/payment-method-picker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatCountdown, formatDateTime, formatIDR } from '@/lib/format'
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS } from '@/lib/payment-labels'
import { usePms, unitLabel } from '@/lib/pms-store'
import {
  computeCheckOut,
  PAYMENT_STATUS_LABELS,
  paymentStatus,
  RENTAL_LABELS,
  RENTAL_UNITS,
} from '@/lib/pricing'
import { ROOM_STATUS } from '@/lib/room-status'
import type { ActionResult, Booking, PaymentMethod, Room, RoomStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

async function report(result: Promise<ActionResult>, success: string) {
  const outcome = await result
  if (outcome.ok) toast.success(success)
  else toast.error(outcome.error)
  return outcome.ok
}

function waLink(phone: string) {
  const digits = phone.replace(/\D/g, '').replace(/^0/, '62')
  return `https://wa.me/${digits}`
}

export function RoomDetailSheet() {
  const { selectedRoomId, openRoom, roomById } = usePms()
  const room = selectedRoomId ? roomById(selectedRoomId) : undefined
  return (
    <Sheet open={!!room} onOpenChange={(o) => !o && openRoom(null)}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md">
        {room && <RoomDetail key={room.id} room={room} />}
      </SheetContent>
    </Sheet>
  )
}

function RoomDetail({ room }: { room: Room }) {
  const { activeBookingForRoom, upcomingForRoom, openBooking, setRoomStatus } = usePms()
  const s = ROOM_STATUS[room.status]
  const Icon = s.icon
  const active = activeBookingForRoom(room.id)
  const upcoming = upcomingForRoom(room.id)

  const statusActions: { to: RoomStatus; label: string; icon: typeof Wrench; variant?: 'outline' | 'default' }[] = []
  if (!active) {
    if (room.status === 'dirty')
      statusActions.push(
        { to: 'cleaning', label: 'Mulai Dibersihkan', icon: Sparkles, variant: 'default' },
        { to: 'available', label: 'Tandai Siap', icon: CheckCircle2 },
      )
    if (room.status === 'cleaning')
      statusActions.push({ to: 'available', label: 'Selesai Dibersihkan', icon: CheckCircle2, variant: 'default' })
    if (room.status === 'maintenance')
      statusActions.push({ to: 'available', label: 'Selesai Perbaikan', icon: CheckCircle2, variant: 'default' })
    if (room.status === 'available' || room.status === 'reserved')
      statusActions.push({ to: 'dirty', label: 'Tandai Kotor', icon: Trash2 })
    if (room.status !== 'maintenance') statusActions.push({ to: 'maintenance', label: 'Tandai Perbaikan', icon: Wrench })
  }

  return (
    <>
      <SheetHeader className={cn('gap-1 p-5 pr-12', s.band)}>
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase opacity-90">
          <Icon className="size-4" /> {s.label}
        </div>
        <SheetTitle className="text-3xl font-extrabold text-inherit">Kamar {room.number}</SheetTitle>
        <SheetDescription className="text-inherit opacity-90">
          {room.type} · Lantai {room.floor}
          {room.note ? ` · ${room.note}` : ''}
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-5 p-5">
        <section aria-label="Tarif kamar">
          <h3 className="mb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">Tarif</h3>
          <div className="grid grid-cols-2 gap-2">
            {(['hourly', 'daily', 'weekly', 'monthly'] as const).map((t) => (
              <div key={t} className="rounded-lg border bg-muted/40 px-3 py-2">
                <div className="text-[11px] font-medium text-muted-foreground">{RENTAL_LABELS[t]}</div>
                <div className="text-sm font-bold tabular-nums">{formatIDR(room.rates[t])}</div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {room.facilities.map((f) => (
              <span key={f} className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium">
                {f}
              </span>
            ))}
          </div>
        </section>

        {active && <BookingPanel booking={active} />}

        {upcoming.length > 0 && (
          <section aria-label="Reservasi mendatang" className="flex flex-col gap-3">
            <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Reservasi mendatang ({upcoming.length})
            </h3>
            {upcoming.map((b) => (
              <BookingPanel key={b.id} booking={b} />
            ))}
          </section>
        )}

        {!active && upcoming.length === 0 && (
          <div className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
            <BedDouble className="mx-auto mb-1 size-5" />
            Belum ada tamu atau reservasi untuk kamar ini.
          </div>
        )}

        <section aria-label="Aksi kamar" className="flex flex-col gap-2">
          <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Aksi</h3>
          {room.status !== 'maintenance' && (
            <Button onClick={() => openBooking(room.id)} className="w-full">
              <Plus /> {room.status === 'available' ? 'Booking / Check-in Baru' : 'Buat Reservasi'}
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            {statusActions.map((a) => {
              const AIcon = a.icon
              return (
                <Button
                  key={a.to + a.label}
                  variant={a.variant ?? 'outline'}
                  onClick={() => void report(setRoomStatus(room.id, a.to), `Kamar ${room.number}: ${ROOM_STATUS[a.to].label}`)}
                >
                  <AIcon /> {a.label}
                </Button>
              )
            })}
          </div>
          {active && (
            <p className="text-xs text-muted-foreground">
              Status kebersihan/perbaikan bisa diubah setelah tamu check-out.
            </p>
          )}
        </section>
      </div>
    </>
  )
}

type Mode = 'idle' | 'extend' | 'move' | 'pay' | 'confirm-out' | 'confirm-cancel'

function BookingPanel({ booking }: { booking: Booking }) {
  const { now, payments, paidAmount, checkIn, checkOut, cancelBooking } = usePms()
  const [mode, setMode] = React.useState<Mode>('idle')
  const paid = paidAmount(booking.id)
  const remaining = Math.max(booking.total - paid, 0)
  const pStatus = paymentStatus(booking.total, paid)
  const list = payments.filter((p) => p.bookingId === booking.id)
  const isStay = booking.status === 'checked_in'
  const dueSoon = isStay && new Date(booking.checkOut).getTime() - now <= 5 * 60 * 1000

  return (
    <section
      aria-label={isStay ? 'Tamu menginap' : 'Reservasi'}
      className={cn('rounded-xl border-2 bg-card', isStay ? 'border-[#1b3a8c]/30' : 'border-[#c9922a]/40')}
    >
      <div className="flex items-start justify-between gap-3 border-b p-4">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            {isStay ? 'Tamu menginap' : 'Reservasi'} · {booking.code}
          </div>
          <div className="truncate text-lg font-bold">{booking.guestName}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <a href={`tel:${booking.phone}`} className="flex items-center gap-1 hover:text-foreground">
              <Phone className="size-3" /> {booking.phone}
            </a>
            <a
              href={waLink(booking.phone)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-emerald-700 hover:underline"
            >
              <MessageCircle className="size-3" /> WhatsApp
            </a>
            {booking.idNumber && <span>NIK {booking.idNumber}</span>}
          </div>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold',
            pStatus === 'paid' && 'border-emerald-300 bg-emerald-50 text-emerald-800',
            pStatus === 'partial' && 'border-amber-300 bg-amber-50 text-amber-900',
            pStatus === 'unpaid' && 'border-rose-300 bg-rose-50 text-rose-800',
          )}
        >
          {PAYMENT_STATUS_LABELS[pStatus]}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 p-4 text-sm">
        <div>
          <dt className="text-[11px] text-muted-foreground">Check-in</dt>
          <dd className="font-semibold">{formatDateTime(booking.checkIn)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Check-out</dt>
          <dd className={cn('font-semibold', dueSoon && 'text-rose-700')}>{formatDateTime(booking.checkOut)}</dd>
          {isStay && (
            <dd className={cn('flex items-center gap-1 text-[11px]', dueSoon ? 'font-bold text-rose-700' : 'text-muted-foreground')}>
              <Clock className="size-3" /> {formatCountdown(booking.checkOut, now)}
            </dd>
          )}
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Jenis sewa</dt>
          <dd className="font-semibold">
            {RENTAL_LABELS[booking.rentalType]} · {unitLabel(booking.rentalType, booking.duration)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Tarif</dt>
          <dd className="font-semibold tabular-nums">
            {formatIDR(booking.rate)}/{RENTAL_UNITS[booking.rentalType]}
          </dd>
        </div>
      </dl>

      <div className="mx-4 mb-4 rounded-lg bg-muted/60 p-3 text-sm">
        {booking.discount > 0 && (
          <Row label="Diskon" value={`− ${formatIDR(booking.discount)}`} />
        )}
        <Row label="Total tagihan" value={formatIDR(booking.total)} strong />
        <Row label="Sudah dibayar" value={formatIDR(paid)} />
        <Row
          label="Sisa tagihan"
          value={formatIDR(remaining)}
          strong
          className={remaining > 0 ? 'text-rose-700' : 'text-emerald-700'}
        />
        {list.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1 border-t pt-2 text-xs text-muted-foreground">
            {list.map((p) => (
              <li key={p.id} className="flex justify-between gap-2">
                <span className="truncate">
                  {p.code} · {PAYMENT_KIND_LABELS[p.kind]} · {PAYMENT_METHOD_LABELS[p.method]}
                </span>
                <span className="shrink-0 font-semibold text-foreground tabular-nums">{formatIDR(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
        {booking.notes && <p className="mt-2 border-t pt-2 text-xs italic">Catatan: {booking.notes}</p>}
      </div>

      <div className="flex flex-col gap-2 px-4 pb-4">
        {mode === 'idle' && (
          <div className="grid grid-cols-2 gap-2">
            {isStay ? (
              <Button className="col-span-2" variant={dueSoon ? 'destructive' : 'default'} onClick={() => setMode('confirm-out')}>
                <LogOut /> Check-out
              </Button>
            ) : (
              <Button
                className="col-span-2"
                onClick={() => void report(checkIn(booking.id), `${booking.guestName} berhasil check-in`)}
              >
                <LogIn /> Check-in Sekarang
              </Button>
            )}
            {remaining > 0 && (
              <Button variant="outline" onClick={() => setMode('pay')}>
                <Wallet /> Bayar
              </Button>
            )}
            <Button variant="outline" onClick={() => setMode('extend')}>
              <CalendarPlus /> Perpanjang
            </Button>
            <Button variant="outline" onClick={() => setMode('move')}>
              <ArrowRightLeft /> Pindah Kamar
            </Button>
            {!isStay && (
              <Button variant="outline" className="text-rose-700" onClick={() => setMode('confirm-cancel')}>
                <XCircle /> Batalkan
              </Button>
            )}
          </div>
        )}

        {mode === 'confirm-out' && (
          <Confirm
            text={
              remaining > 0
                ? `Masih ada sisa tagihan ${formatIDR(remaining)}. Catat pelunasan terlebih dahulu.`
                : `Check-out ${booking.guestName}? Kamar akan ditandai kotor untuk housekeeping.`
            }
            confirmLabel={remaining > 0 ? 'Catat Pelunasan' : 'Ya, Check-out'}
            onConfirm={() => {
              if (remaining > 0) return setMode('pay')
              void report(checkOut(booking.id), `${booking.guestName} sudah check-out`).then((ok) => { if (ok) setMode('idle') })
            }}
            onCancel={() => setMode('idle')}
          />
        )}
        {mode === 'confirm-cancel' && (
          <Confirm
            text={`Batalkan reservasi ${booking.guestName}?${paid > 0 ? ` Deposit ${formatIDR(paid)} tetap tercatat.` : ''}`}
            confirmLabel="Ya, Batalkan"
            destructive
            onConfirm={() => void report(cancelBooking(booking.id), 'Reservasi dibatalkan')}
            onCancel={() => setMode('idle')}
          />
        )}
        {mode === 'extend' && <ExtendForm booking={booking} onDone={() => setMode('idle')} />}
        {mode === 'move' && <MoveForm booking={booking} onDone={() => setMode('idle')} />}
        {mode === 'pay' && <PayForm booking={booking} remaining={remaining} onDone={() => setMode('idle')} />}
      </div>
    </section>
  )
}

function Row({ label, value, strong, className }: { label: string; value: string; strong?: boolean; className?: string }) {
  return (
    <div className={cn('flex justify-between py-0.5', className)}>
      <span className={strong ? 'font-semibold' : 'text-muted-foreground'}>{label}</span>
      <span className={cn('tabular-nums', strong && 'font-bold')}>{value}</span>
    </div>
  )
}

function Confirm({
  text,
  confirmLabel,
  destructive,
  onConfirm,
  onCancel,
}: {
  text: string
  confirmLabel: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <div className="rounded-lg border bg-muted/40 p-3">
      <p className="text-sm">{text}</p>
      <div className="mt-3 flex gap-2">
        <Button variant={destructive ? 'destructive' : 'default'} className="flex-1" onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="outline" onClick={onCancel}>
          Kembali
        </Button>
      </div>
    </div>
  )
}

function SubForm({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-3">
      <div className="text-sm font-bold">{title}</div>
      {children}
    </div>
  )
}

const MAX_EXTEND = { hourly: 12, daily: 14, weekly: 8, monthly: 12 } as const

function ExtendForm({ booking, onDone }: { booking: Booking; onDone: () => void }) {
  const { extendStay } = usePms()
  const [extra, setExtra] = React.useState('1')
  const n = Number(extra)
  const newOut = computeCheckOut(booking.checkIn, booking.rentalType, booking.duration + n)
  return (
    <SubForm title="Perpanjang masa sewa">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Label htmlFor={`ext-${booking.id}`} className="mb-1 text-xs">
            Tambahan ({RENTAL_UNITS[booking.rentalType]})
          </Label>
          <Select value={extra} onValueChange={setExtra}>
            <SelectTrigger id={`ext-${booking.id}`} className="w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: MAX_EXTEND[booking.rentalType] }, (_, i) => i + 1).map((v) => (
                <SelectItem key={v} value={String(v)}>
                  + {unitLabel(booking.rentalType, v)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="text-xs text-muted-foreground">
        Check-out baru: <b className="text-foreground">{formatDateTime(newOut)}</b>
        <br />
        Biaya tambahan: <b className="text-foreground">{formatIDR(booking.rate * n)}</b>
        <br />
        Pengingat check-out otomatis dijadwalkan ulang.
      </div>
      <div className="flex gap-2">
        <Button
          className="flex-1"
          onClick={() => {
            void report(extendStay(booking.id, n), `Sewa diperpanjang hingga ${formatDateTime(newOut)}`).then((ok) => { if (ok) onDone() })
          }}
        >
          Simpan Perpanjangan
        </Button>
        <Button variant="outline" onClick={onDone}>
          Batal
        </Button>
      </div>
    </SubForm>
  )
}

function MoveForm({ booking, onDone }: { booking: Booking; onDone: () => void }) {
  const { rooms, changeRoom } = usePms()
  const options = rooms.filter(
    (r) =>
      r.id !== booking.roomId &&
      (booking.status === 'checked_in' ? r.status === 'available' : r.status !== 'maintenance'),
  )
  const [target, setTarget] = React.useState(options[0]?.id ?? '')
  const targetRoom = rooms.find((r) => r.id === target)
  return (
    <SubForm title="Pindah kamar">
      {options.length === 0 ? (
        <p className="text-sm text-muted-foreground">Tidak ada kamar tersedia untuk dipindahkan saat ini.</p>
      ) : (
        <>
          <Select value={target} onValueChange={setTarget}>
            <SelectTrigger className="w-full bg-card" aria-label="Kamar tujuan">
              <SelectValue placeholder="Pilih kamar" />
            </SelectTrigger>
            <SelectContent>
              {options.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  Kamar {r.number} · {r.type} · Lt. {r.floor} — {formatIDR(r.rates[booking.rentalType])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {targetRoom && (
            <p className="text-xs text-muted-foreground">
              Total baru:{' '}
              <b className="text-foreground">
                {formatIDR(Math.max(targetRoom.rates[booking.rentalType] * booking.duration - booking.discount, 0))}
              </b>{' '}
              (sebelumnya {formatIDR(booking.total)})
            </p>
          )}
        </>
      )}
      <div className="flex gap-2">
        <Button
          className="flex-1"
          disabled={!target}
          onClick={() => {
            void report(changeRoom(booking.id, target), `Dipindahkan ke kamar ${targetRoom?.number}`).then((ok) => { if (ok) onDone() })
          }}
        >
          Pindahkan
        </Button>
        <Button variant="outline" onClick={onDone}>
          Batal
        </Button>
      </div>
    </SubForm>
  )
}

function PayForm({ booking, remaining, onDone }: { booking: Booking; remaining: number; onDone: () => void }) {
  const { recordPayment } = usePms()
  const [amount, setAmount] = React.useState(String(remaining))
  const [method, setMethod] = React.useState<PaymentMethod>('cash')
  const [notes, setNotes] = React.useState('')
  return (
    <SubForm title="Catat pembayaran">
      <div>
        <Label htmlFor={`amt-${booking.id}`} className="mb-1 text-xs">
          Jumlah (Rp) · sisa {formatIDR(remaining)}
        </Label>
        <Input
          id={`amt-${booking.id}`}
          inputMode="numeric"
          className="bg-card"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
        />
      </div>
      <PaymentMethodPicker value={method} onChange={setMethod} />
      <Input placeholder="Catatan (opsional)" className="bg-card" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex gap-2">
        <Button
          className="flex-1"
          onClick={() => {
            const n = Number(amount)
            if (
              void report(
                recordPayment({ bookingId: booking.id, amount: n, method, notes }),
                `Pembayaran ${formatIDR(n)} tercatat`,
              ).then((ok) => { if (ok) onDone() })
          }}
        >
          Simpan Pembayaran
        </Button>
        <Button variant="outline" onClick={onDone}>
          Batal
        </Button>
      </div>
    </SubForm>
  )
}
