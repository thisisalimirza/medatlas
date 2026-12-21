import Link from 'next/link'
import PlaceClient from './PlaceClient'
import {
  comparisonsForSchool,
  getPlaceDetail,
  getPlacesForList,
  getTopRankedSchools,
} from '@/lib/places-data'

interface PlacePageProps {
  params: Promise<{ slug: string }>
}

// Render on each request so the HTML carries the place's real content.
export const dynamic = 'force-dynamic'

export default async function PlacePage({ params }: PlacePageProps) {
  const { slug } = await params
  const [detail, allPlaces, topSchools] = await Promise.all([
    getPlaceDetail(slug),
    getPlacesForList(),
    getTopRankedSchools(30),
  ])

  if (!detail) {
    // Unknown slug or data unavailable: keep the existing client behavior.
    return <PlaceClient params={params} />
  }

  const sameState = allPlaces
    .filter((p) => p.slug !== detail.slug && p.type === detail.type && p.state === detail.state)
    .sort((a, b) => (a.rank_overall ?? 9999) - (b.rank_overall ?? 9999))
    .slice(0, 12)
  const others = sameState.length > 0
    ? sameState
    : allPlaces
        .filter((p) => p.slug !== detail.slug && p.type === detail.type)
        .sort((a, b) => (a.rank_overall ?? 9999) - (b.rank_overall ?? 9999))
        .slice(0, 12)
  const comparisons = detail.type === 'school'
    ? comparisonsForSchool({ slug: detail.slug, name: detail.name }, topSchools)
    : []

  const typeLabel = detail.type === 'school' ? 'medical schools' : detail.type === 'residency' ? 'residency programs' : 'rotation sites'
  const location = [detail.city, detail.state].filter(Boolean).join(', ')
  const m = (detail.metrics || {}) as Record<string, any>

  const seoLinks = (
    <section aria-label={`More about ${detail.name}`} className="px-4 sm:px-6 pb-6 border-t border-gray-200 pt-4 space-y-3">
      <p className="text-sm text-gray-600">
        {detail.name} is a {detail.type === 'school' ? 'medical school' : detail.type === 'residency' ? 'residency program' : 'rotation site'}
        {location ? ` in ${location}` : ''}.
        {detail.type === 'school' && m.mcat_avg ? ` Average MCAT: ${m.mcat_avg}.` : ''}
        {detail.type === 'school' && m.gpa_avg ? ` Average GPA: ${m.gpa_avg}.` : ''}
        {detail.type === 'school' && m.acceptance_rate ? ` Acceptance rate: ${m.acceptance_rate}%.` : ''}
      </p>
      {others.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-gray-700 hover:text-brand-red">
            {sameState.length > 0 && detail.state ? `Other ${typeLabel} in ${detail.state}` : `Other ${typeLabel}`} ({others.length})
          </summary>
          <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
            {others.map((p) => (
              <li key={p.slug}>
                <Link href={`/place/${p.slug}`} className="text-sm text-gray-600 hover:text-brand-red">
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
      {comparisons.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-gray-700 hover:text-brand-red">
            Compare {detail.name} ({comparisons.length})
          </summary>
          <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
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
    </section>
  )

  return (
    <PlaceClient
      params={params}
      initialPlace={detail}
      initialDetails={detail}
      seoLinks={seoLinks}
    />
  )
}
