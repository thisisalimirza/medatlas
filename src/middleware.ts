import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Decides real HTTP 404s and canonical redirects for /place/[slug] and
// /vs/[slug] before rendering starts. The root loading.tsx wraps every page in
// a Suspense boundary, so a notFound() or redirect() thrown inside the page
// can only produce a 200 with a noindex tag. Here we know the answer up front.
//
// Only acts when the database answers. On any data error the request passes
// through unchanged and the page's own fallback handles it.

const CACHE_TTL_MS = 10 * 60 * 1000

let cache: { at: number; types: Map<string, string> } | null = null
let inflight: Promise<Map<string, string> | null> | null = null

async function loadPlaceTypes(): Promise<Map<string, string> | null> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.types
  if (inflight) return inflight

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null

  inflight = (async () => {
    try {
      const res = await fetch(`${url}/rest/v1/places?select=slug,type`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: 'no-store',
      })
      if (!res.ok) return null
      const rows = (await res.json()) as { slug: string; type: string }[]
      if (!Array.isArray(rows) || rows.length === 0) return null
      const types = new Map(rows.map((r) => [r.slug, r.type]))
      cache = { at: Date.now(), types }
      return types
    } catch {
      return null
    } finally {
      inflight = null
    }
  })()
  return inflight
}

function notFoundResponse(req: NextRequest) {
  // Rewrite to a path with no route so Next renders not-found.tsx with a 404.
  return NextResponse.rewrite(new URL('/__not-found', req.url), { status: 404 })
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const match = pathname.match(/^\/(place|vs)\/([^/]+)\/?$/)
  if (!match) return NextResponse.next()

  const [, section, rawSlug] = match
  const slug = decodeURIComponent(rawSlug)
  const types = await loadPlaceTypes()
  if (!types) return NextResponse.next()

  if (section === 'place') {
    return types.has(slug) ? NextResponse.next() : notFoundResponse(req)
  }

  // /vs/{a}-vs-{b}: both must be schools, and the URL must use sorted order.
  const vsIndex = slug.indexOf('-vs-')
  if (vsIndex === -1) return notFoundResponse(req)
  const a = slug.slice(0, vsIndex)
  const b = slug.slice(vsIndex + 4)
  if (!a || !b || a === b || types.get(a) !== 'school' || types.get(b) !== 'school') {
    return notFoundResponse(req)
  }
  const [first, second] = [a, b].sort()
  const canonical = `${first}-vs-${second}`
  if (canonical !== slug) {
    const target = req.nextUrl.clone()
    target.pathname = `/vs/${canonical}`
    return NextResponse.redirect(target, 308)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/place/:slug*', '/vs/:slug*'],
}
