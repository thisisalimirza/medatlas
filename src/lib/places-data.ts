import { supabaseAdmin } from '@/lib/supabase-server'
import { Place } from '@/types'
import { makeComparisonSlug } from '@/lib/comparisons-data'

// Server-side reads of public place data so pages can ship real content and
// crawlable links in their HTML. Every function returns an empty result on
// error so a data outage falls back to the existing client-side loading.

function parseJson(value: unknown, fallback: unknown) {
  if (!value) return fallback
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return fallback
    }
  }
  return value
}

// Mirrors the formatting in /api/supabase/places so server-rendered cards
// receive the same shape the client fetch produces.
function formatListPlace(place: Record<string, any>): Place {
  const metrics = (parseJson(place.metrics, {}) || {}) as Record<string, any>
  return {
    id: place.id,
    slug: place.slug,
    name: place.name,
    type: place.type,
    institution: place.institution,
    city: place.city,
    state: place.state,
    country: place.country,
    lat: place.lat,
    lng: place.lng,
    photo_url: place.photo_url,
    tags: (parseJson(place.tags, []) as string[]) || [],
    rank_overall: place.rank_overall,
    scores: parseJson(place.scores, {}) || {},
    metrics,
    tuition_in_state: metrics.tuition_in_state,
    tuition_out_state: metrics.tuition_out_state,
    mcat_avg: metrics.mcat_avg,
    gpa_avg: metrics.gpa_avg,
    acceptance_rate: metrics.acceptance_rate,
    match_rate: metrics.match_rate,
    img_friendly: metrics.img_friendly || false,
    created_at: place.created_at,
    updated_at: place.updated_at,
  } as unknown as Place
}

export async function getPlacesForList(type?: string): Promise<Place[]> {
  try {
    let query = supabaseAdmin.from('places').select('*').range(0, 499)
    if (type) query = query.eq('type', type)
    const { data, error } = await query
    if (error || !data) return []
    return data.map((p) => formatListPlace(p as Record<string, any>))
  } catch (error) {
    console.error('Server places list error:', error)
    return []
  }
}

export interface PlaceDetail extends Place {
  guide?: Record<string, string>
  prosAndCons?: { pros: string[]; cons: string[] }
}

// Mirrors /api/places/[slug], including the generated guide and pros/cons text,
// so the modal shows the same content before its own fetch completes.
export async function getPlaceDetail(slug: string): Promise<PlaceDetail | null> {
  try {
    const { data: place, error } = await supabaseAdmin
      .from('places')
      .select('*')
      .eq('slug', slug)
      .single()
    if (error || !place) return null

    const tags = (parseJson(place.tags, []) as string[]) || []
    const metrics = (parseJson(place.metrics, {}) || {}) as Record<string, any>
    const scores = (parseJson(place.scores, {}) || {}) as Record<string, any>

    return {
      ...place,
      tags,
      metrics,
      scores,
      guide: {
        overview: `${place.name} is located in ${place.location_city}, ${place.location_state}. Known for its ${tags.includes('research-heavy') ? 'research excellence' : 'clinical training'}.`,
        curriculum: 'Traditional 4-year curriculum with integrated clinical experiences.',
        rotations: 'Core rotations in internal medicine, surgery, pediatrics, obstetrics/gynecology, psychiatry, and family medicine.',
        residencyMatching: `Strong match rates with ${scores.match_strength || 8}/10 match strength score.`,
      },
      prosAndCons: {
        pros: [
          tags.includes('urban') ? 'Urban location with diverse patient population' : 'Quieter suburban environment',
          (scores.quality_of_training || 7) >= 8 ? 'Excellent clinical training' : 'Solid clinical foundation',
          (metrics.tuition || place.tuition_in_state || 0) === 0 ? 'Tuition-free education' : (metrics.tuition || place.tuition_in_state || 0) < 40000 ? 'Affordable tuition' : 'Comprehensive financial aid',
        ],
        cons: [
          (scores.burnout || 4) >= 6 ? 'Higher stress environment' : 'Moderate workload',
          (metrics.col_index || 2500) > 3500 ? 'High cost of living' : 'Manageable living costs',
          (scores.community_score || 7) < 7 ? 'Less community support' : 'Competitive peer environment',
        ],
      },
    } as PlaceDetail
  } catch (error) {
    console.error('Server place detail error:', error)
    return null
  }
}

export interface LinkedSchool {
  slug: string
  name: string
}

export interface ComparisonLink {
  href: string
  label: string
}

// The top 30 ranked schools are the ones the sitemap pairs into /vs/ pages.
export async function getTopRankedSchools(limit = 30): Promise<LinkedSchool[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from('places')
      .select('slug, name')
      .eq('type', 'school')
      .not('rank_overall', 'is', null)
      .order('rank_overall', { ascending: true })
      .limit(limit)
    if (error || !data) return []
    return data as LinkedSchool[]
  } catch (error) {
    console.error('Server top schools error:', error)
    return []
  }
}

export function comparisonsAmong(schools: LinkedSchool[]): ComparisonLink[] {
  const links: ComparisonLink[] = []
  for (let i = 0; i < schools.length; i++) {
    for (let j = i + 1; j < schools.length; j++) {
      links.push({
        href: `/vs/${makeComparisonSlug(schools[i].slug, schools[j].slug)}`,
        label: `${schools[i].name} vs ${schools[j].name}`,
      })
    }
  }
  return links
}

export function comparisonsForSchool(school: LinkedSchool, schools: LinkedSchool[]): ComparisonLink[] {
  return schools
    .filter((s) => s.slug !== school.slug)
    .map((s) => ({
      href: `/vs/${makeComparisonSlug(school.slug, s.slug)}`,
      label: `${school.name} vs ${s.name}`,
    }))
}
