import * as React from 'react'
import type { Session, User } from '@supabase/supabase-js'

import { getSupabaseBrowserClient } from '@/lib/supabase'

export interface StaffProfile {
  full_name: string
  role: 'owner' | 'admin' | 'receptionist'
  is_active: boolean
}

interface AuthContextValue {
  user: User | null
  profile: StaffProfile | null
  loading: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export function useAuth() {
  const value = React.useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null)
  const [profile, setProfile] = React.useState<StaffProfile | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let mounted = true
    let revision = 0
    let client: ReturnType<typeof getSupabaseBrowserClient>

    try {
      client = getSupabaseBrowserClient()
    } catch (cause) {
      queueMicrotask(() => {
        if (!mounted) return
        setError(cause instanceof Error ? cause.message : 'Konfigurasi Supabase tidak tersedia.')
        setLoading(false)
      })
      return
    }

    const applySession = async (session: Session | null) => {
      const currentRevision = ++revision
      if (!mounted) return
      setLoading(true)
      setError(null)

      if (!session) {
        setUser(null)
        setProfile(null)
        setLoading(false)
        return
      }

      setUser(session.user)
      const { data, error: profileError } = await client
        .from('profiles')
        .select('full_name, role, is_active')
        .eq('id', session.user.id)
        .maybeSingle()

      if (!mounted || currentRevision !== revision) return

      if (profileError) {
        setProfile(null)
        setError('Profil pengguna gagal dimuat. Periksa koneksi dan kebijakan akses database.')
      } else if (!data || !data.is_active) {
        setProfile(null)
        setError('Akun ini belum memiliki profil staf aktif. Hubungi Owner RADEN KOST.')
      } else {
        setProfile(data as StaffProfile)
      }
      setLoading(false)
    }

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      void applySession(session)
    })

    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) {
        if (mounted) {
          setError(sessionError.message)
          setLoading(false)
        }
        return
      }
      void applySession(data.session)
    }).catch((cause: unknown) => {
      if (mounted) {
        setError(cause instanceof Error ? cause.message : 'Gagal memeriksa sesi login.')
        setLoading(false)
      }
    })

    return () => {
      mounted = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  const signIn = React.useCallback(async (email: string, password: string) => {
    try {
      const { error: signInError } = await getSupabaseBrowserClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      return signInError?.message ?? null
    } catch (cause) {
      return cause instanceof Error ? cause.message : 'Login gagal. Silakan coba lagi.'
    }
  }, [])

  const signOut = React.useCallback(async () => {
    const { error: signOutError } = await getSupabaseBrowserClient().auth.signOut()
    if (signOutError) throw signOutError
  }, [])

  const value = React.useMemo(
    () => ({ user, profile, loading, error, signIn, signOut }),
    [user, profile, loading, error, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
