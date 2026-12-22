import { unstable_cache } from 'next/cache'
import { supabaseAdmin } from '@/lib/supabase-server'
import { Place } from '@/types'
import { makeComparisonSlug } from '@/lib/comparisons-data'
import { STATE_NAMES } from '@/lib/rankings-data'

// Server-side reads of public place data so pages can ship real content and
// crawlable links in their HTML. List readers return an empty result on error
// so a data outage (or placeholder env vars during a build) never fails a page.
// Every sentence produced in this file is computed from stored columns only.

export const REVALIDATE_SECONDS = 3600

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

// Errors are thrown inside the cached function so a failed read is never cached.
const readAllPlaces = unstable_cache(
  async (): Promise<Place[]> => {
    const { data, error } = await supabaseAdmin.from('places').select('*').range(0, 499)
    if (error || !data) throw new Error(error?.message || 'No places data')
    return data.map((p) => formatListPlace(p as Record<string, any>))
  },
  ['places-all-v2'],
  { revalidate: REVALIDATE_SECONDS, tags: ['places'] }
)

export async function getPlacesForList(type?: string): Promise<Place[]> {
  try {
    const all = await readAllPlaces()
    return type ? all.filter((p) => p.type === type) : all
  } catch (error) {
    console.error('Server places list error:', error)
    return []
  }
}

export async function getAllSchools(): Promise<Place[]> {
  return getPlacesForList('school')
}

// ---------------------------------------------------------------------------
// Single place lookups
// ---------------------------------------------------------------------------

export type LookupStatus = 'ok' | 'not_found' | 'error'

export interface PlaceLookup<T> {
  status: LookupStatus
  data: T | null
}

export interface ProfileSection {
  id: string
  heading: string
  paragraphs: string[]
}

export interface SchoolProfileContent {
  summary: string
  sections: ProfileSection[]
  highlights: string[]
  guide: Record<string, string>
  prosAndCons: { pros: string[]; cons: string[] }
}

export interface PlaceDetail extends Place {
  guide?: Record<string, string>
  guideSections?: ProfileSection[]
  prosAndCons?: { pros: string[]; cons: string[] }
  profile?: SchoolProfileContent
}

function normalizePlaceRow(place: Record<string, any>): Place {
  return {
    ...place,
    tags: (parseJson(place.tags, []) as string[]) || [],
    metrics: (parseJson(place.metrics, {}) || {}) as Record<string, any>,
    scores: (parseJson(place.scores, {}) || {}) as Record<string, any>,
  } as Place
}

// Distinguishes "the database answered and the slug does not exist" from a
// genuine database or network error.
export async function getPlaceBySlug(slug: string): Promise<PlaceLookup<Place>> {
  try {
    const { data, error } = await supabaseAdmin
      .from('places')
      .select('*')
      .eq('slug', slug)
      .maybeSingle()
    if (error) {
      console.error('Place lookup error:', error)
      return { status: 'error', data: null }
    }
    if (!data) return { status: 'not_found', data: null }
    return { status: 'ok', data: normalizePlaceRow(data as Record<string, any>) }
  } catch (error) {
    console.error('Place lookup error:', error)
    return { status: 'error', data: null }
  }
}

export function attachProfile(place: Place, allSchools: Place[]): PlaceDetail {
  const profile = buildSchoolProfileContent(place, allSchools)
  return {
    ...place,
    guide: profile.guide,
    guideSections: profile.sections,
    prosAndCons: profile.prosAndCons,
    profile,
  }
}

