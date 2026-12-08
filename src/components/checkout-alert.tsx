import { toast } from 'sonner'
import { AlarmClock, Eye, LogOut } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { formatIDR, formatTime } from '@/lib/format'
import { usePms } from '@/lib/pms-store'

/** In-app 5-minute check-out reminder with alarm (sound is played by the store). */
export function CheckoutAlertDialog() {
  const { activeAlert, dismissAlert, bookings, roomById, openRoom, checkOut, paidAmount } = usePms()
  const booking = activeAlert ? bookings.find((b) => b.id === activeAlert.bookingId) : undefined
  const room = activeAlert ? roomById(activeAlert.roomId) : undefined
  const open = !!(activeAlert && booking && room)
  const remaining = booking ? Math.max(booking.total - paidAmount(booking.id), 0) : 0

  return (
    <Dialog open={open} onOpenChange={(o) => !o && activeAlert && dismissAlert(activeAlert.id)}>
      <DialogContent className="overflow-hidden border-rose-300 p-0 sm:max-w-md" role="alertdialog">
        {open && (
          <>
            <div className="flex items-center gap-3 bg-rose-600 px-5 py-4 text-white">
              <span className="alert-pulse grid size-11 shrink-0 place-items-center rounded-full bg-white/15">
                <AlarmClock className="size-6" />
              </span>
              <div>
                <DialogTitle className="text-sm font-extrabold tracking-wide">RADEN KOST CHECK-OUT REMINDER</DialogTitle>
                <DialogDescription className="text-xs text-white/85">Tinggal 5 menit lagi.</DialogDescription>
              </div>
            </div>
            <div className="px-5 pt-1 pb-5">
              <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <span className="text-muted-foreground">Kamar</span>
                <span className="text-2xl font-extrabold">{room!.number}</span>
                <span className="text-muted-foreground">Tamu</span>
                <span className="font-semibold">{booking!.guestName}</span>
                <span className="text-muted-foreground">Jadwal check-out</span>
                <span className="font-semibold">{formatTime(booking!.checkOut)} WIB</span>
                {remaining > 0 && (
                  <>
                    <span className="text-muted-foreground">Sisa tagihan</span>
                    <span className="font-semibold text-rose-700">{formatIDR(remaining)}</span>
                  </>
                )}
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    dismissAlert(activeAlert!.id)
                    openRoom(room!.id)
                  }}
                >
                  <Eye /> Lihat Detail Booking
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    void checkOut(booking!.id).then((r) => {
                      if (r.ok) {
                        toast.success(`${booking!.guestName} sudah check-out dari kamar ${room!.number}`)
                      } else {
                        toast.error(r.error)
                        dismissAlert(activeAlert!.id)
                        openRoom(room!.id)
                      }
                    })
                  }}
                >
                  <LogOut /> Check-out Sekarang
                </Button>
              </div>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">
                Perpanjang sewa dari detail booking — pengingat akan dijadwalkan ulang otomatis.
              </p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
