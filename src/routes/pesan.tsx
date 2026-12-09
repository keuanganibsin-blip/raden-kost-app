import * as React from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, CheckCircle2, Clock3, Images, RefreshCw } from 'lucide-react'

import { BrandLogo } from '@/components/brand-logo'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { getSupabaseBrowserClient } from '@/lib/supabase'
import { formatIDR } from '@/lib/format'
import type { RentalType } from '@/lib/types'

export const Route = createFileRoute('/pesan')({
  head: () => ({
    meta: [
      { title: 'Booking Online — RADEN KOST' },
      { name: 'description', content: 'Lihat pilihan kamar dan ajukan pemesanan RADEN KOST secara online.' },
    ],
  }),
  component: PublicBookingPage,
})

type PublicRoom = {
  room_id: string
  room_number: string
  room_type: string
  floor: number
  facilities: string[]
  rate_hourly: number
  rate_daily: number
  rate_weekly: number
  rate_monthly: number
  is_available: boolean
}

type SubmitResult = {
  booking_code: string
  check_out: string
  rate: number
  total: number
  status: string
}

const RENTAL_OPTIONS: { value: RentalType; label: string; unit: string }[] = [
  { value: 'hourly', label: 'Per Jam', unit: 'jam' },
  { value: 'daily', label: 'Harian', unit: 'hari' },
  { value: 'weekly', label: 'Mingguan', unit: 'minggu' },
  { value: 'monthly', label: 'Bulanan', unit: 'bulan' },
]

function toWibIso(value: string) {
  return new Date(`${value}:00+07:00`).toISOString()
}

function calculateCheckOut(checkIn: string, type: RentalType, duration: number) {
  const start = new Date(toWibIso(checkIn))
  if (type === 'hourly') return new Date(start.getTime() + duration * 60 * 60 * 1000).toISOString()
  if (type === 'daily') return new Date(start.getTime() + duration * 24 * 60 * 60 * 1000).toISOString()
  if (type === 'weekly') return new Date(start.getTime() + duration * 7 * 24 * 60 * 60 * 1000).toISOString()
  const jakartaWallTime = new Date(start.getTime() + 7 * 60 * 60 * 1000)
  const targetYear = jakartaWallTime.getUTCFullYear()
  const targetMonth = jakartaWallTime.getUTCMonth() + duration
  const targetDay = jakartaWallTime.getUTCDate()
  const targetLastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate()
  const target = new Date(Date.UTC(
    targetYear,
    targetMonth,
    Math.min(targetDay, targetLastDay),
    jakartaWallTime.getUTCHours(),
    jakartaWallTime.getUTCMinutes(),
    jakartaWallTime.getUTCSeconds(),
  ))
  return new Date(target.getTime() - 7 * 60 * 60 * 1000).toISOString()
}

