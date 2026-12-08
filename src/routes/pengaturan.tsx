import { createFileRoute } from '@tanstack/react-router'
import { Settings } from 'lucide-react'

import { ModulePreview } from '@/components/module-preview'

export const Route = createFileRoute('/pengaturan')({
  head: () => ({ meta: [{ title: 'Pengaturan — RADEN KOST' }] }),
  component: SettingsPage,
})

function SettingsPage() {
  return (
    <ModulePreview
      title="Pengaturan"
      subtitle="Profil usaha, kwitansi, dan notifikasi."
      icon={Settings}
      stage="Tahap 5–6 · Kwitansi & notifikasi"
      features={[
        'Profil usaha: nama, alamat, nomor WhatsApp untuk kwitansi',
        'Pengaturan tarif standar per tipe kamar',
        'Aktifkan notifikasi push di perangkat ini',
        'Pasang aplikasi ke layar utama (PWA)',
        'Zona waktu tetap Asia/Jakarta (WIB)',
        'Format kwitansi: layar HP dan printer thermal 58/80 mm',
      ]}
    />
  )
}
