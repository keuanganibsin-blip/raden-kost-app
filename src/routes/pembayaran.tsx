import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'

import { PageHeader } from '@/components/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, formatIDR } from '@/lib/format'
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '@/lib/payment-labels'
import { usePms } from '@/lib/pms-store'
import type { PaymentMethod } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/pembayaran')({
  head: () => ({ meta: [{ title: 'Pembayaran — RADEN KOST' }] }),
  component: PaymentsPage,
})

function PaymentsPage() {
  const { ready, payments, bookings, roomById, openRoom } = usePms()
  const [method, setMethod] = React.useState<PaymentMethod | 'all'>('all')
  const rows = payments
    .filter((p) => method === 'all' || p.method === method)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
  const total = rows.reduce((s, p) => s + p.amount, 0)

  return (
    <div className="mx-auto max-w-content">
      <PageHeader
        title="Pembayaran"
        subtitle="Setiap pembayaran tersimpan sebagai transaksi tersendiri: deposit, cicilan, dan pelunasan. Catat pembayaran baru dari detail kamar."
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['all', ...PAYMENT_METHODS] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={method === m}
            onClick={() => setMethod(m)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors motion-reduce:transition-none',
              method === m ? 'border-[#0f1b3d] bg-[#0f1b3d] text-white' : 'bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            {m === 'all' ? 'Semua metode' : PAYMENT_METHOD_LABELS[m]}
          </button>
        ))}
        <span className="ml-auto text-sm">
          {rows.length} transaksi · <b className="tabular-nums">{formatIDR(total)}</b>
        </span>
      </div>
      <div className="rounded-2xl border bg-card shadow-sm">
        {!ready ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">ID Transaksi</TableHead>
                <TableHead>Tanggal bayar</TableHead>
                <TableHead>Tamu</TableHead>
                <TableHead>Kamar</TableHead>
                <TableHead>Booking</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead>Metode</TableHead>
                <TableHead className="pr-4 text-right">Jumlah</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => {
                const b = bookings.find((x) => x.id === p.bookingId)
                return (
                  <TableRow key={p.id} className="cursor-pointer" onClick={() => b && openRoom(b.roomId)}>
                    <TableCell className="pl-4 font-mono text-xs">{p.code}</TableCell>
                    <TableCell className="text-xs">{formatDateTime(p.paidAt)}</TableCell>
                    <TableCell className="font-semibold">
                      {b?.guestName}
                      {p.notes && <div className="text-xs font-normal text-muted-foreground">{p.notes}</div>}
                    </TableCell>
                    <TableCell className="font-bold">{b ? roomById(b.roomId)?.number : '-'}</TableCell>
                    <TableCell className="font-mono text-xs">{b?.code}</TableCell>
                    <TableCell className="text-xs">{PAYMENT_KIND_LABELS[p.kind]}</TableCell>
                    <TableCell className="text-xs">{PAYMENT_METHOD_LABELS[p.method]}</TableCell>
                    <TableCell className="pr-4 text-right font-semibold tabular-nums">{formatIDR(p.amount)}</TableCell>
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