function PublicBookingPage() {
  const [rooms, setRooms] = React.useState<PublicRoom[]>([])
  const [roomPhotos, setRoomPhotos] = React.useState<Record<string, string[]>>({})
  const [photoGallery, setPhotoGallery] = React.useState<{ roomNumber: string; photos: string[]; index: number } | null>(null)
  const [loadingRooms, setLoadingRooms] = React.useState(true)
  const [roomError, setRoomError] = React.useState('')
  const [checkIn, setCheckIn] = React.useState('')
  const [rentalType, setRentalType] = React.useState<RentalType>('daily')
  const [duration, setDuration] = React.useState(1)
  const [selectedRoomId, setSelectedRoomId] = React.useState('')
  const [guestName, setGuestName] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
  const [submitError, setSubmitError] = React.useState('')
  const [confirmation, setConfirmation] = React.useState<SubmitResult | null>(null)

  const checkOut = React.useMemo(
    () => checkIn && duration > 0 ? calculateCheckOut(checkIn, rentalType, duration) : '',
    [checkIn, rentalType, duration],
  )
  const selectedRoom = rooms.find((room) => room.room_id === selectedRoomId)
  const selectedRate = selectedRoom ? Number(selectedRoom[`rate_${rentalType}` as keyof PublicRoom]) : 0

  const loadRooms = React.useCallback(async () => {
    setLoadingRooms(true)
    setRoomError('')
    try {
      const client = getSupabaseBrowserClient()
      const { data, error } = await client.rpc('get_public_room_catalog', {
        p_check_in: checkIn ? toWibIso(checkIn) : null,
        p_check_out: checkOut || null,
      })
      if (error) throw error
      setRooms((data ?? []) as PublicRoom[])
      const { data: photoRows, error: photoError } = await client.from('room_images').select('room_id, storage_path').order('sort_order').order('created_at')
      if (photoError) throw photoError
      const photos: Record<string, string[]> = {}
      for (const photo of photoRows ?? []) {
        const { data: publicFile } = client.storage.from('room-photos').getPublicUrl(photo.storage_path)
        ;(photos[photo.room_id] ??= []).push(publicFile.publicUrl)
      }
      setRoomPhotos(photos)
      if (selectedRoomId && !(data ?? []).some((room: PublicRoom) => room.room_id === selectedRoomId && room.is_available)) {
        setSelectedRoomId('')
      }
    } catch (cause) {
      setRoomError(cause instanceof Error ? cause.message : 'Daftar kamar gagal dimuat.')
    } finally {
      setLoadingRooms(false)
    }
  }, [checkIn, checkOut, selectedRoomId])

  React.useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadRooms() })
    return () => { active = false }
  }, [loadRooms])

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedRoom || !checkIn) return
    if (rentalType === 'hourly' && duration < 2) {
      setSubmitError('Minimal booking per jam adalah 2 jam.')
      return
    }
    setSubmitting(true)
    setSubmitError('')
    try {
      const client = getSupabaseBrowserClient()
      const { data, error } = await client.rpc('submit_public_booking_request', {
        p_room_id: selectedRoom.room_id,
        p_guest_name: guestName.trim(),
        p_phone: phone.trim(),
        p_check_in: toWibIso(checkIn),
        p_rental_type: rentalType,
        p_duration: duration,
        p_notes: notes.trim() || null,
      })
      if (error) throw error
      const result = (data as SubmitResult[] | null)?.[0]
      if (!result) throw new Error('Kode booking tidak berhasil dibuat. Silakan coba kembali.')
      setConfirmation(result)
      setSelectedRoomId('')
      setGuestName('')
      setPhone('')
      setNotes('')
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : 'Pengajuan booking gagal dikirim.')
      void loadRooms()
    } finally {
      setSubmitting(false)
    }
  }

  const groupedRooms = rooms.reduce<Record<string, PublicRoom[]>>((groups, room) => {
    ;(groups[room.room_type] ??= []).push(room)
    return groups
  }, {})

  return (
    <main className="public-page min-h-screen bg-background text-foreground">
      <header className="border-b border-[#e5e9f1] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <BrandLogo />
          <Link to="/cek-booking" className="text-sm font-semibold text-[#1b3a8c] hover:underline">Cek Booking</Link>
        </div>
      </header>

      <section className="bg-[#0f1b3d] text-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-[1.2fr_0.8fr] md:items-center md:py-16">
          <div>
            <p className="mb-3 text-xs font-bold tracking-[0.22em] text-[#e0b34a]">BOOKING ONLINE</p>
            <h1 className="max-w-xl text-3xl font-extrabold leading-tight sm:text-5xl">Temukan kamar yang tepat untuk Anda.</h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-white/75 sm:text-base">Lihat jenis kamar, pilih nomor kamar, dan ajukan pemesanan langsung dari website RADEN KOST.</p>
            <div className="mt-6 flex flex-wrap gap-3 text-xs font-semibold text-white/80">
              <span className="rounded-full border border-white/20 px-3 py-2">Per Jam</span>
              <span className="rounded-full border border-white/20 px-3 py-2">Harian</span>
              <span className="rounded-full border border-white/20 px-3 py-2">Mingguan</span>
              <span className="rounded-full border border-white/20 px-3 py-2">Bulanan</span>
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <BedDouble className="size-9 text-[#e0b34a]" />
            <h2 className="mt-4 text-xl font-bold">Pemesanan mudah dan transparan</h2>
            <p className="mt-2 text-sm leading-6 text-white/70">Pengajuan Anda akan diperiksa Admin/Owner. Kamar baru resmi dipesan setelah disetujui.</p>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_360px] lg:py-10">
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-extrabold">Pilih jadwal menginap</h2>
            <p className="mt-1 text-sm text-slate-500">Tentukan waktu check-in dan durasi untuk memeriksa ketersediaan kamar.</p>
          </div>
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
            <label className="text-sm font-semibold">Tanggal & jam check-in
              <Input className="mt-2" type="datetime-local" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} required />
            </label>
            <label className="text-sm font-semibold">Jenis sewa
              <select className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={rentalType} onChange={(event) => {
                  const nextType = event.target.value as RentalType
                  setRentalType(nextType)
                  if (nextType === 'hourly') setDuration((current) => Math.max(2, current))
                }}>
                {RENTAL_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold">Durasi ({RENTAL_OPTIONS.find((option) => option.value === rentalType)?.unit})
              <Input className="mt-2" type="number" min={rentalType === 'hourly' ? 2 : 1} max={90} value={duration} onChange={(event) => setDuration(Math.max(rentalType === 'hourly' ? 2 : 1, Math.min(90, Number(event.target.value) || (rentalType === 'hourly' ? 2 : 1))))} />
            </label>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold">Pilih nomor kamar</h2>
              <p className="mt-1 text-sm text-slate-500">Harga dan status diperbarui dari sistem RADEN KOST.</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadRooms()} disabled={loadingRooms}><RefreshCw className={loadingRooms ? 'animate-spin' : ''} /> Perbarui</Button>
          </div>

          {!checkIn ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500"><CalendarDays className="mx-auto mb-3 size-8" />Pilih tanggal dan jam check-in untuk melihat kamar yang tersedia.</div>
          ) : loadingRooms ? (
            <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">Memeriksa ketersediaan kamar...</div>
          ) : roomError ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{roomError}</div>
          ) : Object.keys(groupedRooms).length === 0 ? (
            <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">Belum ada kamar yang dapat ditampilkan.</div>
          ) : (
            <div className="space-y-4">
              {Object.entries(groupedRooms).map(([type, items]) => (
                <section key={type} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">{type}</h3><span className="text-xs text-slate-500">{items.filter((room) => room.is_available).length} tersedia</span></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {items.map((room) => {
                      const rate = Number(room[`rate_${rentalType}` as keyof PublicRoom])
                      const photos = roomPhotos[room.room_id] ?? []
                      return (
                        <article key={room.room_id} className={`overflow-hidden rounded-xl border transition ${selectedRoomId === room.room_id ? 'border-[#1b3a8c] bg-blue-50 ring-2 ring-[#1b3a8c]/15' : 'border-slate-200'} ${!room.is_available ? 'bg-slate-50 opacity-60' : 'hover:border-[#1b3a8c]'}`}>
                          {photos.length > 0 ? (
                            <button type="button" className="group relative block w-full" onClick={() => setPhotoGallery({ roomNumber: room.room_number, photos, index: 0 })} aria-label={`Lihat ${photos.length} foto Kamar ${room.room_number}`}>
                              <img src={photos[0]} alt={`Foto kamar ${room.room_number}`} className="aspect-[16/9] w-full object-cover transition group-hover:scale-[1.02]" />
                              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1.5 text-[11px] font-semibold text-white"><Images className="size-3.5" /> {photos.length} foto · Lihat galeri</span>
                            </button>
                          ) : <div className="flex aspect-[16/9] items-center justify-center bg-slate-100 text-xs text-slate-400">Foto kamar belum tersedia</div>}
                          <button type="button" disabled={!room.is_available} onClick={() => setSelectedRoomId(room.room_id)} className="block w-full p-4 text-left disabled:cursor-not-allowed">
                            <div className="flex items-center justify-between"><span className="font-bold">Kamar {room.room_number}</span><span className={`rounded-full px-2 py-1 text-[11px] font-bold ${room.is_available ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{room.is_available ? 'Tersedia' : 'Tidak tersedia'}</span></div>
                            <p className="mt-2 text-lg font-extrabold text-[#1b3a8c]">{formatIDR(rate)} <span className="text-xs font-medium text-slate-500">/ {RENTAL_OPTIONS.find((option) => option.value === rentalType)?.unit}</span></p>
                            <p className="mt-2 text-xs text-slate-500">Lantai {room.floor}</p>
                            <div className="mt-2 flex flex-wrap gap-1">{(room.facilities ?? []).map((facility) => <span key={facility} className="rounded bg-slate-100 px-2 py-1 text-[10px] text-slate-600">{facility}</span>)}</div>
                          </button>
                        </article>
                      )
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-5">
          {confirmation ? (
            <div className="text-center">
              <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
              <h2 className="mt-3 text-xl font-extrabold">Pengajuan terkirim!</h2>
              <p className="mt-2 text-sm text-slate-600">Simpan kode booking berikut. Admin/Owner akan memeriksa pengajuan Anda.</p>
              <div className="mt-4 rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">KODE BOOKING</p><p className="mt-1 break-all font-mono text-xl font-extrabold text-[#1b3a8c]">{confirmation.booking_code}</p></div>
              <p className="mt-3 text-sm font-semibold text-amber-700">Menunggu Persetujuan</p>
              <Button className="mt-4 w-full" onClick={() => { void navigator.clipboard?.writeText(confirmation.booking_code) }}>Salin Kode Booking</Button>
              <Link to="/cek-booking" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#1b3a8c] hover:underline">Cek status pengajuan <ArrowRight className="size-4" /></Link>
              <p className="mt-3 text-xs text-slate-500">Pemberitahuan WhatsApp akan dikirim Admin setelah pengajuan diperiksa.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div><h2 className="text-lg font-extrabold">Detail pengajuan</h2><p className="mt-1 text-xs text-slate-500">Pilih kamar terlebih dahulu, lalu lengkapi data berikut.</p></div>
              <div className="rounded-xl bg-slate-50 p-3 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Kamar</span><strong>{selectedRoom ? `Kamar ${selectedRoom.room_number} · ${selectedRoom.room_type}` : 'Belum dipilih'}</strong></div>
                <div className="mt-2 flex justify-between"><span className="text-slate-500">Estimasi harga</span><strong>{selectedRoom ? formatIDR(selectedRate * duration) : '—'}</strong></div>
                {checkOut && <div className="mt-2 flex items-center gap-1 text-xs text-slate-500"><Clock3 className="size-3" /> Check-out: {new Date(checkOut).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB</div>}
              </div>
              <label className="block text-sm font-semibold">Nama lengkap<Input className="mt-1.5" value={guestName} onChange={(event) => setGuestName(event.target.value)} minLength={2} maxLength={100} required /></label>
              <label className="block text-sm font-semibold">Nomor WhatsApp<Input className="mt-1.5" value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" placeholder="08xxxxxxxxxx" minLength={8} maxLength={20} required /></label>
              <label className="block text-sm font-semibold">Catatan (opsional)<textarea className="mt-1.5 min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} /></label>
              {submitError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{submitError}</p>}
              <Button type="submit" className="w-full" disabled={!selectedRoom || !checkIn || submitting}>{submitting ? 'Mengirim...' : 'Ajukan Booking'} <ArrowRight /></Button>
              <p className="text-[11px] leading-5 text-slate-500">Pengajuan belum menjadi reservasi resmi sampai disetujui Admin/Owner RADEN KOST.</p>
            </form>
          )}
        </aside>
      </div>
      <Dialog open={photoGallery !== null} onOpenChange={(open) => { if (!open) setPhotoGallery(null) }}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-4xl border-0 bg-[#101828] p-3 text-white sm:p-5">
          <DialogTitle className="pr-10 text-base font-bold text-white">Galeri Foto Kamar {photoGallery?.roomNumber}</DialogTitle>
          <DialogDescription className="text-xs text-white/65">{photoGallery ? `Foto ${photoGallery.index + 1} dari ${photoGallery.photos.length} · Geser melalui tombol atau pilih thumbnail.` : 'Galeri foto kamar'}</DialogDescription>
          {photoGallery && (
            <>
              <div className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-lg bg-black sm:min-h-[min(65vh,620px)]">
                <img src={photoGallery.photos[photoGallery.index]} alt={`Foto ${photoGallery.index + 1} Kamar ${photoGallery.roomNumber}`} className="max-h-[min(65vh,620px)] w-full object-contain" />
                {photoGallery.photos.length > 1 && <>
                  <button type="button" onClick={() => setPhotoGallery((current) => current ? { ...current, index: (current.index - 1 + current.photos.length) % current.photos.length } : current)} className="absolute left-2 flex size-10 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/85" aria-label="Foto sebelumnya"><ArrowLeft className="size-5" /></button>
                  <button type="button" onClick={() => setPhotoGallery((current) => current ? { ...current, index: (current.index + 1) % current.photos.length } : current)} className="absolute right-2 flex size-10 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/85" aria-label="Foto berikutnya"><ArrowRight className="size-5" /></button>
                </>}
              </div>
              {photoGallery.photos.length > 1 && <div className="flex gap-2 overflow-x-auto pb-1">
                {photoGallery.photos.map((photo, index) => <button key={photo} type="button" onClick={() => setPhotoGallery((current) => current ? { ...current, index } : current)} className={`shrink-0 overflow-hidden rounded-md border-2 ${photoGallery.index === index ? 'border-[#e0b34a]' : 'border-transparent opacity-65 hover:opacity-100'}`} aria-label={`Tampilkan foto ${index + 1}`}>
                  <img src={photo} alt={`Thumbnail foto ${index + 1}`} className="size-16 object-cover sm:size-20" />
                </button>)}
              </div>}
            </>
          )}
        </DialogContent>
      </Dialog>
      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500">© {new Date().getFullYear()} RADEN KOST · <Link to="/cek-booking" className="font-semibold text-[#1b3a8c] hover:underline">Cek booking</Link></footer>
    </main>
  )
}
