import type { Metadata } from 'next'
import { BreadcrumbJsonLd } from '@/components/StructuredData'

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://mymedstack.com/tools/summer-programs',
  },
  title: 'Medical Summer Programs & Research Opportunities',
  description: 'Find summer research programs, clinical experiences, and enrichment opportunities for pre-med and medical students. Browse programs by type, deadline, and eligibility.',
  keywords: ['medical summer programs', 'pre-med summer research', 'medical student research programs', 'summer clinical experience', 'NIH summer internship medicine'],
  openGraph: {
    title: 'Medical Summer Programs & Research Opportunities | MedStack',
    description: 'Discover summer programs and research opportunities for aspiring physicians.',
    type: 'website',
  },
}

export default function SummerProgramsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Summer Programs', path: '/tools/summer-programs' },
        ]}
      />
      {children}
    </>
  )
}
