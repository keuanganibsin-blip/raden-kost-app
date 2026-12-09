import { describe, expect, it } from 'vitest'

import { buildRoomUpdate } from './room-update'

const baseInput = {
  originalRoomNumber: '03',
  roomNumber: '03',
  roomType: 'REGULER' as const,
  floor: 1,
  facilities: ['AC', 'Wi-Fi'],
  note: null,
  rates: { hourly: 10_000, daily: 100_000, weekly: 500_000, monthly: 1_500_000 },
}

describe('buildRoomUpdate', () => {
  it('does not send room_number when the room number was not changed', () => {
    const update = buildRoomUpdate(baseInput)

    expect(update).not.toHaveProperty('room_number')
    expect(update.rate_daily).toBe(100_000)
    expect(update.room_type).toBe('REGULER')
  })

  it('sends a normalized room_number only when it was intentionally changed', () => {
    const update = buildRoomUpdate({ ...baseInput, roomNumber: ' 10 ' })

    expect(update.room_number).toBe('10')
  })
})
