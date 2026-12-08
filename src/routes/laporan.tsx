import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { BarChart3, FileSpreadsheet, FileText } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, formatIDR, jakartaDayKey } from '@/lib/format'
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '@/lib/payment-labels'
import { usePms } from '@/lib/pms-store'
import type { PaymentMethod, RentalType } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/laporan')({
  head: () => ({ meta: [{ title: 'Laporan Pendapatan — RADEN KOST' }] }),
  component: ReportsPage,
})

type Period = 'today' | '7days' | 'month' | 'custom'
const RENTAL_LABELS: Record<RentalType, string> = {
  hourly: 'Per Jam', daily: 'Harian', weekly: 'Mingguan', monthly: 'Bulanan',
}
const METHODS: PaymentMethod[] = ['cash', 'transfer', 'qris']
const money = (value: number) => formatIDR(value)
const dayStart = (value: string) => new Date(value + 'T00:00:00+07:00').getTime()
const dayEnd = (value: string) => dayStart(value) + 24 * 60 * 60 * 1000

function ReportsPage() {
  const { ready, payments, bookings, rooms, now } = usePms()
  const today = jakartaDayKey(new Date(now || Date.now()))
  const [period, setPeriod] = React.useState<Period>('month')
  const [from, setFrom] = React.useState(today.slice(0, 7) + '-01')
  const [to, setTo] = React.useState(today)
  const [method, setMethod] = React.useState<PaymentMethod | 'all'>('all')
  const [search, setSearch] = React.useState('')

  const range = React.useMemo(() => {
    if (period === 'today') return { start: dayStart(today), end: dayEnd(today) }
    if (period === '7days') return { start: dayStart(jakartaDayKey(new Date((now || Date.now()) - 6 * 86400000))), end: dayEnd(today) }
    if (period === 'month') return { start: dayStart(today.slice(0, 7) + '-01'), end: dayEnd(today) }
    return { start: dayStart(from), end: dayEnd(to) }
  }, [period, today, from, to, now])

  const rows = React.useMemo(() => payments
    .filter((p) => {
      const paidAt = new Date(p.paidAt).getTime()
      return paidAt >= range.start && paidAt < range.end && (method === 'all' || p.method === method)
    })
    .filter((p) => {
      if (!search.trim()) return true
      const booking = bookings.find((b) => b.id === p.bookingId)
      const room = booking ? rooms.find((r) => r.id === booking.roomId) : undefined
      const q = search.trim().toLowerCase()
      return [p.code, booking?.guestName, booking?.code, room?.number].some((v) => v?.toLowerCase().includes(q))
    })
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt)), [payments, bookings, rooms, range, method, search])

  const total = rows.reduce((sum, p) => sum + p.amount, 0)
  const methodTotals = METHODS.map((m) => ({ method: m, total: rows.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0) }))
  const roomTotals = React.useMemo(() => {
    const totals = new Map<string, number>()
    rows.forEach((p) => {
      const booking = bookings.find((b) => b.id === p.bookingId)
      const room = booking ? rooms.find((r) => r.id === booking.roomId) : undefined
      const key = room?.number ?? 'Kamar tidak diketahui'
      totals.set(key, (totals.get(key) ?? 0) + p.amount)
    })
    return [...totals.entries()].map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount)
  }, [rows, bookings, rooms])
  const rentalTotals = React.useMemo(() => {
    const totals = new Map<RentalType, number>()
    rows.forEach((p) => {
      const booking = bookings.find((b) => b.id === p.bookingId)
      if (booking) totals.set(booking.rentalType, (totals.get(booking.rentalType) ?? 0) + p.amount)
    })
    return (Object.keys(RENTAL_LABELS) as RentalType[]).map((key) => ({ label: RENTAL_LABELS[key], amount: totals.get(key) ?? 0 }))
  }, [rows, bookings])
  const dailyTotals = React.useMemo(() => {
    const totals = new Map<string, number>()
    rows.forEach((p) => {
      const key = jakartaDayKey(p.paidAt)
      totals.set(key, (totals.get(key) ?? 0) + p.amount)
    })
    return [...totals.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-14)
  }, [rows])
  const maxDaily = Math.max(1, ...dailyTotals.map((d) => d[1]))

  const exportCsv = () => {
    const csvRows = [
      ['ID Transaksi', 'Tanggal Pembayaran', 'Nama Tamu', 'Kamar', 'Kode Booking', 'Jenis Sewa', 'Jenis Pembayaran', 'Metode', 'Jumlah'],
      ...rows.map((p) => {
        const booking = bookings.find((b) => b.id === p.bookingId)
        const room = booking ? rooms.find((r) => r.id === booking.roomId) : undefined
        return [p.code, formatDateTime(p.paidAt), booking?.guestName ?? '-', room?.number ?? '-', booking?.code ?? '-', booking ? RENTAL_LABELS[booking.rentalType] : '-', PAYMENT_KIND_LABELS[p.kind], PAYMENT_METHOD_LABELS[p.method], String(p.amount)]
      }),
    ]
    const csv = '\uFEFF' + csvRows.map((line) => line.map((cell) => '"' + String(cell ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'laporan-pendapatan-raden-kost.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto max-w-content space-y-5">
      <div className="print:hidden">
        <PageHeader
          title="Laporan Pendapatan"
          subtitle="Pendapatan dihitung berdasarkan tanggal pembayaran yang sebenarnya. Pilih periode untuk melihat pemasukan RADEN KOST."
          actions={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => window.print()}><FileText /> Simpan PDF</Button>
              <Button onClick={exportCsv}><FileSpreadsheet /> Ekspor Excel / CSV</Button>
            </div>
          }
        />
      </div>

      <section className="rounded-2xl border bg-card p-4 shadow-sm print:hidden">
        <div className="mb-3 flex flex-wrap gap-2">
          {([
            ['today', 'Hari ini'], ['7days', '7 hari'], ['month', 'Bulan ini'], ['custom', 'Rentang tanggal'],
          ] as [Period, string][]).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)}
              className={cn('rounded-full border px-3 py-1.5 text-sm font-semibold', period === key ? 'border-[#0f1b3d] bg-[#0f1b3d] text-white' : 'text-muted-foreground hover:text-foreground')}>
              {label}
            </button>
          ))}
        </div>
        {period === 'custom' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Dari tanggal<Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="mt-1" /></label>
            <label className="text-sm font-medium">Sampai tanggal<Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="mt-1" /></label>
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Ringkasan Pendapatan</h2>
          <span className="text-xs text-muted-foreground">{period === 'today' ? 'Hari ini' : period === '7days' ? '7 hari terakhir' : period === 'month' ? 'Bulan berjalan' : from + ' — ' + to}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryTile label="Total pendapatan" value={ready ? money(total) : 'Memuat…'} />
          <SummaryTile label="Jumlah transaksi" value={ready ? String(rows.length) + ' transaksi' : 'Memuat…'} />
          {methodTotals.map((item) => <SummaryTile key={item.method} label={PAYMENT_METHOD_LABELS[item.method]} value={ready ? money(item.total) : 'Memuat…'} />)}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-4 flex items-center gap-2 font-bold"><BarChart3 className="size-5" /> Tren pendapatan harian</div>
          {dailyTotals.length === 0 ? <EmptyText ready={ready} /> : (
            <div className="flex h-48 items-end gap-2 overflow-x-auto pb-1">
              {dailyTotals.map(([date, amount]) => (
                <div key={date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <span className="max-w-full truncate text-[10px] tabular-nums text-muted-foreground">{amount >= 1000000 ? (amount / 1000000).toFixed(1) + ' jt' : amount >= 1000 ? Math.round(amount / 1000) + ' rb' : amount}</span>
                  <div className="flex w-full flex-1 items-end">
                    <div title={date + ': ' + money(amount)} className="w-full rounded-t-md bg-[#d6a83e]" style={{ height: Math.max(3, amount / maxDaily * 100) + '%' }} />
                  </div>
                  <span className="text-[10px] text-muted-foreground">{date.slice(8)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <h3 className="mb-4 font-bold">Pendapatan per metode pembayaran</h3>
          <Breakdown items={methodTotals.map((x) => ({ label: PAYMENT_METHOD_LABELS[x.method], amount: x.total }))} />
        </div>
        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <h3 className="mb-4 font-bold">Pendapatan per kamar</h3>
          <Breakdown items={roomTotals} />
        </div>
        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <h3 className="mb-4 font-bold">Pendapatan per jenis sewa</h3>
          <Breakdown items={rentalTotals} />
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-bold">Riwayat transaksi</h2><p className="text-xs text-muted-foreground">{rows.length} transaksi · {money(total)}</p></div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <select aria-label="Filter metode pembayaran" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod | 'all')} className="h-9 rounded-md border bg-background px-3 text-sm">
              <option value="all">Semua metode</option>
              {METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}
            </select>
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari tamu, kamar, transaksi…" className="w-full sm:w-64" />
          </div>
        </div>
        {!ready ? <div className="p-6 text-sm text-muted-foreground">Memuat data transaksi…</div> : rows.length === 0 ? <EmptyText ready={ready} /> : (
          <Table>
            <TableHeader><TableRow>
              <TableHead className="pl-4">ID Transaksi</TableHead><TableHead>Tanggal bayar</TableHead><TableHead>Tamu</TableHead><TableHead>Kode booking</TableHead><TableHead>Kamar</TableHead><TableHead>Jenis pembayaran</TableHead><TableHead>Jenis sewa</TableHead><TableHead>Metode</TableHead><TableHead className="pr-4 text-right">Jumlah</TableHead>
            </TableRow></TableHeader>
            <TableBody>{rows.map((p) => {
              const booking = bookings.find((b) => b.id === p.bookingId)
              const room = booking ? rooms.find((r) => r.id === booking.roomId) : undefined
              return <TableRow key={p.id}>
                <TableCell className="pl-4 font-mono text-xs">{p.code}</TableCell>
                <TableCell className="text-xs">{formatDateTime(p.paidAt)}</TableCell>
                <TableCell className="font-semibold">{booking?.guestName ?? '-'}</TableCell>
                <TableCell className="font-mono text-xs">{booking?.code ?? '-'}</TableCell>
                <TableCell className="font-bold">{room?.number ?? '-'}</TableCell>
                <TableCell className="text-xs">{PAYMENT_KIND_LABELS[p.kind]}</TableCell>
                <TableCell className="text-xs">{booking ? RENTAL_LABELS[booking.rentalType] : '-'}</TableCell>
                <TableCell className="text-xs">{PAYMENT_METHOD_LABELS[p.method]}</TableCell>
                <TableCell className="pr-4 text-right font-semibold tabular-nums">{money(p.amount)}</TableCell>
              </TableRow>
            })}</TableBody>
          </Table>
        )}
      </section>
      <p className="text-xs text-muted-foreground print:hidden">PDF: gunakan dialog cetak browser lalu pilih “Simpan sebagai PDF”. Ekspor Excel menghasilkan CSV yang dapat dibuka langsung di Microsoft Excel.</p>
    </div>
  )
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border bg-card p-4 shadow-sm"><div className="text-xs font-medium text-muted-foreground">{label}</div><div className="mt-1 text-lg font-extrabold tabular-nums">{value}</div></div>
}

function Breakdown({ items }: { items: { label: string; amount: number }[] }) {
  const max = Math.max(1, ...items.map((item) => item.amount))
  return <div className="space-y-3">{items.map((item) => (
    <div key={item.label}>
      <div className="mb-1 flex justify-between gap-3 text-sm"><span>{item.label}</span><b className="tabular-nums">{money(item.amount)}</b></div>
      <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-[#d6a83e]" style={{ width: (item.amount / max * 100) + '%' }} /></div>
    </div>
  ))}</div>
}

function EmptyText({ ready }: { ready: boolean }) {
  return <div className="p-8 text-center text-sm text-muted-foreground">{ready ? 'Tidak ada transaksi pada periode ini.' : 'Memuat data…'}</div>
}
