import { createFileRoute } from '@tanstack/react-router'
import { toast } from 'sonner'
import { LogIn, LogOut } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCountdown, formatDateTime, formatIDR } from '@/lib/format'
import { usePms, unitLabel } from '@/lib/pms-store'
import { RENTAL_LABELS } from '@/lib/pricing'
import type { Booking } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/check-in-out')({
  head: () => ({ meta: [{ title: 'Check-in / Check-out — RADEN KOST' }] }),
  component: CheckInOutPage,
})

const DAY = 24 * 60 * 60 * 1000

function CheckInOutPage() {
  const { ready, bookings, now } = usePms()
  const arrivals = bookings
    .filter((b) => b.status === 'reserved' && new Date(b.checkIn).getTime() - now < DAY)
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn))
  const departures = bookings
    .filter((b) => b.status === 'checked_in' && new Date(b.checkOut).getTime() - now < DAY)
    .sort((a, b) => a.checkOut.localeCompare(b.checkOut))

  return (
    <div className="mx-auto max-w-content">
      <PageHeader title="Check-in / Check-out" subtitle="Kedatangan dan keberangkatan dalam 24 jam ke depan." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Column title="Kedatangan" icon={LogIn} tone="gold" ready={ready} items={arrivals} kind="in" empty="Tidak ada kedatangan dalam 24 jam." />
        <Column title="Keberangkatan" icon={LogOut} tone="navy" ready={ready} items={departures} kind="out" empty="Tidak ada tamu yang check-out dalam 24 jam." />
      </div>
    </div>
  )
}

function Column({
  title,
  icon: Icon,
  tone,
  ready,
  items,
  kind,
  empty,
}: {
  title: string
  icon: typeof LogIn
  tone: 'gold' | 'navy'
  ready: boolean
  items: Booking[]
  kind: 'in' | 'out'
  empty: string
}) {
  const { now, roomById, paidAmount, checkIn, checkOut, openRoom } = usePms()
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5" aria-label={title}>
      <div className="mb-4 flex items-center gap-2">
        <span className={cn('grid size-9 place-items-center rounded-lg text-white', tone === 'gold' ? 'bg-[#c9922a]' : 'bg-[#1b3a8c]')}>
          <Icon className="size-5" />
        </span>
        <h2 className="text-base font-bold">{title}</h2>
        <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">{items.length}</span>
      </div>
      {!ready ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((b) => {
            const room = roomById(b.roomId)
            const remaining = Math.max(b.total - paidAmount(b.id), 0)
            const at = kind === 'in' ? b.checkIn : b.checkOut
            const late = new Date(at).getTime() < now
            return (
              <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
                <button
                  type="button"
                  onClick={() => openRoom(b.roomId)}
                  className="grid size-12 shrink-0 place-items-center rounded-lg bg-muted text-lg font-extrabold hover:bg-secondary"
                  aria-label={`Buka kamar ${room?.number}`}
                >
                  {room?.number}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{b.guestName}</div>
                  <div className="text-xs text-muted-foreground">
                    {RENTAL_LABELS[b.rentalType]} · {unitLabel(b.rentalType, b.duration)} · {formatDateTime(at)}
                  </div>
                  <div className={cn('text-xs font-semibold', late ? 'text-rose-700' : 'text-muted-foreground')}>
                    {formatCountdown(at, now)}
                    {remaining > 0 && <span className="ml-2 text-rose-700">Sisa {formatIDR(remaining)}</span>}
                  </div>
                </div>
                {kind === 'in' ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      void checkIn(b.id).then((r) => {
                        if (r.ok) toast.success(`${b.guestName} check-in di kamar ${room?.number}`)
                        else toast.error(r.error)
                      })
                    }}
                  >
                    <LogIn /> Check-in
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant={late ? 'destructive' : 'default'}
                    onClick={() => {
                      void checkOut(b.id).then((r) => {
                        if (r.ok) toast.success(`${b.guestName} sudah check-out`)
                        else {
                          toast.error(r.error)
                          openRoom(b.roomId)
                        }
                      })
                    }}
                  >
                    <LogOut /> Check-out
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
