// Empty initial fixtures: RADEN KOST starts with nine clean room records.
// Live operational data is loaded from Supabase by PmsProvider.
import type { Room, RoomType, RoomRates } from '@/lib/types'

const BASE_RATES: Record<RoomType, RoomRates> = {
  REGULER: { hourly: 25_000, daily: 225_000, weekly: 1_000_000, monthly: 2_500_000 },
  EXECUTIVE: { hourly: 35_000, daily: 225_000, weekly: 1_100_000, monthly: 2_500_000 },
}

const ROOM_PLAN: { number: string; floor: number; type: RoomType }[] = [
  { number: '01', floor: 1, type: 'REGULER' },
  { number: '02', floor: 1, type: 'REGULER' },
  { number: '03', floor: 1, type: 'REGULER' },
  { number: '04', floor: 1, type: 'REGULER' },
  { number: '05', floor: 1, type: 'REGULER' },
  { number: '06', floor: 2, type: 'EXECUTIVE' },
  { number: '07', floor: 2, type: 'EXECUTIVE' },
  { number: '08', floor: 2, type: 'EXECUTIVE' },
  { number: '09', floor: 2, type: 'EXECUTIVE' },
]

export interface Fixtures {
  rooms: Room[]
  bookings: []
  payments: []
}

export function buildFixtures(): Fixtures {
  const rooms: Room[] = ROOM_PLAN.map((room) => ({
    id: `room-${room.number}`,
    number: room.number,
    type: room.type,
    floor: room.floor,
    status: 'available',
    rates: { ...BASE_RATES[room.type] },
    facilities: [],
  }))
  return { rooms, bookings: [], payments: [] }
}
