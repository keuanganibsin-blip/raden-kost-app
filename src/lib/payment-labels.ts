import type { PaymentKind, PaymentMethod } from './types'

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Tunai',
  transfer: 'Transfer Bank',
  qris: 'QRIS',
}

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
  deposit: 'Deposit',
  partial: 'Pembayaran Sebagian',
  settlement: 'Pelunasan',
}

export const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'transfer', 'qris']
