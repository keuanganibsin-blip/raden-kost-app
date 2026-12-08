import {
  BarChart3,
  BedDouble,
  CalendarRange,
  ConciergeBell,
  LayoutDashboard,
  LogIn,
  Settings,
  Sparkles,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to:
    | '/'
    | '/front-desk'
    | '/kamar'
    | '/reservasi'
    | '/check-in-out'
    | '/housekeeping'
    | '/perbaikan'
    | '/pembayaran'
    | '/laporan'
    | '/pengguna'
    | '/pengaturan'
  label: string
  short: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard },
  { to: '/front-desk', label: 'Front Desk', short: 'Front Desk', icon: ConciergeBell },
  { to: '/kamar', label: 'Kamar & Tarif', short: 'Kamar', icon: BedDouble },
  { to: '/reservasi', label: 'Reservasi', short: 'Reservasi', icon: CalendarRange },
  { to: '/check-in-out', label: 'Check-in / Check-out', short: 'In/Out', icon: LogIn },
  { to: '/housekeeping', label: 'Housekeeping', short: 'Kebersihan', icon: Sparkles },
  { to: '/perbaikan', label: 'Perbaikan', short: 'Perbaikan', icon: Wrench },
  { to: '/pembayaran', label: 'Pembayaran', short: 'Bayar', icon: Wallet },
  { to: '/laporan', label: 'Laporan Pendapatan', short: 'Laporan', icon: BarChart3 },
  { to: '/pengguna', label: 'Manajemen Pengguna', short: 'Pengguna', icon: Users },
  { to: '/pengaturan', label: 'Pengaturan', short: 'Pengaturan', icon: Settings },
]

/** Shown in the mobile bottom bar; the rest live in the "Menu" sheet. */
export const MOBILE_PRIMARY: NavItem['to'][] = ['/', '/front-desk', '/reservasi']
