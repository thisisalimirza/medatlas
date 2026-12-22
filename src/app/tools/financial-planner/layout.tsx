import type { Metadata } from 'next'
import { BreadcrumbJsonLd } from '@/components/StructuredData'

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://mymedstack.com/tools/financial-planner',
  },
  title: 'Medical Career Financial Planner: Income & Loan Projections',
  description: 'Plan your financial future as a physician. Project income across specialties, estimate loan repayment timelines, and compare career paths. Free financial planning tool.',
  keywords: ['physician financial planner', 'medical school loan calculator', 'doctor salary projection', 'medical student debt calculator', 'physician income planner'],
  openGraph: {
    title: 'Medical Career Financial Planner | MedStack',
    description: 'Project your financial future across different medical career paths.',
    type: 'website',
  },
}

export default function FinancialPlannerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Financial Planner', path: '/tools/financial-planner' },
        ]}
      />
      {children}
    </>
  )
}
