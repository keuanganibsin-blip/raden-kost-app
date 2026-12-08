import { createFileRoute, Link } from '@tanstack/react-router'
import { AlarmClock, ArrowRight, BedDouble, CalendarCheck, Clock, Plus, TrendingUp, Users, Wallet } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { RoomCard } from '@/components/rooms/room-card'
import { RoomGridSkeleton } from '@/components/rooms/room-grid'
import { RoomStats } from '@/components/rooms/room-stats'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCountdown, formatDateShort, formatIDR, formatIDRShort, formatTime, jakartaDayKey } from '@/lib/format'
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '@/lib/payment-labels'
import { usePms } from '@/lib/pms-store'
import { revenueSummary } from '@/lib/revenue'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({
  component: Dashboard,
})

const FIVE_MIN = 5 * 60 * 1000
const METHOD_COLORS = { cash: 'bg-emerald-500', transfer: 'bg-[#1b3a8c]', qris: 'bg-[#e0b34a]' } as const

function Dashboard() {
  const { ready, rooms, bookings, payments, alerts, now, openRoom, openBooking, activeBookingForRoom, upcomingForRoom, roomById } =
    usePms()

  const active = bookings.filter((b) => b.status === 'checked_in')
  const upcomingOut = [...active].sort((a, b) => a.checkOut.localeCompare(b.checkOut)).slice(0, 6)
  const dueNow = active.filter((b) => new Date(b.checkOut).getTime() - now <= FIVE_MIN)
  const todayKey = now ? jakartaDayKey(new Date(now)) : ''
  const arrivalsToday = bookings.filter((b) => b.status === 'reserved' && jakartaDayKey(b.checkIn) === todayKey)
  const rev = revenueSummary(payments, now || Date.now())
  const max7 = Math.max(...rev.last7.map((d) => d.total), 1)
  const monthMethodTotal = rev.byMethod.cash + rev.byMethod.transfer + rev.byMethod.qris
  const recentPayments = [...payments].sort((a, b) => b.paidAt.localeCompare(a.paidAt)).slice(0, 5)

  return (
    <div className="mx-auto max-w-content">
      <PageHeader
        title="Dashboard"
        subtitle="Ringkasan operasional RADEN KOST hari ini."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/front-desk">
                <BedDouble /> Buka Front Desk
              </Link>
            </Button>
            <Button onClick={() => openBooking(null)}>
              <Plus /> Booking Baru
            </Button>
          </>
        }
      />

      {/* Money + guests */}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <KpiCard
          ready={ready}
          label="Pendapatan Hari Ini"
          value={formatIDR(rev.todayTotal)}
          hint="Berdasarkan tanggal pembayaran"
          icon={Wallet}
          tone="navy"
        />
        <KpiCard
          ready={ready}
          label="Pendapatan Bulan Ini"
          value={formatIDR(rev.monthTotal)}
          hint={`${payments.filter((p) => jakartaDayKey(p.paidAt).startsWith(todayKey.slice(0, 7))).length} transaksi`}
          icon={TrendingUp}
          tone="gold"
        />
        <KpiCard
          ready={ready}
          label="Tamu Aktif"
          value={`${active.length} tamu`}
          hint={`${arrivalsToday.length} kedatangan dijadwalkan hari ini`}
          icon={Users}
          tone="light"
        />
      </div>

      {ready ? (
        <RoomStats rooms={rooms} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[76px] rounded-2xl" />
          ))}
        </div>
      )}

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        {/* Room map */}
        <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5 xl:col-span-2" aria-labelledby="map-title">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 id="map-title" className="text-base font-bold">
                Peta Kamar
              </h2>
              <p className="text-xs text-muted-foreground">Klik kamar untuk detail dan aksi.</p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/front-desk">
                Lihat filter <ArrowRight />
              </Link>
            </Button>
          </div>
          {!ready ? (
            <RoomGridSkeleton count={12} />
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 2xl:grid-cols-6">
              {rooms.map((r) => (
                <RoomCard
                  key={r.id}
                  room={r}
                  booking={activeBookingForRoom(r.id)}
                  upcoming={upcomingForRoom(r.id)[0]}
                  now={now}
                  onOpen={() => openRoom(r.id)}
                  compact
                />
              ))}
            </div>
          )}
        </section>

        <div className="flex flex-col gap-5">
          {/* 5-minute alerts */}
          <section
            aria-labelledby="alert-title"
            className={cn(
              'rounded-2xl border p-4 shadow-sm sm:p-5',
              dueNow.length ? 'border-rose-300 bg-rose-50' : 'bg-card',
            )}
          >
            <div className="mb-3 flex items-center gap-2">
              <AlarmClock className={cn('size-5', dueNow.length ? 'text-rose-600' : 'text-muted-foreground')} />
              <h2 id="alert-title" className="text-base font-bold">
                Pengingat Check-out 5 Menit
              </h2>
            </div>
            {!ready ? (
              <Skeleton className="h-14" />
            ) : dueNow.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tidak ada tamu yang harus check-out dalam 5 menit. Alarm berbunyi otomatis saat waktunya tiba.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {dueNow.map((b) => (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => openRoom(b.roomId)}
                      className="alert-pulse flex w-full items-center gap-3 rounded-xl border border-rose-300 bg-card p-3 text-left"
                    >
                      <span className="grid size-10 place-items-center rounded-lg bg-rose-600 text-lg font-extrabold text-white">
                        {roomById(b.roomId)?.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{b.guestName}</span>
                        <span className="block text-xs text-rose-700">
                          Check-out {formatTime(b.checkOut)} WIB · {formatCountdown(b.checkOut, now)}
                        </span>
                      </span>
                      <ArrowRight className="size-4 text-rose-600" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {alerts.length > 0 && (
              <p className="mt-3 text-[11px] text-muted-foreground">
                {alerts.length} pengingat terkirim sejak aplikasi dibuka.
              </p>
            )}
          </section>

          {/* Upcoming check-outs */}
          <section aria-labelledby="out-title" className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <CalendarCheck className="size-5 text-muted-foreground" />
              <h2 id="out-title" className="text-base font-bold">
                Check-out Mendatang
              </h2>
            </div>
            {!ready ? (
              <div className="flex flex-col gap-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-11" />
                ))}
              </div>
            ) : upcomingOut.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada tamu yang menginap.</p>
            ) : (
              <ul className="divide-y">
                {upcomingOut.map((b) => {
                  const soon = new Date(b.checkOut).getTime() - now <= FIVE_MIN
                  const sameDay = jakartaDayKey(b.checkOut) === todayKey
                  return (
                    <li key={b.id}>
                      <button
                        type="button"
                        onClick={() => openRoom(b.roomId)}
                        className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-muted/40"
                      >
                        <span className="grid size-9 place-items-center rounded-lg bg-[#1b3a8c] text-sm font-bold text-white">
                          {roomById(b.roomId)?.number}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{b.guestName}</span>
                          <span className="block text-xs text-muted-foreground">
                            <Clock className="mr-1 inline size-3" />
                            {sameDay ? 'Hari ini' : formatDateShort(b.checkOut)} {formatTime(b.checkOut)} WIB
                          </span>
                        </span>
                        <span className={cn('text-xs font-semibold', soon ? 'text-rose-700' : 'text-muted-foreground')}>
                          {formatCountdown(b.checkOut, now)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        {/* 7-day revenue */}
        <section aria-labelledby="rev-title" className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5 xl:col-span-2">
          <div className="mb-1 flex items-baseline justify-between">
            <h2 id="rev-title" className="text-base font-bold">
              Pendapatan 7 Hari Terakhir
            </h2>
            <span className="text-xs text-muted-foreground">
              Total {formatIDR(rev.last7.reduce((s, d) => s + d.total, 0))}
            </span>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">Dihitung dari tanggal transaksi pembayaran (WIB).</p>
          {!ready ? (
            <Skeleton className="h-48" />
          ) : (
            <div className="flex h-48 items-end gap-2 sm:gap-4" role="img" aria-label="Grafik batang pendapatan 7 hari terakhir">
              {rev.last7.map((d, i) => {
                const isToday = i === rev.last7.length - 1
                return (
                  <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className={cn('text-[10px] font-semibold tabular-nums sm:text-[11px]', isToday ? 'text-foreground' : 'text-muted-foreground')}>
                      {d.total ? formatIDRShort(d.total) : '–'}
                    </span>
                    <div
                      className={cn('w-full max-w-12 rounded-t-md', isToday ? 'bg-[#e0b34a]' : 'bg-[#1b3a8c]')}
                      style={{ height: `${Math.max((d.total / max7) * 100, d.total ? 4 : 1)}%` }}
                      title={`${formatDateShort(d.date.toISOString())}: ${formatIDR(d.total)}`}
                    />
                    <span className={cn('text-[11px]', isToday ? 'font-bold' : 'text-muted-foreground')}>
                      {isToday ? 'Hari ini' : formatDateShort(d.date.toISOString())}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Method split + recent */}
        <section aria-labelledby="method-title" className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
          <h2 id="method-title" className="text-base font-bold">
            Metode Pembayaran Bulan Ini
          </h2>
          {!ready ? (
            <Skeleton className="mt-4 h-40" />
          ) : (
            <>
              <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-muted">
                {PAYMENT_METHODS.map((m) => (
                  <div
                    key={m}
                    className={METHOD_COLORS[m]}
                    style={{ width: `${monthMethodTotal ? (rev.byMethod[m] / monthMethodTotal) * 100 : 0}%` }}
                  />
                ))}
              </div>
              <ul className="mt-3 flex flex-col gap-1.5 text-sm">
                {PAYMENT_METHODS.map((m) => (
                  <li key={m} className="flex items-center gap-2">
                    <span className={cn('size-2.5 rounded-sm', METHOD_COLORS[m])} aria-hidden="true" />
                    <span className="flex-1 text-muted-foreground">{PAYMENT_METHOD_LABELS[m]}</span>
                    <span className="font-semibold tabular-nums">{formatIDR(rev.byMethod[m])}</span>
                  </li>
                ))}
              </ul>
              <h3 className="mt-5 mb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">Transaksi terakhir</h3>
              <ul className="flex flex-col gap-2 text-sm">
                {recentPayments.map((p) => {
                  const b = bookings.find((x) => x.id === p.bookingId)
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {b?.guestName} · Kmr {b ? roomById(b.roomId)?.number : '-'}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">
                          {formatDateShort(p.paidAt)} {formatTime(p.paidAt)} · {PAYMENT_METHOD_LABELS[p.method]}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">{formatIDR(p.amount)}</span>
                    </li>
                  )
                })}
              </ul>
              <Button variant="ghost" size="sm" className="mt-2 w-full" asChild>
                <Link to="/pembayaran">
                  Semua transaksi <ArrowRight />
                </Link>
              </Button>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

function KpiCard({
  ready,
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  ready: boolean
  label: string
  value: string
  hint: string
  icon: typeof Wallet
  tone: 'navy' | 'gold' | 'light'
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl p-5 shadow-sm',
        tone === 'navy' && 'bg-[#0f1b3d] text-white',
        tone === 'gold' && 'bg-gradient-to-br from-[#e0b34a] to-[#c9922a] text-[#0f1b3d]',
        tone === 'light' && 'border bg-card',
      )}
    >
      <Icon className="absolute -right-2 -bottom-3 size-20 opacity-10" aria-hidden="true" />
      <div className={cn('text-xs font-semibold', tone === 'navy' ? 'text-white/70' : tone === 'gold' ? 'text-[#0f1b3d]/75' : 'text-muted-foreground')}>
        {label}
      </div>
      {ready ? (
        <div className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums sm:text-[26px]">{value}</div>
      ) : (
        <Skeleton className="mt-2 h-7 w-36 bg-current/15" />
      )}
      <div className={cn('mt-1 text-xs', tone === 'navy' ? 'text-white/60' : tone === 'gold' ? 'text-[#0f1b3d]/70' : 'text-muted-foreground')}>
        {hint}
      </div>
    </div>
  )
}
