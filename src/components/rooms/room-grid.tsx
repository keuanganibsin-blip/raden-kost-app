import * as React from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { usePms } from '@/lib/pms-store'
import { ROOM_STATUS, ROOM_STATUS_ORDER } from '@/lib/room-status'
import type { RoomStatus, RoomType } from '@/lib/types'
import { RoomCard } from './room-card'
import { RoomStats } from './room-stats'

export type StatusFilter = RoomStatus | 'all' | 'housekeeping'

const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6'

export function RoomLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground" aria-label="Keterangan warna">
      {ROOM_STATUS_ORDER.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className={`size-3 rounded-sm ${ROOM_STATUS[s].dot}`} aria-hidden="true" />
          {ROOM_STATUS[s].label}
        </li>
      ))}
    </ul>
  )
}

export function RoomGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className={GRID}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-32 rounded-xl" />
      ))}
    </div>
  )
}

/** Front-desk room board: statistic cards, filters and the colour-coded grid. */
export function RoomBoard({ showStats = true }: { showStats?: boolean }) {
  const { ready, rooms, now, openRoom, activeBookingForRoom, upcomingForRoom } = usePms()
  const [status, setStatus] = React.useState<StatusFilter>('all')
  const [floor, setFloor] = React.useState<string>('all')
  const [type, setType] = React.useState<RoomType | 'all'>('all')
  const [query, setQuery] = React.useState('')

  const floors = [...new Set(rooms.map((r) => r.floor))].sort()
  const types = [...new Set(rooms.map((r) => r.type))]

  const q = query.trim().toLowerCase()
  const filtered = rooms.filter((r) => {
    if (status === 'housekeeping' ? r.status !== 'dirty' && r.status !== 'cleaning' : status !== 'all' && r.status !== status)
      return false
    if (floor !== 'all' && String(r.floor) !== floor) return false
    if (type !== 'all' && r.type !== type) return false
    if (q) {
      const guest = activeBookingForRoom(r.id)?.guestName.toLowerCase() ?? ''
      if (!r.number.includes(q) && !guest.includes(q)) return false
    }
    return true
  })
  const filtersActive = status !== 'all' || floor !== 'all' || type !== 'all' || q !== ''
  const byFloor = floors
    .map((f) => ({ floor: f, rooms: filtered.filter((r) => r.floor === f) }))
    .filter((g) => g.rooms.length > 0)

  return (
    <div className="flex flex-col gap-5">
      {showStats &&
        (ready ? (
          <RoomStats rooms={rooms} active={status} onSelect={setStatus} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-[76px] rounded-2xl" />
            ))}
          </div>
        ))}

      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3 shadow-sm sm:p-4 lg:flex-row lg:items-center">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="size-4 text-muted-foreground" /> Filter
        </div>
        <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-4">
          <div className="relative col-span-2 md:col-span-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="No. kamar / nama tamu"
              className="pl-9"
              aria-label="Cari kamar atau tamu"
            />
          </div>
          <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
            <SelectTrigger className="w-full" aria-label="Filter status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua status</SelectItem>
              {ROOM_STATUS_ORDER.map((s) => (
                <SelectItem key={s} value={s}>
                  {ROOM_STATUS[s].label}
                </SelectItem>
              ))}
              <SelectItem value="housekeeping">Kotor + Dibersihkan</SelectItem>
            </SelectContent>
          </Select>
          <Select value={floor} onValueChange={setFloor}>
            <SelectTrigger className="w-full" aria-label="Filter lantai">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua lantai</SelectItem>
              {floors.map((f) => (
                <SelectItem key={f} value={String(f)}>
                  Lantai {f}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={type} onValueChange={(v) => setType(v as RoomType | 'all')}>
            <SelectTrigger className="w-full" aria-label="Filter tipe kamar">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua tipe</SelectItem>
              {types.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {filtersActive && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatus('all')
              setFloor('all')
              setType('all')
              setQuery('')
            }}
          >
            <X /> Reset
          </Button>
        )}
      </div>

      <RoomLegend />

      {!ready ? (
        <RoomGridSkeleton />
      ) : byFloor.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card p-10 text-center">
          <p className="font-semibold">Tidak ada kamar yang cocok</p>
          <p className="mt-1 text-sm text-muted-foreground">Ubah atau reset filter untuk melihat kamar lain.</p>
        </div>
      ) : (
        byFloor.map((g) => (
          <section key={g.floor} aria-labelledby={`floor-${g.floor}`}>
            <div className="mb-2 flex items-baseline gap-2">
              <h2 id={`floor-${g.floor}`} className="text-sm font-bold tracking-wide uppercase">
                Lantai {g.floor}
              </h2>
              <span className="text-xs text-muted-foreground">{g.rooms.length} kamar</span>
            </div>
            <div className={GRID}>
              {g.rooms.map((r) => (
                <RoomCard
                  key={r.id}
                  room={r}
                  booking={activeBookingForRoom(r.id)}
                  upcoming={upcomingForRoom(r.id)[0]}
                  now={now}
                  onOpen={() => openRoom(r.id)}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
