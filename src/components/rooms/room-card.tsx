import { AlarmClock, Clock, User } from 'lucide-react'

import { formatCountdown, formatDateShort, formatTime, jakartaDayKey } from '@/lib/format'
import { ROOM_STATUS } from '@/lib/room-status'
import type { Booking, Room } from '@/lib/types'
import { cn } from '@/lib/utils'

const FIVE_MIN = 5 * 60 * 1000

export function RoomCard({
  room,
  booking,
  upcoming,
  now,
  onOpen,
  compact = false,
}: {
  room: Room
  booking?: Booking
  upcoming?: Booking
  now: number
  onOpen: () => void
  compact?: boolean
}) {
  const s = ROOM_STATUS[room.status]
  const Icon = s.icon
  const left = booking ? new Date(booking.checkOut).getTime() - now : Infinity
  const dueSoon = booking && left <= FIVE_MIN
  const sameDay = booking && jakartaDayKey(booking.checkOut) === jakartaDayKey(new Date(now))

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        s.card,
        dueSoon && 'alert-pulse border-rose-500',
      )}
      aria-label={`Kamar ${room.number}, ${room.type}, ${s.label}${booking ? `, tamu ${booking.guestName}` : ''}`}
    >
      <div className={cn('flex items-center justify-between px-3 py-2', s.band)}>
        <span className={cn('font-extrabold tracking-tight', compact ? 'text-xl' : 'text-2xl')}>{room.number}</span>
        <span className="flex items-center gap-1 text-[11px] font-semibold tracking-wide uppercase">
          <Icon className="size-3.5" />
          {s.label}
        </span>
      </div>
      <div className={cn('flex flex-1 flex-col gap-1.5 px-3 text-[#0f1b3d]', compact ? 'py-2' : 'py-3')}>
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span className="font-semibold text-[#0f1b3d]">{room.type}</span>
          <span>Lt. {room.floor}</span>
        </div>
        {booking ? (
          <>
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <User className="size-3.5 shrink-0 opacity-60" />
              <span className="truncate">{booking.guestName}</span>
            </div>
            <div
              className={cn(
                'flex items-center gap-1.5 text-xs font-medium',
                dueSoon ? 'text-rose-700' : 'text-muted-foreground',
              )}
            >
              {dueSoon ? <AlarmClock className="size-3.5" /> : <Clock className="size-3.5" />}
              <span>
                Out {sameDay ? '' : `${formatDateShort(booking.checkOut)} `}
                {formatTime(booking.checkOut)}
              </span>
              {!compact && <span className="ml-auto truncate">{formatCountdown(booking.checkOut, now)}</span>}
            </div>
          </>
        ) : upcoming && room.status === 'reserved' ? (
          <>
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <User className="size-3.5 shrink-0 opacity-60" />
              <span className="truncate">{upcoming.guestName}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Clock className="size-3.5" />
              In {jakartaDayKey(upcoming.checkIn) === jakartaDayKey(new Date(now)) ? '' : `${formatDateShort(upcoming.checkIn)} `}
              {formatTime(upcoming.checkIn)}
            </div>
          </>
        ) : (
          <div className="text-xs text-muted-foreground">
            {room.note ?? s.description}
          </div>
        )}
      </div>
    </button>
  )
}
