import { Banknote, Landmark, QrCode } from 'lucide-react'

import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '@/lib/payment-labels'
import type { PaymentMethod } from '@/lib/types'
import { cn } from '@/lib/utils'

const ICONS = { cash: Banknote, transfer: Landmark, qris: QrCode }

export function PaymentMethodPicker({
  value,
  onChange,
}: {
  value: PaymentMethod
  onChange: (m: PaymentMethod) => void
}) {
  return (
    <div role="radiogroup" aria-label="Metode pembayaran" className="grid grid-cols-3 gap-2">
      {PAYMENT_METHODS.map((m) => {
        const Icon = ICONS[m]
        const active = value === m
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(m)}
            className={cn(
              'flex flex-col items-center gap-1 rounded-lg border-2 px-2 py-2 text-xs font-semibold transition-colors motion-reduce:transition-none',
              active ? 'border-primary bg-primary/5 text-primary' : 'border-border bg-card text-muted-foreground hover:border-ring',
            )}
          >
            <Icon className="size-4" />
            {PAYMENT_METHOD_LABELS[m]}
          </button>
        )
      })}
    </div>
  )
}
