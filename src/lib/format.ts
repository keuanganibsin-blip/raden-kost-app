// Formatting helpers. Every date/time shown to staff is Asia/Jakarta (WIB, UTC+7, no DST).
export const TIME_ZONE = 'Asia/Jakarta'
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000

const idr = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

export function formatIDR(value: number) {
  return idr.format(Math.round(value))
}

export function formatIDRShort(value: number) {
  if (Math.abs(value) >= 1_000_000)
    return `Rp${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`
  if (Math.abs(value) >= 1_000)
    return `Rp${(value / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`
  return `Rp${value}`
}

export function formatTime(iso: string) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(iso))
    .replace('.', ':')
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

export function formatDateShort(iso: string) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
  }).format(new Date(iso))
}

export function formatDateTime(iso: string) {
  return `${formatDate(iso)}, ${formatTime(iso)} WIB`
}

export function formatLongDate(date: Date) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

/** "YYYY-MM-DD" of the given instant in Jakarta. */
export function jakartaDayKey(iso: string | Date) {
  const t = typeof iso === 'string' ? new Date(iso).getTime() : iso.getTime()
  return new Date(t + WIB_OFFSET_MS).toISOString().slice(0, 10)
}

/** Value for <input type="datetime-local"> showing Jakarta wall-clock time. */
export function toJakartaInput(iso: string) {
  return new Date(new Date(iso).getTime() + WIB_OFFSET_MS).toISOString().slice(0, 16)
}

/** Parses a datetime-local value as Jakarta wall-clock time. */
export function fromJakartaInput(value: string) {
  const d = new Date(`${value}:00+07:00`)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Human countdown such as "4 mnt lagi" or "2 j 10 mnt lagi". */
export function formatCountdown(targetIso: string, now: number) {
  const diff = new Date(targetIso).getTime() - now
  const abs = Math.abs(diff)
  const mins = Math.floor(abs / 60000)
  const hours = Math.floor(mins / 60)
  const days = Math.floor(hours / 24)
  let text: string
  if (days >= 1) text = `${days} hr ${hours % 24} j`
  else if (hours >= 1) text = `${hours} j ${mins % 60} mnt`
  else text = `${Math.max(mins, 0)} mnt`
  return diff >= 0 ? `${text} lagi` : `lewat ${text}`
}
