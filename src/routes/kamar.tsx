import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Pencil, RefreshCw } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatIDR } from '@/lib/format'
import { getSupabaseBrowserClient } from '@/lib/supabase'
import { usePms } from '@/lib/pms-store'
import { RENTAL_LABELS } from '@/lib/pricing'
import { ROOM_STATUS } from '@/lib/room-status'
import type { RentalType, RoomStatus, RoomType } from '@/lib/types'
import { cn } from '@/lib/utils'
import { RoomPhotoManager } from '@/components/rooms/room-photo-manager'
import { buildRoomUpdate } from '@/lib/room-update'

export const Route = createFileRoute('/kamar')({
  head: () => ({ meta: [{ title: 'Kamar & Tarif — RADEN KOST' }] }),
  component: RoomsPage,
})

const RATE_KEYS: RentalType[] = ['hourly', 'daily', 'weekly', 'monthly']
const ROOM_TYPES: RoomType[] = ['REGULER', 'EXECUTIVE']

interface DbRoom {
  id: string
  room_number: string
  room_type: RoomType
  floor: number
  status: RoomStatus
  rate_hourly: number
  rate_daily: number
  rate_weekly: number
  rate_monthly: number
  facilities: string[]
  note: string | null
}

function toRates(room: DbRoom) {
  return { hourly: Number(room.rate_hourly), daily: Number(room.rate_daily), weekly: Number(room.rate_weekly), monthly: Number(room.rate_monthly) }
}

function RoomsPage() {
  const { refresh } = usePms()
  const [rooms, setRooms] = React.useState<DbRoom[]>([])
  const [ready, setReady] = React.useState(false)
  const [editing, setEditing] = React.useState<DbRoom | null>(null)

  const loadRooms = React.useCallback(async () => {
    setReady(false)
    const { data, error } = await getSupabaseBrowserClient()
      .from('rooms')
      .select('id, room_number, room_type, floor, status, rate_hourly, rate_daily, rate_weekly, rate_monthly, facilities, note')
      .eq('is_active', true)
      .order('room_number')
    if (error) {
      toast.error(`Gagal memuat kamar: ${error.message}`)
      setRooms([])
    } else {
      setRooms((data ?? []) as DbRoom[])
    }
    setReady(true)
  }, [])

  React.useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadRooms() })
    return () => { active = false }
  }, [loadRooms])

  return (
    <div className="mx-auto max-w-content">
      <PageHeader
        title="Kamar & Tarif"
        subtitle="Data 9 kamar tersimpan di Supabase. Jenis, lantai, fasilitas, catatan, dan seluruh tarif dapat diubah kapan saja."
      />
      <div className="mb-3 flex justify-end">
        <Button variant="outline" size="sm" onClick={() => void loadRooms()}><RefreshCw /> Muat ulang</Button>
      </div>
      <div className="rounded-2xl border bg-card shadow-sm">
        {!ready ? (
          <div className="flex flex-col gap-2 p-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : rooms.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Belum ada kamar aktif atau data gagal dimuat.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Kamar</TableHead><TableHead>Tipe</TableHead><TableHead>Status</TableHead>
                {RATE_KEYS.map((k) => <TableHead key={k} className="text-right">{RENTAL_LABELS[k]}</TableHead>)}
                <TableHead className="pr-4 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rooms.map((r) => {
                const rates = toRates(r)
                return <TableRow key={r.id}>
                  <TableCell className="pl-4"><span className="text-base font-extrabold">{r.room_number}</span><span className="ml-2 text-xs text-muted-foreground">Lt. {r.floor}</span></TableCell>
                  <TableCell className="font-medium">{r.room_type}</TableCell>
                  <TableCell><span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold', ROOM_STATUS[r.status].chip)}><span className={cn('size-2 rounded-full', ROOM_STATUS[r.status].dot)} />{ROOM_STATUS[r.status].label}</span></TableCell>
                  {RATE_KEYS.map((k) => <TableCell key={k} className="text-right tabular-nums">{formatIDR(rates[k])}</TableCell>)}
                  <TableCell className="pr-4 text-right"><Button size="sm" variant="outline" onClick={() => setEditing(r)}><Pencil /> Ubah Detail</Button></TableCell>
                </TableRow>
              })}
            </TableBody>
          </Table>
        )}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Perubahan tarif hanya berlaku untuk booking baru. Booking yang sudah tercatat tetap memakai tarif saat transaksi dibuat.</p>
      <RoomEditDialog key={editing?.id ?? 'closed'} room={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await loadRooms(); await refresh() }} />
    </div>
  )
}

