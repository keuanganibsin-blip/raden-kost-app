import * as React from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { Bell, LogOut, Menu, Plus } from 'lucide-react'

import { BrandLogo, BrandMark } from '@/components/brand-logo'
import { BookingDialog } from '@/components/bookings/booking-dialog'
import { CheckoutAlertDialog } from '@/components/checkout-alert'
import { RoomDetailSheet } from '@/components/rooms/room-detail-sheet'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useAuth } from '@/lib/auth'
import { formatLongDate, formatTime } from '@/lib/format'
import { MOBILE_PRIMARY, NAV_ITEMS, type NavItem } from '@/lib/navigation'
import { usePms } from '@/lib/pms-store'
import { cn } from '@/lib/utils'

function useIsActive() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  return (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to))
}

function NavLinkItem({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const isActive = useIsActive()
  const active = isActive(item.to)
  const Icon = item.icon
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      className={cn(
        'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors motion-reduce:transition-none',
        active
          ? 'bg-sidebar-accent text-white'
          : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-white',
      )}
    >
      {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-gold" aria-hidden="true" />}
      <Icon className={cn('size-[18px]', active ? 'text-gold' : 'text-sidebar-foreground/70 group-hover:text-white')} />
      <span>{item.label}</span>
    </Link>
  )
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Menu utama" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => (
        <NavLinkItem key={item.to} item={item} onNavigate={onNavigate} />
      ))}
    </nav>
  )
}

function StaffCard() {
  const { profile, signOut } = useAuth()
  const name = profile?.full_name ?? 'Pengguna RADEN KOST'
  const roleLabel =
    profile?.role === 'owner' ? 'Owner' : profile?.role === 'admin' ? 'Administrator' : 'Resepsionis'

  return (
    <div className="flex items-center gap-3 rounded-xl bg-sidebar-accent/70 p-3">
      <div className="grid size-9 shrink-0 place-items-center rounded-full bg-gold text-sm font-bold text-[#0f1b3d]">
        {name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-semibold text-white">{name}</div>
        <div className="text-xs text-sidebar-foreground/80">{roleLabel}</div>
      </div>
      <button
        type="button"
        onClick={() => void signOut()}
        className="grid size-8 shrink-0 place-items-center rounded-md text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white"
        aria-label="Keluar dari akun"
        title="Keluar"
      >
        <LogOut className="size-4" />
      </button>
    </div>
  )
}

function AlertBell() {
  const { alerts, openRoom } = usePms()
  const pending = alerts.filter((a) => !a.acknowledged)
  return (
    <Button
      variant="outline"
      size="icon"
      className={cn('relative rounded-full', pending.length > 0 && 'alert-pulse border-rose-300')}
      aria-label={pending.length ? `${pending.length} pengingat check-out` : 'Tidak ada pengingat'}
      onClick={() => pending[0] && openRoom(pending[0].roomId)}
    >
      <Bell className={cn(pending.length > 0 && 'text-rose-600')} />
      {pending.length > 0 && (
        <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
          {pending.length}
        </span>
      )}
    </Button>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { now, openBooking } = usePms()
  const [menuOpen, setMenuOpen] = React.useState(false)
  const isActive = useIsActive()

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar px-4 py-6 lg:flex">
        <Link to="/" className="mb-8 px-2" aria-label="RADEN KOST — Dasbor">
          <BrandLogo />
        </Link>
        <div className="flex-1 overflow-y-auto pr-1">
          <SidebarNav />
        </div>
        <div className="mt-6">
          <StaffCard />
        </div>
      </aside>

      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b bg-card/90 backdrop-blur supports-[backdrop-filter]:bg-card/75">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <Link to="/" className="flex items-center gap-2 lg:hidden" aria-label="RADEN KOST — Dasbor">
              <BrandMark className="size-8" />
              <span className="text-sm font-extrabold tracking-[0.16em]">RADEN KOST</span>
            </Link>
            <div className="hidden min-w-0 lg:block">
              <div className="text-xs font-medium text-muted-foreground">
                {now ? formatLongDate(new Date(now)) : ' '}
              </div>
              <div className="text-sm font-semibold">
                {now ? `${formatTime(new Date(now).toISOString())} WIB` : ' '}
                <span className="ml-2 font-normal text-muted-foreground">· Asia/Jakarta</span>
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Button onClick={() => openBooking(null)} className="hidden sm:inline-flex">
                <Plus /> Booking Baru
              </Button>
              <AlertBell />
            </div>
          </div>
        </header>

        <main className="px-4 pt-5 pb-28 sm:px-6 lg:pb-10">{children}</main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Navigasi cepat"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-6">
          {NAV_ITEMS.filter((i) => MOBILE_PRIMARY.includes(i.to))
            .slice(0, 2)
            .map((item) => (
              <MobileTab key={item.to} item={item} active={isActive(item.to)} />
            ))}
          <button
            type="button"
            onClick={() => openBooking(null)}
            className="col-span-2 -mt-5 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-gold"
          >
            <span className="grid size-12 place-items-center rounded-full bg-gold text-[#0f1b3d] shadow-lg ring-4 ring-sidebar">
              <Plus className="size-6" />
            </span>
            Booking
          </button>
          {NAV_ITEMS.filter((i) => MOBILE_PRIMARY.includes(i.to))
            .slice(2, 3)
            .map((item) => (
              <MobileTab key={item.to} item={item} active={isActive(item.to)} />
            ))}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium text-sidebar-foreground"
          >
            <Menu className="size-5" />
            Menu
          </button>
        </div>
      </nav>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-4 text-sidebar-foreground">
          <SheetHeader className="p-0 pt-2">
            <SheetTitle className="sr-only">Menu RADEN KOST</SheetTitle>
            <SheetDescription className="sr-only">Semua modul aplikasi</SheetDescription>
            <BrandLogo />
          </SheetHeader>
          <div className="flex-1 overflow-y-auto">
            <SidebarNav onNavigate={() => setMenuOpen(false)} />
          </div>
          <StaffCard />
        </SheetContent>
      </Sheet>

      <RoomDetailSheet />
      <BookingDialog />
      <CheckoutAlertDialog />
    </div>
  )
}

function MobileTab({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon
  return (
    <Link
      to={item.to}
      className={cn(
        'flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium',
        active ? 'text-gold' : 'text-sidebar-foreground',
      )}
    >
      <Icon className="size-5" />
      {item.short}
    </Link>
  )
}
