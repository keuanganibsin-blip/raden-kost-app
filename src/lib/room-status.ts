import {
  BedDouble,
  CalendarClock,
  CircleCheck,
  Sparkles,
  Trash2,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { RoomStatus } from './types'

export interface StatusStyle {
  label: string
  description: string
  icon: LucideIcon
  /** Solid band at the top of a room card. */
  band: string
  /** Card body tint + border. */
  card: string
  /** Small dot / chip. */
  dot: string
  chip: string
}

// Status palette for the room grid. Classes are written out in full so
// Tailwind can see them.
export const ROOM_STATUS: Record<RoomStatus, StatusStyle> = {
  available: {
    label: 'Tersedia',
    description: 'Kamar kosong dan siap disewakan',
    icon: CircleCheck,
    band: 'bg-emerald-500 text-white',
    card: 'border-emerald-500 bg-emerald-50',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  occupied: {
    label: 'Terisi',
    description: 'Sedang ditempati tamu',
    icon: BedDouble,
    band: 'bg-[#1b3a8c] text-white',
    card: 'border-[#1b3a8c] bg-blue-50',
    dot: 'bg-[#1b3a8c]',
    chip: 'bg-blue-100 text-[#1b3a8c] border-blue-300',
  },
  reserved: {
    label: 'Dipesan',
    description: 'Ada reservasi yang akan datang',
    icon: CalendarClock,
    band: 'bg-[#c9922a] text-white',
    card: 'border-[#c9922a] bg-amber-50',
    dot: 'bg-[#c9922a]',
    chip: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  maintenance: {
    label: 'Perbaikan',
    description: 'Tidak dapat disewa karena perbaikan',
    icon: Wrench,
    band: 'bg-rose-600 text-white',
    card: 'border-rose-500 bg-rose-50',
    dot: 'bg-rose-600',
    chip: 'bg-rose-100 text-rose-800 border-rose-300',
  },
  dirty: {
    label: 'Kotor',
    description: 'Perlu dibersihkan',
    icon: Trash2,
    band: 'bg-yellow-400 text-yellow-950',
    card: 'border-yellow-400 bg-yellow-50',
    dot: 'bg-yellow-400',
    chip: 'bg-yellow-100 text-yellow-900 border-yellow-300',
  },
  cleaning: {
    label: 'Dibersihkan',
    description: 'Sedang dibersihkan petugas',
    icon: Sparkles,
    band: 'bg-sky-400 text-sky-950',
    card: 'border-sky-400 bg-sky-50',
    dot: 'bg-sky-400',
    chip: 'bg-sky-100 text-sky-900 border-sky-300',
  },
}

export const ROOM_STATUS_ORDER: RoomStatus[] = [
  'available',
  'occupied',
  'reserved',
  'maintenance',
  'dirty',
  'cleaning',
]
