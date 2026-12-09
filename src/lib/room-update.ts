import type { RentalType, RoomType } from './types'

type RoomRatesInput = Record<RentalType, number>

interface RoomUpdateInput {
  originalRoomNumber: string
  roomNumber: string
  roomType: RoomType
  floor: number
  facilities: string[]
  note: string | null
  rates: RoomRatesInput
}

export function buildRoomUpdate(input: RoomUpdateInput) {
  const normalizedRoomNumber = input.roomNumber.trim()

  return {
    ...(normalizedRoomNumber !== input.originalRoomNumber
      ? { room_number: normalizedRoomNumber }
      : {}),
    room_type: input.roomType,
    floor: input.floor,
    facilities: input.facilities,
    note: input.note,
    rate_hourly: input.rates.hourly,
    rate_daily: input.rates.daily,
    rate_weekly: input.rates.weekly,
    rate_monthly: input.rates.monthly,
  }
}
