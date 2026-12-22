import { buildSitemap, renderUrlset, SITEMAP_HEADERS, SITEMAP_IDS, SitemapId } from '@/lib/sitemaps'

// Rendered per request (school data is cached for an hour in places-data) and
// cached at the CDN through Cache-Control, so a build with placeholder env vars
// never bakes an empty sitemap.
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const match = id.match(/^([a-z]+)\.xml$/)
  const key = match?.[1] as SitemapId | undefined

  if (!key || !SITEMAP_IDS.includes(key)) {
    return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  }

  try {
    const urls = await buildSitemap(key)
    return new Response(renderUrlset(urls), { headers: SITEMAP_HEADERS })
  } catch (error) {
    console.error(`Sitemap ${key} error:`, error)
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '300' },
    })
  }
}
