import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Check, MessageCircle, RefreshCw, X } from 'lucide-react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth'
import { getSupabaseBrowserClient } from '@/lib/supabase'
import { formatDateTime, formatIDR } from '@/lib/format'
import { RENTAL_LABELS } from '@/lib/pricing'
import { usePms } from '@/lib/pms-store'

export const Route = createFileRoute('/pengajuan-online')({
  head: () => ({ meta: [{ title: 'Pengajuan Online — RADEN KOST' }] }),
  component: OnlineRequestsPage,
})

type OnlineRequest = {
  id: string
  booking_code: string
  guest_name: string
  phone: string
  room_id: string
  check_in: string
  check_out: string
  rental_type: 'hourly' | 'daily' | 'weekly' | 'monthly'
  duration: number
  rate: number
  total: number
  notes: string | null
  status: 'pending_approval' | 'approved' | 'rejected' | 'cancelled'
  created_at: string
  rooms: { room_number: string; room_type: string } | null
}

function whatsappUrl(phone: string, message: string) {
  const rawDigits = phone.replace(/\D/g, '')
  const digits = rawDigits.startsWith('62') ? rawDigits : rawDigits.startsWith('0') ? `62${rawDigits.slice(1)}` : `62${rawDigits}`
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

function OnlineRequestsPage() {
  const { profile } = useAuth()
  const { refresh: refreshPms } = usePms()
  const [requests, setRequests] = React.useState<OnlineRequest[]>([])
  const [loading, setLoading] = React.useState(true)
  const [busyId, setBusyId] = React.useState('')
  const [whatsapp, setWhatsapp] = React.useState<{ url: string; label: string } | null>(null)
  const canReview = profile?.role === 'owner' || profile?.role === 'admin'

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await getSupabaseBrowserClient()
        .from('public_booking_requests')
        .select('id, booking_code, guest_name, phone, room_id, check_in, check_out, rental_type, duration, rate, total, notes, status, created_at, rooms(room_number, room_type)')
        .order('created_at', { ascending: false })
      if (error) throw error
      setRequests((data ?? []) as unknown as OnlineRequest[])
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Pengajuan online gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void load() })
    return () => { active = false }
  }, [load])

  const approve = async (request: OnlineRequest) => {
    setBusyId(request.id)
    setWhatsapp(null)
    try {
      const { error } = await getSupabaseBrowserClient().rpc('approve_public_booking_request', { p_request_id: request.id })
      if (error) throw error
      toast.success(`Booking ${request.booking_code} disetujui dan masuk ke Reservasi.`)
      setWhatsapp({
        url: whatsappUrl(request.phone, `Halo ${request.guest_name}, pengajuan booking RADEN KOST Anda telah DISETUJUI.\n\nKode booking: ${request.booking_code}\nKamar: ${request.rooms?.room_number ?? '-'}\nCheck-in: ${formatDateTime(request.check_in)} WIB\nCheck-out: ${formatDateTime(request.check_out)} WIB\nTotal: ${formatIDR(Number(request.total))}\n\nTerima kasih telah memilih RADEN KOST.`),
        label: 'Kirim konfirmasi persetujuan via WhatsApp',
      })
      await Promise.all([load(), refreshPms()])
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Pengajuan gagal disetujui.')
      await load()
    } finally {
      setBusyId('')
    }
  }

  const reject = async (request: OnlineRequest) => {
    setBusyId(request.id)
    setWhatsapp(null)
    try {
      const { error } = await getSupabaseBrowserClient().rpc('reject_public_booking_request', { p_request_id: request.id })
      if (error) throw error
      toast.success(`Pengajuan ${request.booking_code} ditolak.`)
      setWhatsapp({
        url: whatsappUrl(request.phone, `Halo ${request.guest_name}, mohon maaf, pengajuan booking RADEN KOST dengan kode ${request.booking_code} belum dapat kami setujui. Silakan hubungi Admin RADEN KOST untuk informasi lebih lanjut. Terima kasih.`),
        label: 'Kirim pemberitahuan penolakan via WhatsApp',
      })
      await load()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Pengajuan gagal ditolak.')
      await load()
    } finally {
      setBusyId('')
    }
  }

  const pending = requests.filter((request) => request.status === 'pending_approval')

  return (
    <div className="mx-auto max-w-content">
      <PageHeader
        title="Pengajuan Online"
        subtitle="Periksa permintaan booking dari website publik RADEN KOST sebelum mengubahnya menjadi reservasi resmi."
        actions={<Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className={loading ? 'animate-spin' : ''} /> Perbarui</Button>}
      />

      {whatsapp && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-emerald-900">Status sudah diperbarui. Kirim informasi kepada tamu melalui WhatsApp.</p>
          <a href={whatsapp.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"><MessageCircle className="size-4" />{whatsapp.label}</a>
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Menunggu persetujuan</p><p className="mt-1 text-2xl font-extrabold">{pending.length}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Disetujui</p><p className="mt-1 text-2xl font-extrabold">{requests.filter((request) => request.status === 'approved').length}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Ditolak</p><p className="mt-1 text-2xl font-extrabold">{requests.filter((request) => request.status === 'rejected').length}</p></div>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-44 rounded-2xl" />)}</div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border bg-card p-10 text-center"><h2 className="font-bold">Belum ada pengajuan online</h2><p className="mt-1 text-sm text-muted-foreground">Permintaan dari website publik akan muncul di halaman ini.</p></div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <article key={request.id} className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-mono text-xs font-bold text-[#1b3a8c]">{request.booking_code}</p><h2 className="mt-1 text-lg font-extrabold">{request.guest_name}</h2><p className="text-sm text-muted-foreground">{request.phone}</p></div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${request.status === 'pending_approval' ? 'bg-amber-100 text-amber-800' : request.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>{request.status === 'pending_approval' ? 'Menunggu Persetujuan' : request.status === 'approved' ? 'Disetujui' : request.status === 'rejected' ? 'Ditolak' : 'Dibatalkan'}</span>
              </div>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div><p className="text-xs text-muted-foreground">Kamar</p><p className="font-semibold">{request.rooms?.room_number ?? '-'} · {request.rooms?.room_type ?? '-'}</p></div>
                <div><p className="text-xs text-muted-foreground">Jenis sewa</p><p className="font-semibold">{RENTAL_LABELS[request.rental_type]} · {request.duration}</p></div>
                <div><p className="text-xs text-muted-foreground">Check-in</p><p className="font-semibold">{formatDateTime(request.check_in)} WIB</p></div>
                <div><p className="text-xs text-muted-foreground">Check-out</p><p className="font-semibold">{formatDateTime(request.check_out)} WIB</p></div>
              </div>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t pt-3">
                <div><p className="text-xs text-muted-foreground">Estimasi total</p><p className="text-lg font-extrabold">{formatIDR(Number(request.total))}</p>{request.notes && <p className="mt-1 max-w-xl text-xs text-muted-foreground">Catatan: {request.notes}</p>}</div>
                {request.status === 'pending_approval' && canReview && (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => void reject(request)} disabled={busyId === request.id}><X /> Tolak</Button>
                    <Button size="sm" onClick={() => void approve(request)} disabled={busyId === request.id}>{busyId === request.id ? 'Memproses...' : <><Check /> Setujui</>}</Button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {!canReview && <p className="mt-4 text-xs text-muted-foreground">Akun Anda dapat melihat pengajuan, tetapi hanya Owner/Admin yang dapat menyetujui atau menolak.</p>}
    </div>
  )
}
