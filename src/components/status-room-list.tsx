import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePms } from '@/lib/pms-store'
import { ROOM_STATUS } from '@/lib/room-status'
import type { Room, RoomStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Card list of rooms with one-tap status transitions (housekeeping & maintenance). */
export function StatusRoomList({
  rooms,
  actions,
  empty,
}: {
  rooms: Room[]
  actions: (room: Room) => { to: RoomStatus; label: string; primary?: boolean }[]
  empty: string
}) {
  const { ready, setRoomStatus, openRoom } = usePms()
  if (!ready)
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    )
  if (rooms.length === 0)
    return <p className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">{empty}</p>
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {rooms.map((r) => {
        const s = ROOM_STATUS[r.status]
        const Icon = s.icon
        return (
          <div key={r.id} className={cn('overflow-hidden rounded-2xl border-2 bg-card', s.card)}>
            <button type="button" onClick={() => openRoom(r.id)} className={cn('flex w-full items-center justify-between px-4 py-2 text-left', s.band)}>
              <span className="text-2xl font-extrabold">{r.number}</span>
              <span className="flex items-center gap-1 text-xs font-semibold uppercase">
                <Icon className="size-4" /> {s.label}
              </span>
            </button>
            <div className="p-4">
              <div className="text-sm font-semibold text-[#0f1b3d]">
                {r.type} · Lantai {r.floor}
              </div>
              {r.note && <div className="text-xs text-muted-foreground">{r.note}</div>}
              <div className="mt-3 flex flex-wrap gap-2">
                {actions(r).map((a) => (
                  <Button
                    key={a.to}
                    size="sm"
                    variant={a.primary ? 'default' : 'outline'}
                    onClick={() => {
                      void setRoomStatus(r.id, a.to).then((res) => {
                        if (res.ok) toast.success(`Kamar ${r.number}: ${ROOM_STATUS[a.to].label}`)
                        else toast.error(res.error)
                      })
                    }}
                  >
                    {a.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
