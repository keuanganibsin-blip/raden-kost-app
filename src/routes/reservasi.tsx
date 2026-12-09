import * as React from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Plus, Search } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, formatIDR } from '@/lib/format'
import { usePms, unitLabel } from '@/lib/pms-store'
import { PAYMENT_STATUS_LABELS, paymentStatus, RENTAL_LABELS } from '@/lib/pricing'
import type { BookingStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/reservasi')({
  head: () => ({ meta: [{ title: 'Reservasi — RADEN KOST' }] }),
  component: ReservationsPage,
})

const STATUS_LABEL: Record<BookingStatus, string> = {
  reserved: 'Dipesan',
  checked_in: 'Menginap',
  checked_out: 'Selesai',
  cancelled: 'Dibatalkan',
}
const STATUS_CHIP: Record<BookingStatus, string> = {
  reserved: 'bg-amber-100 text-amber-900 border-amber-300',
  checked_in: 'bg-blue-100 text-[#1b3a8c] border-blue-300',
  checked_out: 'bg-muted text-muted-foreground border-border',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
}
const TABS: { key: BookingStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'reserved', label: 'Mendatang' },
  { key: 'checked_in', label: 'Menginap' },
  { key: 'checked_out', label: 'Selesai' },
  { key: 'cancelled', label: 'Dibatalkan' },
]

function ReservationsPage() {
  const { ready, bookings, roomById, paidAmount, openRoom, openBooking } = usePms()
  const [tab, setTab] = React.useState<BookingStatus | 'all'>('all')
  const [query, setQuery] = React.useState('')
  const q = query.trim().toLowerCase()

  const rows = bookings
    .filter((b) => tab === 'all' || b.status === tab)
    .filter((b) => {
      if (!q) return true
      const room = roomById(b.roomId)
      return (
        b.guestName.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.phone.includes(q) ||
        room?.number.includes(q)
      )
    })
    .sort((a, b) => {
      const rank = (s: BookingStatus) => ({ checked_in: 0, reserved: 1, checked_out: 2, cancelled: 3 })[s]
      return rank(a.status) - rank(b.status) || b.checkIn.localeCompare(a.checkIn)
    })

  return (
    <div className="mx-auto max-w-content">
      <PageHeader
        title="Reservasi"
        subtitle="Semua booking per jam, harian, mingguan, dan bulanan. Klik baris untuk membuka detail dan aksi."
        actions={
          <>
            <Button variant="outline" asChild><Link to="/pengajuan-online">Pengajuan Online</Link></Button>
            <Button onClick={() => openBooking(null)}>
              <Plus /> Booking Baru
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Status booking" className="flex gap-1 overflow-x-auto rounded-xl bg-card p-1 shadow-sm">
          {TABS.map((t) => {
            const count = t.key === 'all' ? bookings.length : bookings.filter((b) => b.status === t.key).length
            return (
              <button
                key={t.key}
                role="tab"
                type="button"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  'shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors motion-reduce:transition-none',
                  tab === t.key ? 'bg-[#0f1b3d] text-white' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t.label} <span className="ml-1 text-xs opacity-70">{count}</span>
              </button>
            )
          })}
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari tamu, kode, HP, kamar"
            className="bg-card pl-9"
            aria-label="Cari booking"
          />
        </div>
      </div>

      <div className="rounded-2xl border bg-card shadow-sm">
        {!ready ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-semibold">Tidak ada booking</p>
            <p className="mt-1 text-sm text-muted-foreground">Coba ubah filter atau buat booking baru.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Kode</TableHead>
                <TableHead>Tamu</TableHead>
                <TableHead>Kamar</TableHead>
                <TableHead>Check-in</TableHead>
                <TableHead>Check-out</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Bayar</TableHead>
                <TableHead className="pr-4">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((b) => {
                const paid = paidAmount(b.id)
                const ps = paymentStatus(b.total, paid)
                return (
                  <TableRow key={b.id} className="cursor-pointer" onClick={() => openRoom(b.roomId)}>
                    <TableCell className="pl-4 font-mono text-xs">{b.code}</TableCell>
                    <TableCell>
                      <div className="font-semibold">{b.guestName}</div>
                      <div className="text-xs text-muted-foreground">{b.phone}</div>
                    </TableCell>
                    <TableCell className="font-bold">{roomById(b.roomId)?.number}</TableCell>
                    <TableCell className="text-xs">{formatDateTime(b.checkIn)}</TableCell>
                    <TableCell className="text-xs">{formatDateTime(b.checkOut)}</TableCell>
                    <TableCell className="text-xs">
                      {RENTAL_LABELS[b.rentalType]}
                      <div className="text-muted-foreground">{unitLabel(b.rentalType, b.duration)}</div>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{formatIDR(b.total)}</TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          'text-xs font-semibold',
                          ps === 'paid' ? 'text-emerald-700' : ps === 'partial' ? 'text-amber-700' : 'text-rose-700',
                        )}
                      >
                        {PAYMENT_STATUS_LABELS[ps]}
                      </span>
                    </TableCell>
                    <TableCell className="pr-4">
                      <span className={cn('rounded-full border px-2 py-0.5 text-xs font-semibold', STATUS_CHIP[b.status])}>
                        {STATUS_LABEL[b.status]}
                      </span>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}
