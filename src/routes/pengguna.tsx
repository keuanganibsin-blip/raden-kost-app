import { createFileRoute } from '@tanstack/react-router'
import { Users } from 'lucide-react'

import { ModulePreview } from '@/components/module-preview'

export const Route = createFileRoute('/pengguna')({
  head: () => ({ meta: [{ title: 'Manajemen Pengguna — RADEN KOST' }] }),
  component: UsersPage,
})

const ROLES = [
  { name: 'Pemilik (Owner)', desc: 'Akses penuh ke semua fitur, termasuk pengguna dan pengaturan.' },
  { name: 'Admin', desc: 'Kelola kamar, tarif, booking, check-in/out, pembayaran, dan laporan.' },
  { name: 'Resepsionis', desc: 'Kelola reservasi, status kamar, check-in/out, dan pencatatan pembayaran.' },
]

function UsersPage() {
  return (
    <ModulePreview
      title="Manajemen Pengguna"
      subtitle="Tiga peran staf dengan hak akses berbeda."
      icon={Users}
      stage="Tahap 2 · Login & hak akses"
      features={[
        'Login staf dengan email dan kata sandi',
        'Undang staf baru dan tetapkan peran',
        'Hak akses diperiksa di server untuk setiap aksi',
        'Riwayat aktivitas per pengguna',
      ]}
    >
      <div className="grid gap-3 md:grid-cols-3">
        {ROLES.map((r) => (
          <div key={r.name} className="rounded-2xl border bg-card p-4 shadow-sm">
            <div className="font-bold">{r.name}</div>
            <p className="mt-1 text-sm text-muted-foreground">{r.desc}</p>
          </div>
        ))}
      </div>
    </ModulePreview>
  )
}
