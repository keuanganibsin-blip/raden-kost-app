import { createFileRoute } from '@tanstack/react-router'

import { PageHeader } from '@/components/page-header'
import { StatusRoomList } from '@/components/status-room-list'
import { usePms } from '@/lib/pms-store'

export const Route = createFileRoute('/housekeeping')({
  head: () => ({ meta: [{ title: 'Housekeeping — RADEN KOST' }] }),
  component: HousekeepingPage,
})

function HousekeepingPage() {
  const { rooms } = usePms()
  const dirty = rooms.filter((r) => r.status === 'dirty')
  const cleaning = rooms.filter((r) => r.status === 'cleaning')
  return (
    <div className="mx-auto max-w-content">
      <PageHeader
        title="Housekeeping"
        subtitle="Kamar otomatis ditandai kotor setelah tamu check-out. Tandai proses pembersihan agar front desk tahu kamar mana yang siap."
      />
      <h2 className="mb-3 text-sm font-bold tracking-wide uppercase">Perlu dibersihkan ({dirty.length})</h2>
      <StatusRoomList
        rooms={dirty}
        empty="Semua kamar bersih."
        actions={() => [
          { to: 'cleaning', label: 'Mulai Dibersihkan', primary: true },
          { to: 'available', label: 'Tandai Siap' },
        ]}
      />
      <h2 className="mt-8 mb-3 text-sm font-bold tracking-wide uppercase">Sedang dibersihkan ({cleaning.length})</h2>
      <StatusRoomList
        rooms={cleaning}
        empty="Tidak ada kamar yang sedang dibersihkan."
        actions={() => [{ to: 'available', label: 'Selesai — Siap Disewa', primary: true }]}
      />
    </div>
  )
}
