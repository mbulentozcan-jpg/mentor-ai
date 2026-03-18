import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Mentor AI — Kişisel Rehberin',
  description: 'Düşünceni derinleştiren, seni tanıyan, gerçeği söyleyen AI mentör.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  )
}
