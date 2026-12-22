import type { Metadata } from 'next'
import Link from 'next/link'
import Header from '@/components/Header'
import { BreadcrumbJsonLd } from '@/components/StructuredData'
import { getAllRankingPages } from '@/lib/rankings-data'

export const metadata: Metadata = {
  title: 'Medical School Rankings by Category, Region & State',
  description: 'Every MedStack medical school ranking in one place: top ranked, most affordable, hardest to get into, IMG-friendly, plus all 5 regions and 49 states.',
  alternates: { canonical: 'https://mymedstack.com/rankings' },
  openGraph: {
    title: 'Medical School Rankings by Category, Region & State | MedStack',
    description: 'All MedStack medical school rankings: categories, regions, and states.',
    url: 'https://mymedstack.com/rankings',
    type: 'website',
    siteName: 'MedStack',
  },
}

export default function RankingsHubPage() {
  const pages = getAllRankingPages()
  const features = pages.filter((p) => p.filterType === 'feature')
  const regions = pages.filter((p) => p.filterType === 'region')
  const states = pages
    .filter((p) => p.filterType === 'state')
    .sort((a, b) => a.h1.localeCompare(b.h1))

  const groups = [
    { id: 'categories', heading: 'Rankings by Category', items: features, label: (h1: string) => h1 },
    { id: 'regions', heading: 'Rankings by Region', items: regions, label: (h1: string) => h1.replace('Best Medical Schools in ', '') },
    { id: 'states', heading: 'Rankings by State', items: states, label: (h1: string) => h1.replace('Best Medical Schools in ', '') },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Rankings', path: '/rankings' },
        ]}
      />
      <div className="max-w-6xl mx-auto px-4 py-8">
        <nav className="text-sm text-gray-500 mb-6">
          <Link href="/" className="hover:text-brand-red">Home</Link>
          {' / '}
          <span className="text-gray-900">Rankings</span>
        </nav>

        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Medical School Rankings</h1>
        <p className="text-lg text-gray-600 leading-relaxed max-w-3xl mb-8">
          All {pages.length} MedStack ranking pages in one place: {features.length} category rankings, {regions.length} regional rankings, and {states.length} state rankings. Each page lists the schools that match, with average MCAT, GPA, acceptance rate, and listed tuition.
        </p>

        {groups.map((group) => (
          <section key={group.id} className="mb-10" aria-labelledby={`rankings-${group.id}`}>
            <h2 id={`rankings-${group.id}`} className="text-xl font-bold text-gray-900 mb-4">
              {group.heading} ({group.items.length})
            </h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {group.items.map((page) => (
                <li key={page.slug}>
                  <Link
                    href={`/rankings/${page.slug}`}
                    className="block bg-white rounded-lg border border-gray-200 px-4 py-3 text-sm font-medium text-gray-900 hover:border-brand-red hover:text-brand-red transition-colors"
                  >
                    {group.label(page.h1)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-2">How these rankings work</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Category pages filter and sort MedStack&apos;s school data by a single metric, such as acceptance rate, average MCAT, or listed tuition. Region and state pages list every school MedStack tracks in that area, ordered by MedStack&apos;s overall ranking, and show how many are MD and DO programs. Browse the full <Link href="/schools" className="text-brand-red hover:underline">medical school directory</Link> or read <Link href="/about" className="text-brand-red hover:underline">about MedStack&apos;s data</Link>.
          </p>
        </section>
      </div>
    </div>
  )
}
