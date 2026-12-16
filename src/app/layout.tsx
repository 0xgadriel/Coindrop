// app/layout.tsx
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'CoinDrop — Gagne des coins gratuitement',
  description: 'Faucet, PTC, Offerwalls, Shortlinks — Gagne des coins et retire en crypto.',
  icons: { icon: '/favicon.ico' },
  openGraph: {
    title: 'CoinDrop',
    description: 'Gagne des coins gratuitement et retire en crypto.',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  )
}
