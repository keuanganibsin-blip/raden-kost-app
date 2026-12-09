import { HeadContent, Scripts, createRootRoute, useRouterState } from '@tanstack/react-router'

import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { NotFoundPage } from '@/components/error-pages'
import { AppShell } from '@/components/app-shell'
import { PmsProvider } from '@/lib/pms-store'
import { AuthProvider } from '@/lib/auth'
import { AuthGate } from '@/components/auth-gate'
import { ThemeProvider } from '@/lib/theme'

import '../styles.css'

const siteName = 'RADEN KOST — Property Management System'
const siteDescription = 'Sistem manajemen kamar, reservasi, check-in/check-out, dan pembayaran RADEN KOST.'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: siteName },
      { name: 'description', content: siteDescription },
      { property: 'og:title', content: siteName },
      { property: 'og:description', content: siteDescription },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'theme-color', content: '#0f1b3d' },
    ],
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'shortcut icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'apple-touch-icon', href: '/raden-kost-logo.svg' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap' },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFoundPage,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isPublicBookingRoute = pathname === '/pesan' || pathname === '/cek-booking'

  return (
    <html lang="id">
      <head><HeadContent /></head>
      <body>
        <ThemeProvider>
          <TooltipProvider>
            {isPublicBookingRoute ? children : (
              <AuthProvider>
                <PmsProvider>
                  <AuthGate><AppShell>{children}</AppShell></AuthGate>
                </PmsProvider>
              </AuthProvider>
            )}
          </TooltipProvider>
          <Toaster />
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  )
}
