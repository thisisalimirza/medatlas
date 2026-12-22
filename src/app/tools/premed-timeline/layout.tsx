import type { Metadata } from 'next'
import { BreadcrumbJsonLd } from '@/components/StructuredData'

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://mymedstack.com/tools/premed-timeline',
  },
  title: 'Pre-Med Timeline: Year-by-Year Guide to Medical School',
  description: 'Plan your pre-med journey from freshman year through application. Year-by-year timeline with coursework, extracurriculars, MCAT prep, and application milestones.',
  keywords: ['pre-med timeline', 'pre-med roadmap', 'medical school preparation timeline', 'pre-med checklist by year', 'when to take MCAT'],
  openGraph: {
    title: 'Pre-Med Timeline – Year-by-Year Guide | MedStack',
    description: 'Your complete pre-med roadmap from freshman year to medical school acceptance.',
    type: 'website',
  },
}

export default function PremedTimelineLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Pre-Med Timeline', path: '/tools/premed-timeline' },
        ]}
      />
      {children}
    </>
  )
}
