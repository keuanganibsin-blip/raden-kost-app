import { cn } from '@/lib/utils'

/** Compact RADEN KOST monogram for small navigation surfaces. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn('size-9', className)}>
      <rect width="40" height="40" rx="9" fill="#050505" stroke="#e0b34a" strokeWidth="1.5" />
      <path d="M8 29V11h8c5 0 7 2 7 5 0 3-2 5-6 5h-3l11 8" fill="none" stroke="#f4f4f4" strokeWidth="2.5" strokeLinecap="square" />
      <path d="M24 12l-6 7 9 10" fill="none" stroke="#e0b34a" strokeWidth="2" />
    </svg>
  )
}

export function BrandLogo({ className }: { tone?: 'light' | 'dark'; className?: string }) {
  return (
    <div className={cn('w-full', className)}>
      <img
        src="/raden-kost-logo.svg"
        alt="RADEN KOST — Sewa Kos Harian"
        className="block h-auto w-full max-w-[208px] object-contain"
      />
    </div>
  )
}
