import Link from 'next/link'
import { ComparisonLink, LinkedSchool } from '@/lib/places-data'

interface DirectoryLinksProps {
  schools: LinkedSchool[]
  comparisons: ComparisonLink[]
  schoolsHeading?: string
  comparisonsHeading?: string
}

// Server-rendered, crawlable links to /place/ and /vs/ pages. Uses a native
// <details> element so long lists stay collapsed until a visitor opens them,
// while every link is still present in the HTML.
export default function DirectoryLinks({
  schools,
  comparisons,
  schoolsHeading = 'All medical schools',
  comparisonsHeading = 'Compare medical schools',
}: DirectoryLinksProps) {
  if (schools.length === 0 && comparisons.length === 0) return null

  return (
    <section aria-label="School directory" className="bg-white border-t border-gray-200">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 space-y-3">
        {schools.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer text-sm font-semibold text-gray-700 hover:text-brand-red">
              {schoolsHeading} ({schools.length})
            </summary>
            <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
              {schools.map((school) => (
                <li key={school.slug}>
                  <Link href={`/place/${school.slug}`} className="text-sm text-gray-600 hover:text-brand-red">
                    {school.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        {comparisons.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer text-sm font-semibold text-gray-700 hover:text-brand-red">
              {comparisonsHeading} ({comparisons.length})
            </summary>
            <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
              {comparisons.map((c) => (
                <li key={c.href}>
                  <Link href={c.href} className="text-sm text-gray-600 hover:text-brand-red">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="text-sm">
          <Link href="/rankings" className="font-semibold text-gray-700 hover:text-brand-red">
            Medical school rankings by category, region, and state
          </Link>
        </p>
      </div>
    </section>
  )
}
