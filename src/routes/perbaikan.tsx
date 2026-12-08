import { createFileRoute } from '@tanstack/react-router'

import { PageHeader } from '@/components/page-header'
import { StatusRoomList } from '@/components/status-room-list'
import { usePms } from '@/lib/pms-store'

export const Route = createFileRoute('/perbaikan')({
  head: () => ({ meta: [{ title: 'Perbaikan — RADEN KOST' }] }),
  component: MaintenancePage,
})

function MaintenancePage() {
  const { rooms } = usePms()
  const broken = rooms.filter((r) => r.status === 'maintenance')
  const free = rooms.filter((r) => r.status === 'available' || r.status === 'dirty')
  return (
    <div className="mx-auto max-w-content">
      <PageHeader
        title="Perbaikan"
        subtitle="Kamar dalam perbaikan tidak bisa dipesan sampai ditandai selesai."
      />
      <h2 className="mb-3 text-sm font-bold tracking-wide uppercase">Sedang diperbaiki ({broken.length})</h2>
      <StatusRoomList
        rooms={broken}
        empty="Tidak ada kamar dalam perbaikan."
        actions={() => [
          { to: 'available', label: 'Selesai Perbaikan', primary: true },
          { to: 'dirty', label: 'Selesai, Perlu Dibersihkan' },
        ]}
      />
      <h2 className="mt-8 mb-3 text-sm font-bold tracking-wide uppercase">Laporkan kerusakan</h2>
      <StatusRoomList
        rooms={free}
        empty="Tidak ada kamar kosong yang bisa ditandai."
        actions={() => [{ to: 'maintenance', label: 'Tandai Perbaikan' }]}
      />
    </div>
  )
}
