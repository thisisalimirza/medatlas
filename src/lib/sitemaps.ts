import { getAllRankingPages } from '@/lib/rankings-data'
import { allLinkedComparisonPairs, getAllSchools, getPlacesForList, getTopRankedSchools } from '@/lib/places-data'

export const SITE_URL = 'https://mymedstack.com'

export const SITEMAP_IDS = ['core', 'places', 'rankings', 'comparisons'] as const
export type SitemapId = (typeof SITEMAP_IDS)[number]

export const SITEMAP_HEADERS = {
  'Content-Type': 'application/xml; charset=utf-8',
  'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
}

export interface SitemapUrl {
  loc: string
  lastmod?: string
  changefreq?: 'daily' | 'weekly' | 'monthly'
  priority?: number
}

// Indexable public pages only. Noindexed shells and coming-soon pages
// (/clinical-skills, /study-groups, /mentorship, /residencies, /rotations,
// /explore, /compare) and member-only pages are intentionally excluded.
export const CORE_PATHS: { path: string; changefreq: SitemapUrl['changefreq']; priority: number }[] = [
  { path: '/', changefreq: 'weekly', priority: 1.0 },
  { path: '/schools', changefreq: 'weekly', priority: 0.9 },
  { path: '/rankings', changefreq: 'weekly', priority: 0.9 },
  { path: '/specialties', changefreq: 'monthly', priority: 0.8 },
  { path: '/step1-prep', changefreq: 'monthly', priority: 0.8 },
  { path: '/match-stats', changefreq: 'monthly', priority: 0.8 },
  { path: '/img-resources', changefreq: 'monthly', priority: 0.7 },
  { path: '/eras', changefreq: 'monthly', priority: 0.7 },
  { path: '/rotation-tracker', changefreq: 'monthly', priority: 0.6 },
  { path: '/interviews', changefreq: 'monthly', priority: 0.6 },
  { path: '/grades', changefreq: 'monthly', priority: 0.6 },
  { path: '/rank-list', changefreq: 'monthly', priority: 0.6 },
  { path: '/salary-negotiator', changefreq: 'monthly', priority: 0.6 },
  { path: '/contracts', changefreq: 'monthly', priority: 0.6 },
  { path: '/fellowships', changefreq: 'monthly', priority: 0.6 },
  { path: '/tools/mcat-calculator', changefreq: 'monthly', priority: 0.8 },
  { path: '/tools/gpa-calculator', changefreq: 'monthly', priority: 0.8 },
  { path: '/tools/application-timeline', changefreq: 'monthly', priority: 0.7 },
  { path: '/tools/cost-calculator', changefreq: 'monthly', priority: 0.7 },
  { path: '/tools/prerequisites-checker', changefreq: 'monthly', priority: 0.7 },
  { path: '/tools/school-comparison', changefreq: 'monthly', priority: 0.7 },
  { path: '/tools/premed-timeline', changefreq: 'monthly', priority: 0.7 },
  { path: '/tools/secondary-prompts', changefreq: 'monthly', priority: 0.7 },
  { path: '/tools/financial-planner', changefreq: 'monthly', priority: 0.7 },
  { path: '/tools/summer-programs', changefreq: 'monthly', priority: 0.6 },
  { path: '/tools/test-predictor', changefreq: 'monthly', priority: 0.6 },
  { path: '/faq', changefreq: 'monthly', priority: 0.5 },
  { path: '/about', changefreq: 'monthly', priority: 0.4 },
  { path: '/contact', changefreq: 'monthly', priority: 0.3 },
]

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function isoDate(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

function latest(dates: (string | null | undefined)[]): string | undefined {
  const valid = dates.map(isoDate).filter((d): d is string => !!d).sort()
  return valid.length ? valid[valid.length - 1] : undefined
}

export function renderUrlset(urls: SitemapUrl[]): string {
  const body = urls
    .map((u) => {
      const parts = [`<loc>${escapeXml(u.loc)}</loc>`]
      if (u.lastmod) parts.push(`<lastmod>${u.lastmod}</lastmod>`)
      if (u.changefreq) parts.push(`<changefreq>${u.changefreq}</changefreq>`)
      if (u.priority !== undefined) parts.push(`<priority>${u.priority.toFixed(1)}</priority>`)
      return `  <url>${parts.join('')}</url>`
    })
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}

export function renderSitemapIndex(lastmod?: string): string {
  const body = SITEMAP_IDS
    .map((id) => `  <sitemap><loc>${SITE_URL}/sitemap/${id}.xml</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</sitemap>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`
}

export class SitemapDataError extends Error {}

// Builds the URL list for one sitemap. Throws SitemapDataError when school data
// is unavailable so the route can answer 503 instead of caching an empty file.
export async function buildSitemap(id: SitemapId): Promise<SitemapUrl[]> {
  if (id === 'core') {
    return CORE_PATHS.map((p) => ({
      loc: `${SITE_URL}${p.path === '/' ? '/' : p.path}`,
      changefreq: p.changefreq,
      priority: p.priority,
    }))
  }

  if (id === 'places') {
    const places = await getPlacesForList()
    if (places.length === 0) throw new SitemapDataError('No places')
    return places
      .slice()
      .sort((a, b) => (a.rank_overall ?? 9999) - (b.rank_overall ?? 9999))
      .map((p) => ({
        loc: `${SITE_URL}/place/${p.slug}`,
        lastmod: isoDate(p.updated_at),
        changefreq: 'monthly' as const,
        priority: 0.8,
      }))
  }

  if (id === 'rankings') {
    const schools = await getAllSchools()
    const lastmod = latest(schools.map((s) => s.updated_at))
    return getAllRankingPages().map((page) => ({
      loc: `${SITE_URL}/rankings/${page.slug}`,
      lastmod,
      changefreq: 'monthly' as const,
      priority: 0.8,
    }))
  }

  // comparisons: the same generator that school pages use for their links.
  const [schools, top] = await Promise.all([getAllSchools(), getTopRankedSchools(30)])
  if (schools.length === 0 || top.length === 0) throw new SitemapDataError('No schools')
  const updated = new Map(schools.map((s) => [s.slug, s.updated_at]))
  const pairs = allLinkedComparisonPairs(
    schools.map((s) => ({ slug: s.slug, name: s.name })),
    top
  )
  return pairs.map((pair) => ({
    loc: `${SITE_URL}/vs/${pair.slug}`,
    lastmod: latest([updated.get(pair.schoolA), updated.get(pair.schoolB)]),
    changefreq: 'monthly' as const,
    priority: 0.6,
  }))
}
