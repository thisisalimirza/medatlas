import type { Metadata } from 'next'
import Link from 'next/link'
import Header from '@/components/Header'
import { BreadcrumbJsonLd } from '@/components/StructuredData'

export const metadata: Metadata = {
  title: 'About MedStack: Medical School Data and Free Tools',
  description: 'MedStack offers admissions data, tuition, and rankings for 208+ US medical schools, plus free calculators and planning tools for pre-med and medical students.',
  alternates: { canonical: 'https://mymedstack.com/about' },
  openGraph: {
    title: 'About MedStack',
    description: 'What MedStack is, what data it tracks, and where that data comes from.',
    url: 'https://mymedstack.com/about',
    type: 'website',
    siteName: 'MedStack',
  },
}

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'About', path: '/about' }]} />
      <div className="max-w-3xl mx-auto px-4 py-8">
        <nav className="text-sm text-gray-500 mb-6">
          <Link href="/" className="hover:text-brand-red">Home</Link>
          {' / '}
          <span className="text-gray-900">About</span>
        </nav>

        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">About MedStack</h1>

        <div className="space-y-6 text-gray-700 leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">What MedStack is</h2>
            <p>
              MedStack is a platform for pre-med students, medical students, residents, and physicians. It brings school data, calculators, and planning tools together in one place so you can research programs and plan each step of a medical career.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">What data MedStack tracks</h2>
            <p className="mb-2">
              MedStack tracks publicly available admissions metrics, tuition, and program data across 208+ US medical schools, both MD and DO. For each school, that includes:
            </p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Average MCAT score, average GPA, and acceptance rate</li>
              <li>Listed annual tuition and an estimated local cost of living</li>
              <li>Location, public or private status, and campus setting</li>
              <li>MedStack composite scores for training quality, match strength, community, lifestyle, and burnout</li>
            </ul>
            <p className="mt-2">
              School pages, <Link href="/rankings" className="text-brand-red hover:underline">rankings</Link>, and side-by-side comparisons are generated from this data, and averages are computed across the schools MedStack tracks. Composite scores are MedStack&apos;s own estimates, not official ratings. Always confirm admissions requirements and costs with each school before you apply.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Free tools</h2>
            <p>
              MedStack offers free calculators and planners, including the <Link href="/tools/mcat-calculator" className="text-brand-red hover:underline">MCAT calculator</Link>, <Link href="/tools/gpa-calculator" className="text-brand-red hover:underline">GPA calculator</Link>, <Link href="/tools/cost-calculator" className="text-brand-red hover:underline">cost calculator</Link>, <Link href="/tools/application-timeline" className="text-brand-red hover:underline">application timeline</Link>, and <Link href="/tools/school-comparison" className="text-brand-red hover:underline">school comparison tool</Link>. Browse every school in the <Link href="/schools" className="text-brand-red hover:underline">medical school directory</Link>.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Independence</h2>
            <p>
              MedStack is independent. It is not affiliated with, endorsed by, or sponsored by any medical school or the AAMC.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Corrections and questions</h2>
            <p>
              If you spot an error in a school&apos;s data, please tell us. See the <Link href="/contact" className="text-brand-red hover:underline">contact page</Link> or the <Link href="/faq" className="text-brand-red hover:underline">FAQ</Link>.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
