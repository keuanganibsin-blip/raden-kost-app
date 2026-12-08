import { jakartaDayKey } from './format'
import type { Payment, PaymentMethod } from './types'

const DAY = 24 * 60 * 60 * 1000

/** Revenue is counted on the actual payment date (Asia/Jakarta). */
export function revenueSummary(payments: Payment[], now: number) {
  const today = jakartaDayKey(new Date(now))
  const month = today.slice(0, 7)
  let todayTotal = 0
  let monthTotal = 0
  const byMethod: Record<PaymentMethod, number> = { cash: 0, transfer: 0, qris: 0 }
  for (const p of payments) {
    const key = jakartaDayKey(p.paidAt)
    if (key === today) todayTotal += p.amount
    if (key.startsWith(month)) {
      monthTotal += p.amount
      byMethod[p.method] += p.amount
    }
  }
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now - (6 - i) * DAY)
    const key = jakartaDayKey(d)
    return {
      key,
      date: d,
      total: payments.filter((p) => jakartaDayKey(p.paidAt) === key).reduce((s, p) => s + p.amount, 0),
    }
  })
  return { todayTotal, monthTotal, byMethod, last7 }
}
