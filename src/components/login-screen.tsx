import * as React from 'react'
import { KeyRound, LoaderCircle, Mail } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ThemeToggle } from '@/components/theme-toggle'
import { useAuth } from '@/lib/auth'

const logoSrc = 'data:image/webp;base64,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'

export function LoginScreen() {
  const { signIn } = useAuth()
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [message, setMessage] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage(null)
    setBusy(true)
    const error = await signIn(email, password)
    if (error) setMessage(error)
    setBusy(false)
  }

  return (
    <main className="relative grid min-h-screen place-items-center bg-background px-4 py-10 text-foreground">
      <ThemeToggle className="absolute top-5 right-5" />
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-7 text-card-foreground shadow-2xl sm:p-9">
        <img src={logoSrc} alt="Logo RADEN KOST — Sewa Kos Harian" className="mx-auto mb-6 w-56 max-w-full rounded-xl" />
        <h1 className="text-2xl font-extrabold tracking-tight">Masuk ke RADEN KOST</h1>
        <p className="mt-2 text-sm text-muted-foreground">Gunakan akun staf yang telah didaftarkan oleh Owner.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block space-y-2 text-sm font-medium">
            Email
            <span className="relative block">
              <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@email.com" className="h-11 pl-10" />
            </span>
          </label>
          <label className="block space-y-2 text-sm font-medium">
            Password
            <span className="relative block">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Masukkan password" className="h-11 pl-10" />
            </span>
          </label>
          {message && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{message}</p>}
          <Button type="submit" disabled={busy} className="h-11 w-full">
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {busy ? 'Memeriksa akun...' : 'Masuk'}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-muted-foreground">Akses hanya untuk pengguna RADEN KOST yang aktif.</p>
      </section>
    </main>
  )
}
