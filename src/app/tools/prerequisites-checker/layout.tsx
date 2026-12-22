import type { Metadata } from 'next'
import { BreadcrumbJsonLd } from '@/components/StructuredData'

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://mymedstack.com/tools/prerequisites-checker',
  },
  title: 'Medical School Prerequisites Checker',
  description: 'Track your medical school prerequisite courses. Check off completed requirements for biology, chemistry, physics, and more. Free prerequisite tracker for pre-med students.',
  keywords: ['medical school prerequisites', 'pre-med requirements', 'med school prerequisite checker', 'pre-med course requirements', 'BCPM courses'],
  openGraph: {
    title: 'Medical School Prerequisites Checker | MedStack',
    description: 'Track and verify your medical school prerequisite courses.',
    type: 'website',
  },
}

export default function PrerequisitesCheckerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Prerequisites Checker', path: '/tools/prerequisites-checker' },
        ]}
      />
      {children}
    </>
  )
}
