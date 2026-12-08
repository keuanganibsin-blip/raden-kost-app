import { createFileRoute } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { RoomBoard } from '@/components/rooms/room-grid'
import { Button } from '@/components/ui/button'
import { usePms } from '@/lib/pms-store'

export const Route = createFileRoute('/front-desk')({
  head: () => ({ meta: [{ title: 'Front Desk — RADEN KOST' }] }),
  component: FrontDesk,
})

function FrontDesk() {
  const { openBooking } = usePms()
  return (
    <div className="mx-auto max-w-content">
      <PageHeader
        title="Front Desk"
        subtitle="Status semua kamar secara langsung. Klik kartu kamar untuk check-in, check-out, perpanjang, atau pembayaran."
        actions={
          <Button onClick={() => openBooking(null)}>
            <Plus /> Booking Baru
          </Button>
        }
      />
      <RoomBoard />
    </div>
  )
}
