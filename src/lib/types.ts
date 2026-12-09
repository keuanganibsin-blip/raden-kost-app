// Domain types for RADEN KOST operational data.

export type RoomStatus =
  | 'available'
  | 'occupied'
  | 'reserved'
  | 'maintenance'
  | 'dirty'
  | 'cleaning'

export type RoomType = 'REGULER' | 'EXECUTIVE'
export type RentalType = 'hourly' | 'daily' | 'weekly' | 'monthly'

export interface RoomRates {
  hourly: number
  daily: number
  weekly: number
  monthly: number
}

export interface Room {
  id: string
  number: string
  type: RoomType
  floor: number
  status: RoomStatus
  rates: RoomRates
  facilities: string[]
  note?: string
}

export type BookingStatus = 'reserved' | 'checked_in' | 'checked_out' | 'cancelled'
export interface Booking {
  id: string
  code: string
  roomId: string
  guestName: string
  phone: string
  idNumber?: string
  checkIn: string
  checkOut: string
  rentalType: RentalType
  duration: number
  rate: number
  discount: number
  total: number
  status: BookingStatus
  notes?: string
  createdAt: string
}

export type PaymentMethod = 'cash' | 'transfer' | 'qris'
export type PaymentKind = 'deposit' | 'partial' | 'settlement'
export interface Payment {
  id: string
  code: string
  bookingId: string
  paidAt: string
  amount: number
  method: PaymentMethod
  kind: PaymentKind
  notes?: string
}

export interface CheckoutAlert {
  id: string
  bookingId: string
  roomId: string
  scheduledCheckOut: string
  firedAt: string
  acknowledged: boolean
}

export type PaymentStatus = 'paid' | 'partial' | 'unpaid'
export type ActionResult = { ok: true; id?: string } | { ok: false; error: string }
