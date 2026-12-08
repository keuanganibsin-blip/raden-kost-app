import { LoaderCircle, LogOut, ShieldAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { LoginScreen } from '@/components/login-screen'
import { useAuth } from '@/lib/auth'

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, error, signOut } = useAuth()

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0f1b3d] text-white">
        <div className="flex items-center gap-3 text-sm">
          <LoaderCircle className="size-5 animate-spin text-[#e0b34a]" />
          Memeriksa sesi RADEN KOST...
        </div>
      </main>
    )
  }

  if (!user) return <LoginScreen />

  if (error || !profile || !profile.is_active) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0f1b3d] px-4">
        <section className="w-full max-w-md rounded-2xl bg-white p-7 text-center shadow-2xl">
          <ShieldAlert className="mx-auto size-10 text-rose-600" />
          <h1 className="mt-4 text-xl font-bold text-[#0f1b3d]">Akses belum tersedia</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error ?? 'Profil staf tidak aktif atau belum dibuat.'}</p>
          <Button className="mt-6 w-full" variant="outline" onClick={() => void signOut()}>
            <LogOut /> Keluar dari akun
          </Button>
        </section>
      </main>
    )
  }

  return children
}
