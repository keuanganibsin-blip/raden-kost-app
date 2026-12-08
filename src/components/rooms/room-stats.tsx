import { Building2, CircleCheck, BedDouble, CalendarClock, Wrench, Sparkles } from 'lucide-react'

import type { Room, RoomStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

export function countRooms(rooms: Room[]) {
  const by = (s: RoomStatus) => rooms.filter((r) => r.status === s).length
  return {
    total: rooms.length,
    available: by('available'),
    occupied: by('occupied'),
    reserved: by('reserved'),
    maintenance: by('maintenance'),
    dirty: by('dirty'),
    cleaning: by('cleaning'),
  }
}

export function RoomStats({
  rooms,
  active,
  onSelect,
}: {
  rooms: Room[]
  active?: RoomStatus | 'all' | 'housekeeping'
  onSelect?: (s: RoomStatus | 'all' | 'housekeeping') => void
}) {
  const c = countRooms(rooms)
  const cards = [
    { key: 'all' as const, label: 'Total Kamar', value: c.total, icon: Building2, tone: 'bg-[#0f1b3d] text-white', ring: 'ring-[#0f1b3d]' },
    { key: 'available' as const, label: 'Tersedia', value: c.available, icon: CircleCheck, tone: 'bg-emerald-500 text-white', ring: 'ring-emerald-500' },
    { key: 'occupied' as const, label: 'Terisi', value: c.occupied, icon: BedDouble, tone: 'bg-[#1b3a8c] text-white', ring: 'ring-[#1b3a8c]' },
    { key: 'reserved' as const, label: 'Dipesan', value: c.reserved, icon: CalendarClock, tone: 'bg-[#c9922a] text-white', ring: 'ring-[#c9922a]' },
    { key: 'maintenance' as const, label: 'Rusak / Perbaikan', value: c.maintenance, icon: Wrench, tone: 'bg-rose-600 text-white', ring: 'ring-rose-600' },
    { key: 'housekeeping' as const, label: 'Kotor / Dibersihkan', value: c.dirty + c.cleaning, sub: `${c.dirty} kotor · ${c.cleaning} proses`, icon: Sparkles, tone: 'bg-yellow-400 text-yellow-950', ring: 'ring-yellow-400' },
  ]
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon
        const isActive = active === card.key
        const className = cn(
          'flex items-center gap-3 rounded-2xl border bg-card p-4 text-left shadow-sm transition motion-reduce:transition-none',
          onSelect && 'hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:outline-none',
          isActive && card.key !== 'all' && `ring-2 ${card.ring}`,
        )
        const content = (
          <>
            <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', card.tone)}>
              <Icon className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl leading-none font-extrabold tabular-nums">{card.value}</span>
              <span className="mt-1 block truncate text-xs font-medium text-muted-foreground">{card.label}</span>
              {card.sub && <span className="block truncate text-[10.5px] text-muted-foreground/80">{card.sub}</span>}
            </span>
          </>
        )
        return onSelect ? (
          <button
            key={card.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(isActive ? 'all' : card.key)}
            className={className}
          >
            {content}
          </button>
        ) : (
          <div key={card.key} className={className}>
            {content}
          </div>
        )
      })}
    </div>
  )
}
