import * as React from 'react'
import { KeyRound, LoaderCircle, Mail } from 'lucide-react'

import { BrandLogo } from '@/components/brand-logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/lib/auth'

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
    <main className="grid min-h-screen place-items-center bg-[#0f1b3d] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-7 shadow-2xl sm:p-9">
        <BrandLogo tone="dark" className="mb-8" />
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0f1b3d]">Masuk ke RADEN KOST</h1>
        <p className="mt-2 text-sm text-muted-foreground">Gunakan akun staf yang telah didaftarkan oleh Owner.</p>

        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block space-y-2 text-sm font-medium">
            Email
            <span className="relative block">
              <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@email.com"
                className="h-11 pl-10"
              />
            </span>
          </label>

          <label className="block space-y-2 text-sm font-medium">
            Password
            <span className="relative block">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Masukkan password"
                className="h-11 pl-10"
              />
            </span>
          </label>

          {message && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {message}
            </p>
          )}

          <Button type="submit" disabled={busy} className="h-11 w-full bg-[#1b3a8c] hover:bg-[#142d70]">
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {busy ? 'Memeriksa akun...' : 'Masuk'}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-muted-foreground">Akses hanya untuk pengguna RADEN KOST yang aktif.</p>
      </section>
    </main>
  )
}
