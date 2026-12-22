// Reusable JSON-LD helpers. Every value passed in comes from our own code or
// database rows, and the serialized output escapes "<" so a stored string can
// never close the script tag.

export const SITE_URL = 'https://mymedstack.com'

export interface BreadcrumbItem {
  name: string
  // Path relative to the site root ("/schools") or an absolute URL.
  path: string
}

function absoluteUrl(path: string): string {
  if (path.startsWith('http')) return path
  return `${SITE_URL}${path === '/' ? '' : path}`
}

export function breadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}

export interface CollegeInput {
  slug: string
  name: string
  city?: string | null
  state?: string | null
  country?: string | null
  lat?: number | null
  lng?: number | null
  photo_url?: string | null
}

// CollegeOrUniversity markup built only from stored place columns.
export function collegeJsonLd(place: CollegeInput) {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CollegeOrUniversity',
    name: place.name,
    url: `${SITE_URL}/place/${place.slug}`,
  }

  const address: Record<string, string> = { '@type': 'PostalAddress' }
  if (place.city) address.addressLocality = place.city
  if (place.state) address.addressRegion = place.state
  if (place.country) address.addressCountry = place.country
  if (Object.keys(address).length > 1) data.address = address

  if (typeof place.lat === 'number' && typeof place.lng === 'number' && Number.isFinite(place.lat) && Number.isFinite(place.lng)) {
    data.geo = { '@type': 'GeoCoordinates', latitude: place.lat, longitude: place.lng }
  }

  if (place.photo_url && place.photo_url.startsWith('https://')) {
    data.image = place.photo_url
  }

  return data
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // Safe: serialized from server-side values with "<" escaped.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  )
}

export function BreadcrumbJsonLd({ items }: { items: BreadcrumbItem[] }) {
  return <JsonLd data={breadcrumbJsonLd(items)} />
}
