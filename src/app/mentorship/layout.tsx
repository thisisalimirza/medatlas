import type { Metadata } from 'next'

export const metadata: Metadata = {
  // Placeholder or coming-soon page: keep out of the index until it has real content.
  robots: { index: false, follow: true },
  alternates: {
    canonical: 'https://mymedstack.com/mentorship',
  },
  title: 'Medical School Mentorship Program',
  description: 'Connect with mentors in medicine. Find guidance from upper-year medical students, residents, and attending physicians for medical school admissions, board exams, and career planning.',
  keywords: ['medical school mentor', 'pre-med mentorship', 'medical student mentorship', 'physician mentor', 'residency mentor', 'medical career guidance'],
  openGraph: {
    title: 'Medical School Mentorship Program | MedStack',
    description: 'Connect with mentors in medicine for admissions guidance, board prep, and career planning.',
    type: 'website',
    siteName: 'MedStack',
  },
}

export default function MentorshipLayout({ children }: { children: React.ReactNode }) {
  return children
}
