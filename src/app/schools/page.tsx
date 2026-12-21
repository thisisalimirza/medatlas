import SchoolsClient from './SchoolsClient'
import DirectoryLinks from '@/components/DirectoryLinks'
import { comparisonsAmong, getPlacesForList, getTopRankedSchools } from '@/lib/places-data'

// Render on each request so the HTML carries current school data and links.
export const dynamic = 'force-dynamic'

export default async function SchoolsPage() {
  const [schools, topSchools] = await Promise.all([getPlacesForList('school'), getTopRankedSchools(30)])
  const schoolLinks = schools
    .map((p) => ({ slug: p.slug, name: p.name }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <>
      <SchoolsClient initialPlaces={schools} />
      <DirectoryLinks schools={schoolLinks} comparisons={comparisonsAmong(topSchools)} />
    </>
  )
}
