import type { Metadata } from 'next'
import { BreadcrumbJsonLd } from '@/components/StructuredData'

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://mymedstack.com/tools/cost-calculator',
  },
  title: 'Medical School Cost Calculator: Tuition & Living Expenses',
  description: 'Estimate the total cost of medical school including tuition, fees, living expenses, and loan interest. Compare costs across schools. Free calculator for pre-med students.',
  keywords: ['medical school cost calculator', 'med school tuition calculator', 'medical school expenses', 'cost of medical school', 'medical school financial planning'],
  openGraph: {
    title: 'Medical School Cost Calculator | MedStack',
    description: 'Calculate the true cost of medical school with our comprehensive cost estimator.',
    type: 'website',
  },
}

export default function CostCalculatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Cost Calculator', path: '/tools/cost-calculator' },
        ]}
      />
      {children}
    </>
  )
}