function RoomEditDialog({ room, onClose, onSaved }: { room: DbRoom | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [number, setNumber] = React.useState(room?.room_number ?? '')
  const [type, setType] = React.useState<RoomType>(room?.room_type ?? 'REGULER')
  const [floor, setFloor] = React.useState(String(room?.floor ?? 1))
  const [facilities, setFacilities] = React.useState((room?.facilities ?? []).join(', '))
  const [note, setNote] = React.useState(room?.note ?? '')
  const [rates, setRates] = React.useState<Record<RentalType, string>>(() => {
    const initial = room ? toRates(room) : { hourly: 0, daily: 0, weekly: 0, monthly: 0 }
    return { hourly: String(initial.hourly), daily: String(initial.daily), weekly: String(initial.weekly), monthly: String(initial.monthly) }
  })
  const [saving, setSaving] = React.useState(false)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!room) return
    const parsed = { hourly: Number(rates.hourly), daily: Number(rates.daily), weekly: Number(rates.weekly), monthly: Number(rates.monthly) }
    if (!number.trim() || !Number.isInteger(Number(floor)) || Number(floor) < 1 || Object.values(parsed).some((v) => !Number.isFinite(v) || v <= 0)) {
      toast.error('Nomor kamar, lantai, dan semua tarif wajib diisi dengan benar.')
      return
    }
    if (!(parsed.hourly < parsed.daily && parsed.daily < parsed.weekly && parsed.weekly < parsed.monthly)) {
      toast.error('Urutan tarif harus per jam < harian < mingguan < bulanan.')
      return
    }
    setSaving(true)
    const updates = buildRoomUpdate({
      originalRoomNumber: room.room_number,
      roomNumber: number,
      roomType: type,
      floor: Number(floor),
      facilities: facilities.split(',').map((v) => v.trim()).filter(Boolean),
      note: note.trim() || null,
      rates: parsed,
    })
    const { data, error } = await getSupabaseBrowserClient()
      .from('rooms')
      .update(updates)
      .eq('id', room.id)
      .select('id')
      .maybeSingle()
    setSaving(false)
    if (error) {
      toast.error(error.code === '23505'
        ? 'Nomor kamar sudah digunakan oleh kamar lain. Periksa kembali nomor kamar.'
        : `Gagal menyimpan: ${error.message}`)
      return
    }
    if (!data) {
      toast.error('Kamar tidak ditemukan atau perubahan tidak dapat disimpan. Muat ulang data kamar lalu coba lagi.')
      return
    }
    toast.success(`Detail kamar ${number.trim()} berhasil disimpan`)
    await onSaved()
  }

  return <Dialog open={!!room} onOpenChange={(open) => !open && onClose()}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader><DialogTitle>Ubah Detail Kamar {room?.room_number}</DialogTitle><DialogDescription>Perubahan langsung disimpan ke database RADEN KOST.</DialogDescription></DialogHeader>
      {room && <form onSubmit={save} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5"><Label>Nomor kamar</Label><Input value={number} onChange={(e) => setNumber(e.target.value)} /></div>
          <div className="flex flex-col gap-1.5"><Label>Lantai</Label><Input type="number" min="1" value={floor} onChange={(e) => setFloor(e.target.value)} /></div>
          <div className="col-span-2 flex flex-col gap-1.5"><Label>Jenis kamar</Label><Select value={type} onValueChange={(v) => setType(v as RoomType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ROOM_TYPES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
        </div>
        <RoomPhotoManager roomId={room.id} />
        <div className="flex flex-col gap-1.5"><Label>Fasilitas (pisahkan dengan koma)</Label><Textarea rows={3} value={facilities} onChange={(e) => setFacilities(e.target.value)} placeholder="AC, Kasur queen, Wi-Fi, Kamar mandi dalam" /></div>
        <div className="flex flex-col gap-1.5"><Label>Catatan kamar</Label><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan tambahan (opsional)" /></div>
        <div><Label className="mb-2 block">Harga sewa (Rp)</Label><div className="grid grid-cols-2 gap-3">
          {RATE_KEYS.map((k) => <div key={k} className="flex flex-col gap-1.5"><Label htmlFor={`rate-${k}`}>{RENTAL_LABELS[k]}</Label><Input id={`rate-${k}`} inputMode="numeric" value={rates[k]} onChange={(e) => setRates((v) => ({ ...v, [k]: e.target.value.replace(/\D/g, '') }))} /><span className="text-[11px] text-muted-foreground">{formatIDR(Number(rates[k] || 0))}</span></div>)}
        </div></div>
        <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Batal</Button><Button type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan Perubahan'}</Button></DialogFooter>
      </form>}
    </DialogContent>
  </Dialog>
}
