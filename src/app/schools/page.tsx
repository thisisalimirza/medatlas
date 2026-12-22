import Link from 'next/link'
import SchoolsClient from './SchoolsClient'
import { computeGroupStats, describeDegreeMix, formatMoney, getPlacesForList, stateName } from '@/lib/places-data'
import { getStateRankingSlug } from '@/lib/rankings-data'
import { BreadcrumbJsonLd } from '@/components/StructuredData'

// Incremental static regeneration: cached HTML with metadata in the head,
// refreshed at most once an hour.
export const revalidate = 3600

export default async function SchoolsPage() {
  const schools = await getPlacesForList('school')
  const stats = computeGroupStats(schools)

  // Group every school under its state so /schools has its own structure
  // (by state) distinct from the homepage's alphabetical directory.
  const byState = new Map<string, { slug: string; name: string }[]>()
  for (const s of schools) {
    const key = s.state || 'Other'
    if (!byState.has(key)) byState.set(key, [])
    byState.get(key)!.push({ slug: s.slug, name: s.name })
  }
  const stateGroups = Array.from(byState.entries())
    .map(([code, list]) => ({
      code,
      name: stateName(code) || code,
      rankingSlug: getStateRankingSlug(code),
      schools: list.sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  const intro = stats.count > 0 ? (
    <div className="mb-4 space-y-3">
      <p className="text-sm sm:text-base text-gray-600 max-w-3xl">
        Browse {describeDegreeMix(stats.mdCount, stats.doCount)} across {stateGroups.length} states and territories. Use search and filters to narrow by tuition, research output, setting, or IMG friendliness, then open any school for its full profile.
      </p>
      <dl className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
        <div className="bg-gray-50 rounded-lg p-2">
          <dt className="text-xs text-gray-500">Schools</dt>
          <dd className="text-base font-bold text-brand-red">{stats.count}</dd>
        </div>
        <div className="bg-gray-50 rounded-lg p-2">
          <dt className="text-xs text-gray-500">MD / DO</dt>
          <dd className="text-base font-bold text-brand-red">{stats.mdCount} / {stats.doCount}</dd>
        </div>
        {stats.avgMcat !== null && (
          <div className="bg-gray-50 rounded-lg p-2">
            <dt className="text-xs text-gray-500">Avg MCAT</dt>
            <dd className="text-base font-bold text-brand-red">{stats.avgMcat.toFixed(1)}</dd>
          </div>
        )}
        {stats.avgGpa !== null && (
          <div className="bg-gray-50 rounded-lg p-2">
            <dt className="text-xs text-gray-500">Avg GPA</dt>
            <dd className="text-base font-bold text-brand-red">{stats.avgGpa.toFixed(2)}</dd>
          </div>
        )}
        {stats.avgTuition !== null && (
          <div className="bg-gray-50 rounded-lg p-2">
            <dt className="text-xs text-gray-500">Avg Listed Tuition</dt>
            <dd className="text-base font-bold text-brand-red">{formatMoney(stats.avgTuition)}</dd>
          </div>
        )}
      </dl>
    </div>
  ) : undefined

  return (
    <>
      <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Medical Schools', path: '/schools' }]} />
      <SchoolsClient initialPlaces={schools} intro={intro} />
      {stateGroups.length > 0 && (
        <section aria-labelledby="schools-by-state" className="bg-white border-t border-gray-200">
          <div className="max-w-6xl mx-auto px-3 sm:px-4 md:px-6 py-6 space-y-4">
            <h2 id="schools-by-state" className="text-lg font-bold text-gray-900">Browse Medical Schools by State</h2>
            <p className="text-sm text-gray-600">
              Each state links to its ranking page. See every category, region, and state on the{' '}
              <Link href="/rankings" className="text-brand-red hover:underline">rankings hub</Link>.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
              {stateGroups.map((group) => (
                <details key={group.code}>
                  <summary className="cursor-pointer text-sm font-semibold text-gray-700 hover:text-brand-red">
                    {group.name} ({group.schools.length})
                  </summary>
                  <ul className="mt-1 mb-2 pl-3 space-y-1">
                    {group.rankingSlug && (
                      <li>
                        <Link href={`/rankings/${group.rankingSlug}`} className="text-sm font-medium text-brand-red hover:underline">
                          Best Medical Schools in {group.name}
                        </Link>
                      </li>
                    )}
                    {group.schools.map((s) => (
                      <li key={s.slug}>
                        <Link href={`/place/${s.slug}`} className="text-sm text-gray-600 hover:text-brand-red">
                          {s.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
