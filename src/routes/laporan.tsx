import { createFileRoute } from '@tanstack/react-router'
import { BarChart3 } from 'lucide-react'

import { ModulePreview } from '@/components/module-preview'
import { formatIDR } from '@/lib/format'
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '@/lib/payment-labels'
import { usePms } from '@/lib/pms-store'
import { revenueSummary } from '@/lib/revenue'

export const Route = createFileRoute('/laporan')({
  head: () => ({ meta: [{ title: 'Laporan Pendapatan — RADEN KOST' }] }),
  component: ReportsPage,
})

function ReportsPage() {
  const { ready, payments, now } = usePms()
  const rev = revenueSummary(payments, now || Date.now())
  return (
    <ModulePreview
      title="Laporan Pendapatan"
      subtitle="Pendapatan dihitung dari tanggal pembayaran yang sebenarnya, bukan tanggal booking."
      icon={BarChart3}
      stage="Tahap 7 · Laporan keuangan"
      features={[
        'Pendapatan harian, mingguan, bulanan, dan rentang tanggal bebas',
        'Rincian tunai, transfer bank, dan QRIS',
        'Pendapatan per kamar dan per jenis sewa',
        'Grafik tren pendapatan',
        'Riwayat transaksi lengkap',
        'Ekspor ke PDF dan Excel',
      ]}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Tile label="Hari ini" value={ready ? formatIDR(rev.todayTotal) : '…'} />
        <Tile label="Bulan ini" value={ready ? formatIDR(rev.monthTotal) : '…'} />
        {PAYMENT_METHODS.map((m) => (
          <Tile key={m} label={`${PAYMENT_METHOD_LABELS[m]} (bulan ini)`} value={ready ? formatIDR(rev.byMethod[m]) : '…'} />
        ))}
      </div>
    </ModulePreview>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-extrabold tabular-nums">{value}</div>
    </div>
  )
}
