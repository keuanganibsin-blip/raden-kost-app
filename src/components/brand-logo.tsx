import { cn } from '@/lib/utils'

/** RADEN KOST mark: a gold key-crown over a navy tile. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn('size-9', className)}>
      <rect width="40" height="40" rx="10" fill="#e0b34a" />
      <path d="M10 15l5 4 5-7 5 7 5-4-2 12H12z" fill="#0f1b3d" />
      <rect x="12" y="29" width="16" height="3" rx="1.5" fill="#0f1b3d" />
    </svg>
  )
}

export function BrandLogo({ tone = 'light', className }: { tone?: 'light' | 'dark'; className?: string }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <BrandMark />
      <div className="leading-tight">
        <div
          className={cn(
            'text-[15px] font-extrabold tracking-[0.18em]',
            tone === 'light' ? 'text-white' : 'text-[#0f1b3d]',
          )}
        >
          RADEN KOST
        </div>
        <div
          className={cn(
            'text-[9.5px] font-semibold tracking-[0.16em] uppercase',
            tone === 'light' ? 'text-[#e0b34a]' : 'text-[#b08425]',
          )}
        >
          Property Management System
        </div>
      </div>
    </div>
  )
}
