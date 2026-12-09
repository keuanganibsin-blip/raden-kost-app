import * as React from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, CheckCircle2, Clock3, Search } from 'lucide-react'

import { BrandLogo } from '@/components/brand-logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getSupabaseBrowserClient } from '@/lib/supabase'
import { formatIDR } from '@/lib/format'

export const Route = createFileRoute('/cek-booking')({
  head: () => ({
    meta: [
      { title: 'Cek Booking — RADEN KOST' },
      { name: 'description', content: 'Periksa status pengajuan booking RADEN KOST menggunakan kode booking dan empat digit nomor WhatsApp.' },
    ],
  }),
  component: CheckBookingPage,
})

type BookingStatusResult = {
  booking_code: string
  status: 'pending_approval' | 'approved' | 'rejected' | 'cancelled'
  room_number: string
  check_in: string
  check_out: string
  rental_type: string
  duration: number
  total: number
  created_at: string
}

const STATUS: Record<BookingStatusResult['status'], { label: string; description: string; tone: string }> = {
  pending_approval: { label: 'Menunggu Persetujuan', description: 'Admin/Owner sedang memeriksa pengajuan Anda.', tone: 'bg-amber-100 text-amber-800' },
  approved: { label: 'Disetujui', description: 'Pengajuan Anda telah disetujui. Silakan hubungi Admin jika memerlukan informasi lanjutan.', tone: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'Belum dapat disetujui', description: 'Pengajuan belum dapat disetujui. Silakan hubungi Admin RADEN KOST.', tone: 'bg-rose-100 text-rose-800' },
  cancelled: { label: 'Dibatalkan', description: 'Pengajuan ini telah dibatalkan.', tone: 'bg-slate-100 text-slate-700' },
}

function wib(value: string) {
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB'
}

function CheckBookingPage() {
  const [code, setCode] = React.useState('')
  const [last4, setLast4] = React.useState('')
  const [result, setResult] = React.useState<BookingStatusResult | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')

  const checkStatus = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const client = getSupabaseBrowserClient()
      const { data, error: rpcError } = await client.rpc('get_public_booking_status', {
        p_booking_code: code.trim().toUpperCase(),
        p_phone_last4: last4,
      })
      if (rpcError) throw rpcError
      const found = (data as BookingStatusResult[] | null)?.[0]
      if (!found) throw new Error('Data tidak ditemukan. Periksa kembali kode booking dan empat digit terakhir nomor WhatsApp.')
      setResult(found)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Status booking gagal diperiksa.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#15213e]">
      <header className="border-b border-[#e5e9f1] bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <BrandLogo />
          <Link to="/pesan" className="text-sm font-semibold text-[#1b3a8c] hover:underline">Booking kamar</Link>
        </div>
      </header>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Link to="/pesan" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#1b3a8c] hover:underline"><ArrowLeft className="size-4" /> Kembali ke booking</Link>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-6"><div className="mb-3 grid size-11 place-items-center rounded-xl bg-blue-50 text-[#1b3a8c]"><Search /></div><h1 className="text-2xl font-extrabold">Cek Status Booking</h1><p className="mt-2 text-sm leading-6 text-slate-500">Masukkan kode booking dan empat digit terakhir nomor WhatsApp yang digunakan saat mengajukan pemesanan.</p></div>
          <form onSubmit={checkStatus} className="space-y-4">
            <label className="block text-sm font-semibold">Kode booking<Input className="mt-1.5 font-mono uppercase" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="RK-261209-XXXXXXXXXXXX" required /></label>
            <label className="block text-sm font-semibold">4 digit terakhir nomor WhatsApp<Input className="mt-1.5" value={last4} onChange={(event) => setLast4(event.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" minLength={4} maxLength={4} placeholder="1234" required /></label>
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
            <Button className="w-full" type="submit" disabled={loading || code.trim().length < 8 || last4.length !== 4}>{loading ? 'Memeriksa...' : 'Periksa Status'} <Search /></Button>
          </form>

          {result && (
            <div className="mt-6 rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-slate-500">KODE BOOKING</p><p className="font-mono font-extrabold">{result.booking_code}</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${STATUS[result.status].tone}`}>{STATUS[result.status].label}</span></div>
              <p className="mt-3 text-sm text-slate-600">{STATUS[result.status].description}</p>
              <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm">
                <div><dt className="text-xs text-slate-500">Nomor kamar</dt><dd className="mt-1 font-bold">{result.room_number}</dd></div>
                <div><dt className="text-xs text-slate-500">Jenis sewa</dt><dd className="mt-1 font-bold">{result.rental_type} · {result.duration}</dd></div>
                <div><dt className="text-xs text-slate-500">Check-in</dt><dd className="mt-1 font-semibold">{wib(result.check_in)}</dd></div>
                <div><dt className="text-xs text-slate-500">Check-out</dt><dd className="mt-1 font-semibold">{wib(result.check_out)}</dd></div>
                <div className="col-span-2"><dt className="text-xs text-slate-500">Estimasi total</dt><dd className="mt-1 text-lg font-extrabold text-[#1b3a8c]">{formatIDR(Number(result.total))}</dd></div>
              </dl>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Clock3 className="size-3.5" /> Terakhir diperbarui saat pemeriksaan dilakukan.</div>
            </div>
          )}
        </section>
        <p className="mt-5 text-center text-xs text-slate-500">© {new Date().getFullYear()} RADEN KOST</p>
      </div>
    </main>
  )
}
