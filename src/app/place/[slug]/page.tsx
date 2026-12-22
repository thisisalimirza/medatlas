import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PlaceClient from './PlaceClient'
import {
  comparisonsForSchool,
  fitDescription,
  formatMoney,
  formatNumber,
  getAllSchools,
  getPlaceBySlug,
  getPlaceDetail,
  getPlacesForList,
  getShortSchoolName,
  getTopRankedSchools,
  num,
  stateName,
} from '@/lib/places-data'
import { getStateRankingSlug } from '@/lib/rankings-data'
import { BreadcrumbJsonLd, JsonLd, collegeJsonLd } from '@/components/StructuredData'

interface PlacePageProps {
  params: Promise<{ slug: string }>
}

// Incremental static regeneration: cached HTML (metadata in the head), refreshed hourly.
export const revalidate = 3600

// Pre-render every place page at build time. Returns nothing when the database
// is unreachable (for example placeholder env vars), and pages render on demand.
export async function generateStaticParams() {
  const places = await getPlacesForList()
  return places.map((place) => ({ slug: place.slug }))
}

function typeLabelFor(type: string): string {
  return type === 'school' ? 'Medical School' : type === 'residency' ? 'Residency Program' : 'Rotation Site'
}

export async function generateMetadata({ params }: PlacePageProps): Promise<Metadata> {
  const { slug } = await params
  const [lookup, schools] = await Promise.all([getPlaceBySlug(slug), getAllSchools()])

  // The database answered and the slug does not exist: real 404.
  if (lookup.status === 'not_found') notFound()

  if (lookup.status === 'error' || !lookup.data) {
    // Genuine data error: render the client fallback, but keep it out of the index.
    return {
      title: 'Medical School Profile',
      robots: { index: false, follow: true },
      alternates: { canonical: `https://mymedstack.com/place/${slug}` },
    }
  }

  const place = lookup.data
  const m = (place.metrics || {}) as Record<string, any>
  const isSchool = place.type === 'school'
  const shortName = isSchool ? getShortSchoolName(place, schools) : place.name
  const location = [place.city, place.state].filter(Boolean).join(', ')

  // Pick the most descriptive school title that stays within about 65
  // characters once the " | MedStack" template suffix is added.
  const schoolTitles = [
    `${shortName}: MCAT, GPA, Acceptance Rate & Tuition`,
    `${shortName}: MCAT, GPA & Acceptance Rate`,
    `${shortName}: Admissions & Tuition`,
    `${shortName} Admissions`,
  ]
  const title = isSchool
    ? schoolTitles.find((t) => t.length + ' | MedStack'.length <= 65) || shortName
    : `${place.name}: ${typeLabelFor(place.type)} in ${location}`

  const mcat = num(m.mcat_avg)
  const gpa = num(m.gpa_avg)
  const acc = num(m.acceptance_rate)
  const tuition = num(m.tuition)
  const stats: string[] = []
  if (mcat !== null) stats.push(`MCAT ${formatNumber(mcat)}`)
  if (gpa !== null) stats.push(`GPA ${gpa.toFixed(2)}`)
  if (acc !== null) stats.push(`${acc}% acceptance`)
  if (tuition !== null) stats.push(`${formatMoney(tuition)} tuition`)

  const description = fitDescription([
    `${shortName}${location ? ` (${location})` : ''}${stats.length ? `: average ${stats.join(', ')}.` : '.'}`,
    'Compare admissions and costs with state and national averages.',
    'See how it compares on MedStack.',
  ])

  return {
    title,
    description,
    alternates: { canonical: `https://mymedstack.com/place/${slug}` },
    openGraph: {
      title: `${title} | MedStack`,
      description,
      url: `https://mymedstack.com/place/${slug}`,
      type: 'website',
      siteName: 'MedStack',
    },
  }
}

export default async function PlacePage({ params }: PlacePageProps) {
  const { slug } = await params
  const [lookup, allPlaces, topSchools] = await Promise.all([
    getPlaceDetail(slug),
    getPlacesForList(),
    getTopRankedSchools(30),
  ])

  if (lookup.status === 'not_found') notFound()

  const detail = lookup.data
  if (!detail) {
    // Genuine database or network error: keep the client fallback.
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
  const stName = stateName(detail.state)
  const stateSlug = detail.type === 'school' ? getStateRankingSlug(detail.state) : null
  const profile = detail.profile

  const seoLinks = (
    <section aria-label={`More about ${detail.name}`} className="px-4 sm:px-6 pb-6 border-t border-gray-200 pt-4 space-y-4">
      {profile && (
        <div className="space-y-4">
          <p className="text-sm text-gray-700">{profile.summary}</p>
          {profile.sections.map((section) => (
            <div key={section.id}>
              <h2 className="text-base font-semibold text-gray-900 mb-1">{section.heading}</h2>
              {section.paragraphs.map((text, i) => (
                <p key={i} className="text-sm text-gray-600 leading-relaxed mb-1">{text}</p>
              ))}
            </div>
          ))}
          {profile.highlights.length > 0 && (
            <div>
              <h2 className="text-base font-semibold text-gray-900 mb-1">How It Compares</h2>
              <ul className="list-disc pl-5 space-y-1">
                {profile.highlights.map((h) => (
                  <li key={h} className="text-sm text-gray-600">{h}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-gray-400">
            Figures are from MedStack&apos;s dataset of publicly available admissions and tuition data. Averages are computed across the schools MedStack tracks. Scores are MedStack composite scores. Always confirm details with the school.
          </p>
        </div>
      )}
      {stateSlug && stName && (
        <p className="text-sm">
          <Link href={`/rankings/${stateSlug}`} className="font-semibold text-brand-red hover:underline">
            Best Medical Schools in {stName}
          </Link>
          <span className="text-gray-500"> (see how {detail.name} ranks among schools in {stName})</span>
        </p>
      )}
      {others.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-gray-700 hover:text-brand-red">
            {sameState.length > 0 && detail.state ? `Other ${typeLabel} in ${stName || detail.state}` : `Other ${typeLabel}`} ({others.length})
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
      <p className="text-sm">
        <Link href="/rankings" className="text-gray-600 hover:text-brand-red">All medical school rankings</Link>
      </p>
    </section>
  )

  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Medical Schools', path: '/schools' },
    ...(stateSlug && stName ? [{ name: stName, path: `/rankings/${stateSlug}` }] : []),
    { name: detail.name, path: `/place/${detail.slug}` },
  ]

  return (
    <>
      <BreadcrumbJsonLd items={breadcrumbs} />
      {detail.type === 'school' && <JsonLd data={collegeJsonLd(detail)} />}
      <PlaceClient
        params={params}
        initialPlace={detail}
        initialDetails={detail}
        seoLinks={seoLinks}
      />
    </>
  )
}
