import type { Metadata } from 'next'

// Not a search landing page: keep it out of Google's index.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
