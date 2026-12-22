import type { Metadata } from 'next'

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://mymedstack.com/schools',
  },
  title: 'Medical School Directory: All MD and DO Schools by State',
  description: 'Directory of 208+ US MD and DO medical schools grouped by state, with average MCAT, GPA, acceptance rate, and tuition. Search and filter every school.',
  keywords: ['medical school rankings', 'medical school directory', 'med school list', 'medical school admissions', 'MCAT requirements by school', 'medical school acceptance rates', 'best medical schools', 'medical school comparison'],
  openGraph: {
    title: 'Medical School Directory & Rankings | MedStack',
    description: 'Browse and compare all U.S. medical schools with admissions stats, MCAT averages, and acceptance rates.',
    type: 'website',
    siteName: 'MedStack',
  },
}

export default function SchoolsLayout({ children }: { children: React.ReactNode }) {
  return children
}