// Shared by /place/[slug] and /api/places/[slug] so the server HTML and the
// client modal show exactly the same text.
export async function getPlaceDetail(slug: string): Promise<PlaceLookup<PlaceDetail>> {
  const [lookup, allSchools] = await Promise.all([getPlaceBySlug(slug), getAllSchools()])
  if (lookup.status !== 'ok' || !lookup.data) return { status: lookup.status, data: null }
  return { status: 'ok', data: attachProfile(lookup.data, allSchools) }
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

const GENERIC_NAMES = new Set([
  'university', 'college', 'school', 'medical', 'medicine', 'the university', 'state university',
  'medical school', 'medical college', 'school of medicine', 'college of medicine',
])

const STATE_NAME_SET = new Set(Object.values(STATE_NAMES).map((n) => n.toLowerCase()))

const MD_SUFFIXES = ['School of Medicine', 'College of Medicine', 'College of Human Medicine', 'Medical School']
const DO_SUFFIXES = ['College of Osteopathic Medicine', 'School of Osteopathic Medicine']

function isUsablePrefix(prefix: string): boolean {
  const p = prefix.trim()
  if (p.length < 4) return false
  const lower = p.toLowerCase()
  if (GENERIC_NAMES.has(lower)) return false
  // A bare state or city-like name ("Alabama", "New York") would read as a
  // different institution, so never shorten to one.
  if (STATE_NAME_SET.has(lower)) return false
  return true
}

function trimSuffix(name: string, suffixes: string[]): string | null {
  for (const suffix of suffixes) {
    const re = new RegExp(`^(.+?),?\\s+${suffix.replace(/ /g, '\\s+')}$`, 'i')
    const match = name.match(re)
    if (match) return match[1].replace(/,\s*$/, '').trim()
  }
  return null
}

function shortNameCandidate(school: { name: string; institution?: string | null }): string | null {
  const name = school.name.trim()
  const institution = (school.institution || '').trim().replace(/,\s*$/, '')

  // Use the stored institution only when the official name is exactly that
  // institution followed by a standard suffix, so it can't be misleading.
  if (institution && institution !== name && isUsablePrefix(institution)) {
    const rest = name.slice(institution.length).replace(/^,?\s+/, '')
    if (name.startsWith(institution) && MD_SUFFIXES.some((s) => s.toLowerCase() === rest.toLowerCase())) {
      return institution
    }
  }

  const mdTrim = trimSuffix(name, MD_SUFFIXES)
  if (mdTrim && isUsablePrefix(mdTrim)) return mdTrim

  // Osteopathic suffixes are dropped only when what remains clearly names a
  // university, so the school is still identifiable.
  const doTrim = trimSuffix(name, DO_SUFFIXES)
  if (doTrim && isUsablePrefix(doTrim) && /\bUniversity\b/.test(doTrim)) return doTrim

  return null
}

/**
 * Short, unambiguous display name for titles. Falls back to the full official
 * name whenever shortening could be confused with another school. Pass the
 * full school list as `peers` to enable collision checks.
 */
export function getShortSchoolName(
  school: { name: string; institution?: string | null },
  peers: { name: string; institution?: string | null }[] = []
): string {
  const candidate = shortNameCandidate(school)
  if (!candidate) return school.name

  for (const peer of peers) {
    if (peer.name === school.name) continue
    // Another school's name starts with the same words (for example two
    // campuses), so the short form would be ambiguous.
    if (peer.name === candidate || peer.name.startsWith(candidate + ' ') || peer.name.startsWith(candidate + ',')) {
      return school.name
    }
    if (shortNameCandidate(peer) === candidate) return school.name
    // The short form also appears inside another school's name (for example
    // "Cooper Medical School of Rowan University"), so it would be ambiguous.
    const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(`(^|\\s)${escaped}($|[\\s,])`).test(peer.name)) return school.name
  }
  return candidate
}

// DO detection: "Osteopathic" in the name, a standalone "COM" token, or a tag.
export function isOsteopathic(school: { name: string; tags?: string[] | null }): boolean {
  if (/osteopathic/i.test(school.name)) return true
  if (/\bCOM\b/.test(school.name)) return true
  const tags = (school.tags || []).map((t) => t.toLowerCase())
  return tags.includes('do') || tags.includes('osteopathic')
}

export function degreeLabel(school: { name: string; tags?: string[] | null }): 'MD' | 'DO' {
  return isOsteopathic(school) ? 'DO' : 'MD'
}

export function stateName(code: string | null | undefined): string {
  if (!code) return ''
  return STATE_NAMES[code] || code
}

// ---------------------------------------------------------------------------
// Number helpers
// ---------------------------------------------------------------------------

