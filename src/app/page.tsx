import HomeClient from './HomeClient'
import DirectoryLinks from '@/components/DirectoryLinks'
import { comparisonsAmong, getPlacesForList, getTopRankedSchools } from '@/lib/places-data'

// Render on each request so the HTML carries current school data and links.
export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [places, topSchools] = await Promise.all([getPlacesForList(), getTopRankedSchools(30)])
  const schools = places
    .filter((p) => p.type === 'school')
    .map((p) => ({ slug: p.slug, name: p.name }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <>
      <HomeClient initialPlaces={places} />
      <DirectoryLinks schools={schools} comparisons={comparisonsAmong(topSchools)} />
    </>
  )
}
