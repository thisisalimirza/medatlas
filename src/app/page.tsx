import HomeClient from './HomeClient'
import DirectoryLinks from '@/components/DirectoryLinks'
import { comparisonsAmong, getPlacesForList, getTopRankedSchools } from '@/lib/places-data'

// Incremental static regeneration: cached HTML with metadata in the head,
// refreshed at most once an hour.
export const revalidate = 3600

// Popular comparisons shown inline on the homepage: every pair among the top 8
// schools (28 links). Each school page links its own 30 comparisons, and the
// comparisons sitemap lists every linked /vs/ page.
const HOMEPAGE_COMPARISON_SCHOOLS = 8

export default async function HomePage() {
  const [places, topSchools] = await Promise.all([getPlacesForList(), getTopRankedSchools(HOMEPAGE_COMPARISON_SCHOOLS)])
  const schools = places
    .filter((p) => p.type === 'school')
    .map((p) => ({ slug: p.slug, name: p.name }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <>
      <HomeClient initialPlaces={places} />
      <DirectoryLinks
        schools={schools}
        comparisons={comparisonsAmong(topSchools)}
        comparisonsHeading="Popular medical school comparisons"
      />
    </>
  )
}