export function num(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

export function formatMoney(value: number): string {
  return `$${Math.round(value).toLocaleString('en-US')}`
}

export function formatNumber(value: number, digits = 0): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

function round(value: number, digits: number): number {
  const f = Math.pow(10, digits)
  return Math.round(value * f) / f
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((a, b) => a + b, 0) / values.length
}

// Share of values strictly below `value` (0 to 100).
function percentBelow(value: number, values: number[]): number {
  if (values.length === 0) return 0
  return Math.round((values.filter((v) => v < value).length / values.length) * 100)
}

function percentAbove(value: number, values: number[]): number {
  if (values.length === 0) return 0
  return Math.round((values.filter((v) => v > value).length / values.length) * 100)
}

export interface MetricSet {
  mcat: number[]
  gpa: number[]
  acceptance: number[]
  tuition: number[]
  col: number[]
  research: number[]
}

function metricValues(schools: Place[]): MetricSet {
  const pick = (key: string) =>
    schools.map((s) => num((s.metrics || {})[key])).filter((v): v is number => v !== null)
  return {
    mcat: pick('mcat_avg'),
    gpa: pick('gpa_avg'),
    acceptance: pick('acceptance_rate'),
    tuition: pick('tuition'),
    col: pick('col_index'),
    research: pick('research_output'),
  }
}

export interface GroupStats {
  count: number
  mdCount: number
  doCount: number
  publicCount: number
  privateCount: number
  avgMcat: number | null
  avgGpa: number | null
  avgAcceptance: number | null
  avgTuition: number | null
  minTuition: number | null
  maxTuition: number | null
}

export function computeGroupStats(schools: Place[]): GroupStats {
  const v = metricValues(schools)
  const doCount = schools.filter((s) => isOsteopathic(s)).length
  return {
    count: schools.length,
    mdCount: schools.length - doCount,
    doCount,
    publicCount: schools.filter((s) => (s.tags || []).includes('public')).length,
    privateCount: schools.filter((s) => (s.tags || []).includes('private')).length,
    avgMcat: average(v.mcat),
    avgGpa: average(v.gpa),
    avgAcceptance: average(v.acceptance),
    avgTuition: average(v.tuition),
    minTuition: v.tuition.length ? Math.min(...v.tuition) : null,
    maxTuition: v.tuition.length ? Math.max(...v.tuition) : null,
  }
}

// "1 osteopathic (DO) medical school", "3 MD and 2 DO medical schools", etc.
export function describeDegreeMix(mdCount: number, doCount: number): string {
  const total = mdCount + doCount
  if (total === 0) return 'no medical schools'
  if (doCount === 0) return `${mdCount} allopathic (MD) medical school${mdCount === 1 ? '' : 's'}`
  if (mdCount === 0) return `${doCount} osteopathic (DO) medical school${doCount === 1 ? '' : 's'}`
  return `${total} medical schools (${mdCount} MD and ${doCount} DO)`
}

function compareWord(diff: number, higher: string, lower: string, same = 'the same as'): string {
  if (diff > 0) return higher
  if (diff < 0) return lower
  return same
}

function settingLabel(tags: string[]): string | null {
  if (tags.includes('urban')) return 'urban'
  if (tags.includes('suburban')) return 'suburban'
  if (tags.includes('rural')) return 'rural'
  return null
}

function ownershipLabel(tags: string[]): string | null {
  if (tags.includes('public')) return 'public'
  if (tags.includes('private')) return 'private'
  return null
}

function focusLabel(tags: string[]): string | null {
  if (tags.includes('research-heavy')) return 'research-heavy'
  if (tags.includes('community-focused')) return 'community-focused'
  return null
}

function ordinalRank(rank: number): string {
  return `#${Math.round(rank)}`
}

// ---------------------------------------------------------------------------
// School profile content (C1)
// ---------------------------------------------------------------------------

/**
 * Builds the school-specific overview, admissions, cost, and comparison text
 * from stored columns and averages over MedStack's own rows. It never states
 * curriculum, hospital, class size, or match facts because those are not stored.
 */
export function buildSchoolProfileContent(place: Place, allSchools: Place[]): SchoolProfileContent {
  const tags = (place.tags || []) as string[]
  const m = (place.metrics || {}) as Record<string, any>
  const sc = (place.scores || {}) as Record<string, any>
  const schools = allSchools.length > 0 ? allSchools : [place]
  const national = metricValues(schools)
  const stateSchools = schools.filter((s) => s.state && s.state === place.state)
  const stateVals = metricValues(stateSchools)
  const stateStats = computeGroupStats(stateSchools)
  const stName = stateName(place.state)
  const location = [place.city, stName].filter(Boolean).join(', ')
  const total = schools.length
  const isSchool = place.type === 'school'
  const degree = degreeLabel(place)
  const degreeText = degree === 'DO' ? 'osteopathic (DO)' : 'allopathic (MD)'

  const mcat = num(m.mcat_avg)
  const gpa = num(m.gpa_avg)
  const acc = num(m.acceptance_rate)
  const tuition = num(m.tuition)
  const col = num(m.col_index)
  const research = num(m.research_output)
  const rank = num(place.rank_overall)

  const natMcat = average(national.mcat)
  const natGpa = average(national.gpa)
  const natAcc = average(national.acceptance)
  const natTuition = average(national.tuition)
  const natCol = average(national.col)
  const stMcat = average(stateVals.mcat)
  const stTuition = average(stateVals.tuition)

  const sections: ProfileSection[] = []
  const highlights: string[] = []
  const pros: string[] = []
  const cons: string[] = []

  // Overview -----------------------------------------------------------------
  const overview: string[] = []
  const ownership = ownershipLabel(tags)
  const setting = settingLabel(tags)
  const focus = focusLabel(tags)
  const kind = isSchool ? `${degreeText} medical school` : place.type === 'residency' ? 'residency program' : 'rotation site'
  overview.push(
    `${place.name} is ${ownership ? `a ${ownership} ` : 'a '}${kind}${location ? ` in ${location}` : ''}.`
  )
  if (rank !== null && isSchool) {
    overview.push(`It is ranked ${ordinalRank(rank)} of ${total} schools in MedStack's overall ranking.`)
  }
  const profileBits: string[] = []
  if (setting) profileBits.push(`its setting as ${setting}`)
  if (focus) profileBits.push(`its focus as ${focus}`)
  if (profileBits.length) overview.push(`MedStack classifies ${profileBits.join(' and ')}.`)
  if (isSchool && stateSchools.length > 0 && stName) {
    overview.push(
      stateSchools.length === 1
        ? `It is the only medical school in ${stName} in MedStack's dataset.`
        : `It is one of ${describeDegreeMix(stateStats.mdCount, stateStats.doCount)} in ${stName} that MedStack tracks.`
    )
  }
  if (m.img_friendly === true) overview.push('MedStack marks this school as IMG-friendly.')
  sections.push({ id: 'overview', heading: 'Overview', paragraphs: [overview.join(' ')] })

  // Admissions ---------------------------------------------------------------
  const admissions: string[] = []
  if (mcat !== null && natMcat !== null) {
    const diff = round(mcat - natMcat, 1)
    let s = `The average MCAT score is ${formatNumber(mcat)}, ${Math.abs(diff)} point${Math.abs(diff) === 1 ? '' : 's'} ${compareWord(diff, 'above', 'below')} the average of ${formatNumber(natMcat, 1)} across the ${national.mcat.length} schools MedStack tracks`
    if (stMcat !== null && stateVals.mcat.length > 1) {
      const sd = round(mcat - stMcat, 1)
      s += sd === 0 ? `, and equal to the ${stName} average.` : `, and ${Math.abs(sd)} ${compareWord(sd, 'above', 'below')} the ${stName} average of ${formatNumber(stMcat, 1)}.`
    } else {
      s += '.'
    }
    admissions.push(s)
    const higherThan = percentBelow(mcat, national.mcat)
    if (higherThan >= 75) {
      highlights.push(`Average MCAT of ${formatNumber(mcat)} is higher than ${higherThan}% of schools in MedStack's data.`)
      cons.push(`Competitive MCAT profile (average ${formatNumber(mcat)})`)
    } else if (percentAbove(mcat, national.mcat) >= 75) {
      highlights.push(`Average MCAT of ${formatNumber(mcat)} is lower than ${percentAbove(mcat, national.mcat)}% of schools in MedStack's data.`)
      pros.push(`More accessible MCAT profile (average ${formatNumber(mcat)})`)
    }
  }
  if (gpa !== null && natGpa !== null) {
    const diff = round(gpa - natGpa, 2)
    admissions.push(
      `The average GPA is ${gpa.toFixed(2)}, ${diff === 0 ? 'equal to' : `${Math.abs(diff).toFixed(2)} ${compareWord(diff, 'above', 'below')}`} the dataset average of ${natGpa.toFixed(2)}.`
    )
  }
  if (acc !== null && natAcc !== null) {
    const moreSelectiveThan = percentAbove(acc, national.acceptance)
    admissions.push(
      `Its acceptance rate is ${formatNumber(acc, acc % 1 === 0 ? 0 : 1)}%, compared with an average of ${formatNumber(natAcc, 1)}% across MedStack's schools, which makes it more selective than ${moreSelectiveThan}% of them.`
    )
    if (moreSelectiveThan >= 75) {
      highlights.push(`Acceptance rate of ${acc}% is among the lowest quarter of schools in MedStack's data.`)
      cons.push(`Highly selective admissions (${acc}% acceptance rate)`)
    } else if (percentBelow(acc, national.acceptance) >= 75) {
      highlights.push(`Acceptance rate of ${acc}% is among the highest quarter of schools in MedStack's data.`)
      pros.push(`Higher acceptance rate than most schools (${acc}%)`)
    }
  }
  if (admissions.length) {
    sections.push({ id: 'admissions', heading: 'Admissions Profile', paragraphs: admissions })
  }

  // Costs --------------------------------------------------------------------
  const costs: string[] = []
  if (tuition !== null) {
    if (tuition === 0) {
      costs.push('Listed annual tuition is $0 in MedStack\'s data.')
      pros.push('Listed tuition of $0')
    } else if (natTuition !== null) {
      const diff = tuition - natTuition
      let s = `Listed annual tuition is ${formatMoney(tuition)}, ${formatMoney(Math.abs(diff))} ${compareWord(diff, 'above', 'below')} the dataset average of ${formatMoney(natTuition)}`
      if (stTuition !== null && stateVals.tuition.length > 1) {
        const sd = tuition - stTuition
        s += ` and ${formatMoney(Math.abs(sd))} ${compareWord(sd, 'above', 'below')} the ${stName} average of ${formatMoney(stTuition)}.`
      } else {
        s += '.'
      }
      costs.push(s)
      costs.push(`At that rate, four years of tuition alone comes to about ${formatMoney(tuition * 4)}, before living expenses, fees, or financial aid.`)
      const cheaperThan = percentAbove(tuition, national.tuition)
      if (cheaperThan >= 75) {
        highlights.push(`Tuition is lower than ${cheaperThan}% of schools in MedStack's data.`)
        pros.push(`Tuition below most schools (${formatMoney(tuition)} per year)`)
      } else if (percentBelow(tuition, national.tuition) >= 75) {
        cons.push(`Tuition above most schools (${formatMoney(tuition)} per year)`)
      }
    }
  }
  if (col !== null && natCol !== null && col > 0) {
    const diff = col - natCol
    costs.push(
      `The estimated monthly cost of living stored for its area is ${formatMoney(col)}, ${formatMoney(Math.abs(diff))} ${compareWord(diff, 'above', 'below')} the dataset average of ${formatMoney(natCol)}.`
    )
    if (percentBelow(col, national.col) >= 75) cons.push(`Higher cost of living than most schools (${formatMoney(col)} per month)`)
    else if (percentAbove(col, national.col) >= 75) pros.push(`Lower cost of living than most schools (${formatMoney(col)} per month)`)
  }
  if (costs.length) sections.push({ id: 'costs', heading: 'Tuition and Cost of Living', paragraphs: costs })

  // MedStack composite scores ------------------------------------------------
  const scoreParts: string[] = []
  const qt = num(sc.quality_of_training)
  const ms = num(sc.match_strength)
  const cm = num(sc.community_score)
  const ls = num(sc.lifestyle)
  const bo = num(sc.burnout)
  if (qt !== null) scoreParts.push(`training quality ${qt}`)
  if (ms !== null) scoreParts.push(`match strength ${ms}`)
  if (cm !== null) scoreParts.push(`community ${cm}`)
  if (ls !== null) scoreParts.push(`lifestyle ${ls}`)
  if (bo !== null) scoreParts.push(`burnout ${bo} (lower is better)`)
  const scoreText: string[] = []
  if (scoreParts.length) {
    scoreText.push(`MedStack composite scores on a 0 to 10 scale: ${scoreParts.join(', ')}.`)
    if (qt !== null && ms !== null && cm !== null && ls !== null) {
      const own = (qt + ms + cm + ls) / 4
      const all = schools
        .map((s) => {
          const x = (s.scores || {}) as Record<string, any>
          const vals = [num(x.quality_of_training), num(x.match_strength), num(x.community_score), num(x.lifestyle)]
          return vals.every((v) => v !== null) ? (vals as number[]).reduce((a, b) => a + b, 0) / 4 : null
        })
        .filter((v): v is number => v !== null)
      const avgAll = average(all)
      if (avgAll !== null) {
        scoreText.push(
          `Its average across training quality, match strength, community, and lifestyle is ${own.toFixed(1)}, versus ${avgAll.toFixed(1)} for all schools in the dataset.`
        )
      }
    }
    if (qt !== null && qt >= 9) pros.push(`Training quality score of ${qt}/10 (MedStack composite)`)
    if (ms !== null && ms >= 9) pros.push(`Match strength score of ${ms}/10 (MedStack composite)`)
    if (bo !== null && bo >= 8) cons.push(`Burnout score of ${bo}/10 (MedStack composite, lower is better)`)
    if (ls !== null && ls <= 5) cons.push(`Lifestyle score of ${ls}/10 (MedStack composite)`)
  }
  if (research !== null && national.research.length) {
    const higherThan = percentBelow(research, national.research)
    scoreText.push(`Its research output score is ${research} of 10, higher than ${higherThan}% of schools in MedStack's data.`)
    if (higherThan >= 75) pros.push(`Research output score of ${research}/10`)
  }
  if (scoreText.length) sections.push({ id: 'scores', heading: 'MedStack Scores', paragraphs: scoreText })

  // Summary sentence used near the top of the page.
  const summaryBits: string[] = []
  if (mcat !== null) summaryBits.push(`average MCAT ${formatNumber(mcat)}`)
  if (gpa !== null) summaryBits.push(`average GPA ${gpa.toFixed(2)}`)
  if (acc !== null) summaryBits.push(`${acc}% acceptance rate`)
  if (tuition !== null) summaryBits.push(`${formatMoney(tuition)} listed annual tuition`)
  const summary = `${place.name} is ${ownership ? `a ${ownership} ` : 'a '}${kind}${location ? ` in ${location}` : ''}${summaryBits.length ? `: ${summaryBits.join(', ')}` : ''}.`

  if (pros.length === 0) pros.push('No metric stands out above most schools in MedStack\'s data')
  if (cons.length === 0) cons.push('No metric stands out below most schools in MedStack\'s data')

  const guide: Record<string, string> = {}
  for (const section of sections) guide[section.id] = section.paragraphs.join(' ')

  return { summary, sections, highlights, guide, prosAndCons: { pros, cons } }
}

// Fits sentences into a meta description without cutting one in half.
export function fitDescription(parts: string[], max = 160): string {
  let out = ''
  for (const part of parts) {
    const next = out ? `${out} ${part}` : part
    if (next.length > max) {
      if (!out) return part.slice(0, max - 1).trimEnd() + '.'
      continue
    }
    out = next
  }
  return out
}

// ---------------------------------------------------------------------------
// Links and comparison pairs
// ---------------------------------------------------------------------------

export interface LinkedSchool {
  slug: string
  name: string
}

export interface ComparisonLink {
  href: string
  label: string
}

// The top 30 ranked schools anchor the comparison pages.
export async function getTopRankedSchools(limit = 30): Promise<LinkedSchool[]> {
  const schools = await getAllSchools()
  return schools
    .filter((s) => s.rank_overall !== null && s.rank_overall !== undefined)
    .sort((a, b) => (a.rank_overall as number) - (b.rank_overall as number))
    .slice(0, limit)
    .map((s) => ({ slug: s.slug, name: s.name }))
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

// The exact links each /place/ page renders: the school paired with every top
// school other than itself.
export function comparisonsForSchool(school: LinkedSchool, schools: LinkedSchool[]): ComparisonLink[] {
  return schools
    .filter((s) => s.slug !== school.slug)
    .map((s) => ({
      href: `/vs/${makeComparisonSlug(school.slug, s.slug)}`,
      label: `${school.name} vs ${s.name}`,
    }))
}

export interface ComparisonPairEntry {
  slug: string
  schoolA: string
  schoolB: string
}

/**
 * Every /vs/ page linked from the site: the union of comparisonsForSchool over
 * all schools (top 30 among themselves plus every other school paired with the
 * top 30), deduplicated by canonical slug and sorted.
 */
export function allLinkedComparisonPairs(schools: LinkedSchool[], top: LinkedSchool[]): ComparisonPairEntry[] {
  const seen = new Map<string, ComparisonPairEntry>()
  for (const school of schools) {
    for (const other of top) {
      if (other.slug === school.slug) continue
      // Same slug construction as comparisonsForSchool, so links and sitemap match.
      const slug = makeComparisonSlug(school.slug, other.slug)
      if (seen.has(slug)) continue
      const [first, second] = [school.slug, other.slug].sort()
      seen.set(slug, { slug, schoolA: first, schoolB: second })
    }
  }
  return Array.from(seen.values()).sort((x, y) => x.slug.localeCompare(y.slug))
}
