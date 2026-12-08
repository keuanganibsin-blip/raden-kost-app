import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Pencil } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatIDR } from '@/lib/format'
import { usePms } from '@/lib/pms-store'
import { RENTAL_LABELS } from '@/lib/pricing'
import { ROOM_STATUS } from '@/lib/room-status'
import type { RentalType, Room, RoomRates } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/kamar')({
  head: () => ({ meta: [{ title: 'Kamar & Tarif — RADEN KOST' }] }),
  component: RoomsPage,
})

const RATE_KEYS: RentalType[] = ['hourly', 'daily', 'weekly', 'monthly']

function RoomsPage() {
  const { ready, rooms, openRoom } = usePms()
  const [editing, setEditing] = React.useState<Room | null>(null)

  return (
    <div className="mx-auto max-w-content">
      <PageHeader
        title="Kamar & Tarif"
        subtitle="Setiap kamar memiliki tarif per jam, harian, mingguan, dan bulanan sendiri. Perubahan tarif berlaku untuk booking baru."
      />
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
                <TableHead className="pl-4">Kamar</TableHead>
                <TableHead>Tipe</TableHead>
                <TableHead>Status</TableHead>
                {RATE_KEYS.map((k) => (
                  <TableHead key={k} className="text-right">
                    {RENTAL_LABELS[k]}
                  </TableHead>
                ))}
                <TableHead className="pr-4 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rooms.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="pl-4">
                    <button type="button" onClick={() => openRoom(r.id)} className="text-left hover:underline">
                      <span className="text-base font-extrabold">{r.number}</span>
                      <span className="ml-2 text-xs text-muted-foreground">Lt. {r.floor}</span>
                    </button>
                  </TableCell>
                  <TableCell className="font-medium">{r.type}</TableCell>
                  <TableCell>
                    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold', ROOM_STATUS[r.status].chip)}>
                      <span className={cn('size-2 rounded-full', ROOM_STATUS[r.status].dot)} />
                      {ROOM_STATUS[r.status].label}
                    </span>
                  </TableCell>
                  {RATE_KEYS.map((k) => (
                    <TableCell key={k} className="text-right tabular-nums">
                      {formatIDR(r.rates[k])}
                    </TableCell>
                  ))}
                  <TableCell className="pr-4 text-right">
                    <Button size="sm" variant="outline" onClick={() => setEditing(r)}>
                      <Pencil /> Ubah Tarif
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Pengubahan tarif nantinya hanya dapat dilakukan oleh Pemilik dan Admin.
      </p>
      <RateDialog room={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function RateDialog({ room, onClose }: { room: Room | null; onClose: () => void }) {
  return (
    <Dialog open={!!room} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ubah Tarif Kamar {room?.number}</DialogTitle>
          <DialogDescription>
            {room?.type} · Lantai {room?.floor}. Booking yang sudah ada tetap memakai tarif lama.
          </DialogDescription>
        </DialogHeader>
        {room && <RateForm key={room.id} room={room} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function RateForm({ room, onClose }: { room: Room; onClose: () => void }) {
  const { rooms, updateRoomRates } = usePms()
  const [values, setValues] = React.useState<Record<RentalType, string>>({
    hourly: String(room.rates.hourly),
    daily: String(room.rates.daily),
    weekly: String(room.rates.weekly),
    monthly: String(room.rates.monthly),
  })
  const [applyAll, setApplyAll] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const sameType = rooms.filter((r) => r.type === room.type)

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const rates: RoomRates = {
      hourly: Number(values.hourly),
      daily: Number(values.daily),
      weekly: Number(values.weekly),
      monthly: Number(values.monthly),
    }
    const targets = applyAll ? sameType : [room]
    for (const t of targets) {
      const res = updateRoomRates(t.id, rates)
      if (!res.ok) {
        setError(res.error)
        return
      }
    }
    toast.success(
      applyAll ? `Tarif ${targets.length} kamar tipe ${room.type} diperbarui` : `Tarif kamar ${room.number} diperbarui`,
    )
    onClose()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        {RATE_KEYS.map((k) => (
          <div key={k} className="flex flex-col gap-1.5">
            <Label htmlFor={`rate-${k}`}>{RENTAL_LABELS[k]} (Rp)</Label>
            <Input
              id={`rate-${k}`}
              inputMode="numeric"
              value={values[k]}
              onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value.replace(/\D/g, '') }))}
            />
            <span className="text-[11px] text-muted-foreground">{formatIDR(Number(values[k] || 0))}</span>
          </div>
        ))}
      </div>
      {sameType.length > 1 && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={applyAll} onCheckedChange={(c) => setApplyAll(c === true)} />
          Terapkan ke semua {sameType.length} kamar tipe {room.type}
        </label>
      )}
      {error && (
        <p className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit">Simpan Tarif</Button>
      </DialogFooter>
    </form>
  )
}
