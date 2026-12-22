import type { Metadata } from 'next'

export const metadata: Metadata = {
  // Placeholder or coming-soon page: keep out of the index until it has real content.
  robots: { index: false, follow: true },
  alternates: {
    canonical: 'https://mymedstack.com/compare',
  },
  title: 'Compare Medical Schools & Residency Programs Side by Side',
  description: 'Compare medical schools and residency programs head-to-head. See tuition, MCAT averages, acceptance rates, match rates, and rankings in a side-by-side comparison.',
  keywords: ['compare medical schools', 'medical school comparison tool', 'compare residency programs', 'medical school vs', 'school comparison', 'residency comparison', 'medical school tuition comparison'],
  openGraph: {
    title: 'Compare Medical Schools & Residency Programs | MedStack',
    description: 'Compare medical schools and residency programs side by side with detailed stats.',
    type: 'website',
    siteName: 'MedStack',
  },
}

export default function CompareLayout({ children }: { children: React.ReactNode }) {
  return children
}
