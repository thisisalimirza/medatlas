import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import Link from 'next/link'
import { parseComparisonSlug, makeComparisonSlug } from '@/lib/comparisons-data'
import {
  comparisonsAmong,
  fitDescription,
  formatMoney,
  formatNumber,
  getAllSchools,
  getShortSchoolName,
  getTopRankedSchools,
  degreeLabel,
  num,
  stateName,
} from '@/lib/places-data'
import { getStateRankingSlug } from '@/lib/rankings-data'
import { Place } from '@/types'
import Header from '@/components/Header'
import { BreadcrumbJsonLd, JsonLd } from '@/components/StructuredData'

interface PageProps {
  params: Promise<{ slug: string }>
}

// Refresh comparison data daily; unknown pairs render on demand.
export const revalidate = 86400

// Pre-build the 435 comparisons among the top 30 schools; the rest render on demand.
export async function generateStaticParams() {
  const top = await getTopRankedSchools(30)
  return comparisonsAmong(top).map((c) => ({ slug: c.href.replace('/vs/', '') }))
}

type Resolved =
  | { kind: 'ok'; a: Place; b: Place; schools: Place[] }
  | { kind: 'not_found' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error' }

async function resolve(slug: string): Promise<Resolved> {
  const parsed = parseComparisonSlug(slug)
  if (!parsed || parsed.schoolA === parsed.schoolB) return { kind: 'not_found' }
  const schools = await getAllSchools()
  if (schools.length === 0) return { kind: 'error' }
  const a = schools.find((s) => s.slug === parsed.schoolA)
  const b = schools.find((s) => s.slug === parsed.schoolB)
  if (!a || !b) return { kind: 'not_found' }
  const canonical = makeComparisonSlug(a.slug, b.slug)
  if (canonical !== slug) return { kind: 'redirect', to: `/vs/${canonical}` }
  return { kind: 'ok', a, b, schools }
}

function metric(p: Place, key: string): number | null {
  return num(((p.metrics || {}) as Record<string, unknown>)[key])
}

function score(p: Place, key: string): number | null {
  return num(((p.scores || {}) as Record<string, unknown>)[key])
}

function ownership(p: Place): string {
  const tags = p.tags || []
  if (tags.includes('private')) return 'Private'
  if (tags.includes('public')) return 'Public'
  return 'Not listed'
}

function setting(p: Place): string {
  const tags = p.tags || []
  if (tags.includes('urban')) return 'Urban'
  if (tags.includes('suburban')) return 'Suburban'
  if (tags.includes('rural')) return 'Rural'
  return 'Not listed'
}

function focus(p: Place): string {
  const tags = p.tags || []
  if (tags.includes('research-heavy')) return 'Research-heavy'
  if (tags.includes('community-focused')) return 'Community-focused'
  return 'Not listed'
}

function fmt(val: number | null, type: 'money' | 'pct' | 'num' | 'gpa' | 'score'): string {
  if (val == null) return 'N/A'
  switch (type) {
    case 'money': return formatMoney(val)
    case 'pct': return `${val}%`
    case 'gpa': return val.toFixed(2)
    case 'num': return formatNumber(val)
    case 'score': return `${val}/10`
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const r = await resolve(slug)
  if (r.kind === 'not_found') notFound()
  if (r.kind === 'redirect') permanentRedirect(r.to)
  if (r.kind === 'error') {
    return {
      title: 'Medical School Comparison',
      robots: { index: false, follow: true },
      alternates: { canonical: `https://mymedstack.com/vs/${slug}` },
    }
  }

  const { a, b, schools } = r
  const shortA = getShortSchoolName(a, schools)
  const shortB = getShortSchoolName(b, schools)
  const title = `${shortA} vs ${shortB}: Medical School Comparison`

  const parts: string[] = [`${shortA} vs ${shortB}:`]
  const mA = metric(a, 'mcat_avg'), mB = metric(b, 'mcat_avg')
  const accA = metric(a, 'acceptance_rate'), accB = metric(b, 'acceptance_rate')
  const tA = metric(a, 'tuition'), tB = metric(b, 'tuition')
  const facts: string[] = []
  if (mA !== null && mB !== null) facts.push(`MCAT ${formatNumber(mA)} vs ${formatNumber(mB)}`)
  if (accA !== null && accB !== null) facts.push(`acceptance ${accA}% vs ${accB}%`)
  if (tA !== null && tB !== null) facts.push(`tuition ${formatMoney(tA)} vs ${formatMoney(tB)}`)
  parts[0] = facts.length ? `${shortA} vs ${shortB}: ${facts.join(', ')}.` : `Compare ${shortA} and ${shortB}.`
  const description = fitDescription([
    parts[0],
    'Side-by-side GPA, costs, and MedStack scores.',
    'Compare the two medical schools on MedStack.',
  ])

  return {
    title,
    description,
    alternates: { canonical: `https://mymedstack.com/vs/${slug}` },
    openGraph: {
      title: `${title} | MedStack`,
      description,
      url: `https://mymedstack.com/vs/${slug}`,
      type: 'website',
      siteName: 'MedStack',
    },
  }
}

interface Row {
  label: string
  valA: string
  valB: string
  aNum?: number | null
  bNum?: number | null
  lowerWins?: boolean
}

export default async function ComparisonPage({ params }: PageProps) {
  const { slug } = await params
  const r = await resolve(slug)
  if (r.kind === 'not_found') notFound()
  if (r.kind === 'redirect') permanentRedirect(r.to)
  if (r.kind === 'error') {
    // Data temporarily unavailable. Throwing keeps any previously cached page.
    throw new Error('Comparison data unavailable')
  }

  const { a: schoolA, b: schoolB, schools } = r
  const shortA = getShortSchoolName(schoolA, schools)
  const shortB = getShortSchoolName(schoolB, schools)

  const mcatA = metric(schoolA, 'mcat_avg'), mcatB = metric(schoolB, 'mcat_avg')
  const gpaA = metric(schoolA, 'gpa_avg'), gpaB = metric(schoolB, 'gpa_avg')
  const accA = metric(schoolA, 'acceptance_rate'), accB = metric(schoolB, 'acceptance_rate')
  const tuitionA = metric(schoolA, 'tuition'), tuitionB = metric(schoolB, 'tuition')
  const colA = metric(schoolA, 'col_index'), colB = metric(schoolB, 'col_index')
  const resA = metric(schoolA, 'research_output'), resB = metric(schoolB, 'research_output')
  const imgA = ((schoolA.metrics || {}) as Record<string, unknown>).img_friendly === true
  const imgB = ((schoolB.metrics || {}) as Record<string, unknown>).img_friendly === true
  const rankA = num(schoolA.rank_overall), rankB = num(schoolB.rank_overall)

  const scoreKeys: { key: string; label: string; lowerWins?: boolean }[] = [
    { key: 'quality_of_training', label: 'Training Quality Score' },
    { key: 'match_strength', label: 'Match Strength Score' },
    { key: 'lifestyle', label: 'Lifestyle Score' },
    { key: 'community_score', label: 'Community Score' },
    { key: 'burnout', label: 'Burnout Score (lower is better)', lowerWins: true },
  ]

  const rows: Row[] = [
    { label: 'MedStack Overall Rank', valA: rankA ? `#${rankA}` : 'N/A', valB: rankB ? `#${rankB}` : 'N/A', aNum: rankA, bNum: rankB, lowerWins: true },
    { label: 'Location', valA: `${schoolA.city}, ${schoolA.state}`, valB: `${schoolB.city}, ${schoolB.state}` },
    { label: 'Degree', valA: degreeLabel(schoolA), valB: degreeLabel(schoolB) },
    { label: 'School Type', valA: ownership(schoolA), valB: ownership(schoolB) },
    { label: 'Setting', valA: setting(schoolA), valB: setting(schoolB) },
    { label: 'Focus', valA: focus(schoolA), valB: focus(schoolB) },
    { label: 'Acceptance Rate', valA: fmt(accA, 'pct'), valB: fmt(accB, 'pct'), aNum: accA, bNum: accB, lowerWins: true },
    { label: 'Average MCAT', valA: fmt(mcatA, 'num'), valB: fmt(mcatB, 'num'), aNum: mcatA, bNum: mcatB },
    { label: 'Average GPA', valA: fmt(gpaA, 'gpa'), valB: fmt(gpaB, 'gpa'), aNum: gpaA, bNum: gpaB },
    { label: 'Listed Annual Tuition', valA: fmt(tuitionA, 'money'), valB: fmt(tuitionB, 'money'), aNum: tuitionA, bNum: tuitionB, lowerWins: true },
    { label: 'Monthly Cost of Living', valA: fmt(colA, 'money'), valB: fmt(colB, 'money'), aNum: colA, bNum: colB, lowerWins: true },
    { label: 'Research Output Score', valA: fmt(resA, 'score'), valB: fmt(resB, 'score'), aNum: resA, bNum: resB },
    ...scoreKeys.map((s) => {
      const va = score(schoolA, s.key), vb = score(schoolB, s.key)
      return { label: s.label, valA: fmt(va, 'score'), valB: fmt(vb, 'score'), aNum: va, bNum: vb, lowerWins: s.lowerWins }
    }),
    { label: 'IMG Friendly', valA: imgA ? 'Yes' : 'No', valB: imgB ? 'Yes' : 'No' },
  ]

  // Rows where one school has the better value, by the row's direction.
  const advantagesA: string[] = []
  const advantagesB: string[] = []
  rows.forEach((row) => {
    if (row.aNum == null || row.bNum == null || row.aNum === row.bNum) return
    const aWins = row.lowerWins ? row.aNum < row.bNum : row.aNum > row.bNum
    if (aWins) advantagesA.push(row.label)
    else advantagesB.push(row.label)
  })

  // Exact computed differences ---------------------------------------------
  const differences: { heading: string; text: string }[] = []

  if (mcatA !== null && mcatB !== null) {
    const d = Math.round(Math.abs(mcatA - mcatB) * 10) / 10
    differences.push({
      heading: 'MCAT',
      text: d === 0
        ? `Both schools report the same average MCAT score of ${formatNumber(mcatA)}.`
        : `The average MCAT at ${mcatA > mcatB ? shortA : shortB} is ${d} point${d === 1 ? '' : 's'} higher (${formatNumber(Math.max(mcatA, mcatB))} vs ${formatNumber(Math.min(mcatA, mcatB))}).`,
    })
  }
  if (gpaA !== null && gpaB !== null) {
    const d = Math.abs(gpaA - gpaB)
    differences.push({
      heading: 'GPA',
      text: d < 0.005
        ? `Both schools report the same average GPA of ${gpaA.toFixed(2)}.`
        : `The average GPA at ${gpaA > gpaB ? shortA : shortB} is ${d.toFixed(2)} higher (${Math.max(gpaA, gpaB).toFixed(2)} vs ${Math.min(gpaA, gpaB).toFixed(2)}).`,
    })
  }
  if (accA !== null && accB !== null) {
    const d = Math.round(Math.abs(accA - accB) * 10) / 10
    const lower = accA < accB ? shortA : shortB
    const ratio = Math.min(accA, accB) > 0 ? Math.max(accA, accB) / Math.min(accA, accB) : null
    differences.push({
      heading: 'Acceptance Rate',
      text: d === 0
        ? `Both schools list a ${accA}% acceptance rate.`
        : `${lower} is more selective, with an acceptance rate ${d} percentage points lower (${Math.min(accA, accB)}% vs ${Math.max(accA, accB)}%)${ratio && ratio >= 1.5 ? `. The other school admits about ${ratio.toFixed(1)} times as large a share of applicants` : ''}.`,
    })
  }
  if (tuitionA !== null && tuitionB !== null) {
    const d = Math.abs(tuitionA - tuitionB)
    const cheaper = tuitionA < tuitionB ? shortA : shortB
    differences.push({
      heading: 'Tuition',
      text: d === 0
        ? `Both schools list the same annual tuition of ${formatMoney(tuitionA)}.`
        : `${cheaper} lists ${formatMoney(d)} less in annual tuition (${formatMoney(Math.min(tuitionA, tuitionB))} vs ${formatMoney(Math.max(tuitionA, tuitionB))}). Over four years that is an estimated ${formatMoney(d * 4)} difference in tuition alone (${formatMoney(Math.min(tuitionA, tuitionB) * 4)} vs ${formatMoney(Math.max(tuitionA, tuitionB) * 4)}), before fees, living costs, or aid.`,
    })
  }
  if (colA !== null && colB !== null && colA > 0 && colB > 0) {
    const d = Math.abs(colA - colB)
    differences.push({
      heading: 'Cost of Living',
      text: d === 0
        ? `Both areas have the same estimated monthly cost of living (${formatMoney(colA)}).`
        : `The estimated monthly cost of living near ${colA < colB ? shortA : shortB} is ${formatMoney(d)} lower (${formatMoney(Math.min(colA, colB))} vs ${formatMoney(Math.max(colA, colB))}), about ${formatMoney(d * 12)} per year.`,
    })
  }

  const scoreDiffs = scoreKeys
    .map((s) => {
      const va = score(schoolA, s.key), vb = score(schoolB, s.key)
      if (va === null || vb === null) return null
      const name = s.label.replace(' (lower is better)', '').replace(' Score', '').toLowerCase()
      if (va === vb) return `both score ${va} on ${name}`
      const better = s.lowerWins ? (va < vb ? shortA : shortB) : (va > vb ? shortA : shortB)
      const gap = Math.abs(va - vb)
      return s.lowerWins
        ? `${better} has the lower burnout score by ${gap} point${gap === 1 ? '' : 's'} (${Math.min(va, vb)} vs ${Math.max(va, vb)})`
        : `${better} leads on ${name} by ${gap} point${gap === 1 ? '' : 's'} (${Math.max(va, vb)} vs ${Math.min(va, vb)})`
    })
    .filter((x): x is string => x !== null)
  if (scoreDiffs.length) {
    differences.push({
      heading: 'MedStack Composite Scores',
      text: `On MedStack's 0 to 10 composite scores, ${scoreDiffs.join('; ')}.`,
    })
  }

  const profileDiffs: string[] = []
  if (degreeLabel(schoolA) !== degreeLabel(schoolB)) {
    profileDiffs.push(`${shortA} grants the ${degreeLabel(schoolA)} degree, while ${shortB} grants the ${degreeLabel(schoolB)} degree.`)
  }
  if (ownership(schoolA) !== ownership(schoolB) && ownership(schoolA) !== 'Not listed' && ownership(schoolB) !== 'Not listed') {
    profileDiffs.push(`${shortA} is ${ownership(schoolA).toLowerCase()} and ${shortB} is ${ownership(schoolB).toLowerCase()}.`)
  } else if (ownership(schoolA) === ownership(schoolB) && ownership(schoolA) !== 'Not listed') {
    profileDiffs.push(`Both are ${ownership(schoolA).toLowerCase()} schools.`)
  }
  if (setting(schoolA) !== setting(schoolB) && setting(schoolA) !== 'Not listed' && setting(schoolB) !== 'Not listed') {
    profileDiffs.push(`MedStack classifies ${shortA} as ${setting(schoolA).toLowerCase()} and ${shortB} as ${setting(schoolB).toLowerCase()}.`)
  }
  if (focus(schoolA) !== focus(schoolB) && focus(schoolA) !== 'Not listed' && focus(schoolB) !== 'Not listed') {
    profileDiffs.push(`${shortA} is tagged ${focus(schoolA).toLowerCase()}, while ${shortB} is tagged ${focus(schoolB).toLowerCase()}.`)
  }
  if (imgA !== imgB) {
    profileDiffs.push(`Only ${imgA ? shortA : shortB} is marked IMG-friendly in MedStack's data.`)
  }
  if (schoolA.state === schoolB.state) {
    profileDiffs.push(`Both schools are in ${stateName(schoolA.state)}.`)
  } else {
    profileDiffs.push(`${shortA} is in ${schoolA.city}, ${stateName(schoolA.state)}, and ${shortB} is in ${schoolB.city}, ${stateName(schoolB.state)}.`)
  }
  if (profileDiffs.length) differences.push({ heading: 'Profile', text: profileDiffs.join(' ') })

  // Internal links -----------------------------------------------------------
  const top = await getTopRankedSchools(20)
  const otherSchools = top.filter((s) => s.slug !== schoolA.slug && s.slug !== schoolB.slug).slice(0, 8)
  const stateLinks = Array.from(new Set([schoolA.state, schoolB.state]))
    .map((code) => ({ code, slug: getStateRankingSlug(code) }))
    .filter((s): s is { code: string; slug: string } => !!s.slug)

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: `${schoolA.name} vs ${schoolB.name}`,
    description: `Side-by-side comparison of ${schoolA.name} and ${schoolB.name}.`,
    dateModified: [schoolA.updated_at, schoolB.updated_at].filter(Boolean).sort().pop(),
    author: { '@type': 'Organization', name: 'MedStack', url: 'https://mymedstack.com' },
    publisher: { '@type': 'Organization', name: 'MedStack', url: 'https://mymedstack.com' },
    mainEntityOfPage: `https://mymedstack.com/vs/${slug}`,
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <JsonLd data={articleJsonLd} />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Medical Schools', path: '/schools' },
          { name: `${shortA} vs ${shortB}`, path: `/vs/${slug}` },
        ]}
      />

      <div className="max-w-5xl mx-auto px-4 py-8">
        <nav className="text-sm text-gray-500 mb-6">
          <Link href="/" className="hover:text-brand-red">Home</Link>
          {' / '}
          <Link href="/schools" className="hover:text-brand-red">Medical Schools</Link>
          {' / '}
          <span className="text-gray-900">{shortA} vs {shortB}</span>
        </nav>

        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
          {schoolA.name} vs {schoolB.name}
        </h1>
        <p className="text-lg text-gray-600 mb-8 max-w-3xl">
          A side-by-side comparison of admissions data, tuition, cost of living, and MedStack composite scores for these two medical schools.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {[{ s: schoolA, adv: advantagesA, tag: 'A', cls: 'border-red-100', tagCls: 'bg-red-100 text-brand-red', rank: rankA },
            { s: schoolB, adv: advantagesB, tag: 'B', cls: 'border-blue-100', tagCls: 'bg-blue-100 text-blue-700', rank: rankB }].map(({ s, adv, tag, cls, tagCls, rank }) => (
            <div key={s.slug} className={`bg-white rounded-lg border-2 ${cls} p-5`}>
              <div className="flex items-center gap-2 mb-2">
                <span className={`text-xs font-bold px-2 py-0.5 rounded ${tagCls}`}>{tag}</span>
                <Link href={`/place/${s.slug}`} className="font-bold text-gray-900 hover:text-brand-red">
                  {s.name}
                </Link>
              </div>
              <div className="text-sm text-gray-600">
                {s.city}, {s.state}{rank ? ` (MedStack rank #${rank})` : ''}
              </div>
              {adv.length > 0 && (
                <div className="mt-3">
                  <div className="text-xs font-semibold text-gray-500 mb-1">Stronger on:</div>
                  <div className="flex flex-wrap gap-1">
                    {adv.map((label) => (
                      <span key={label} className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded">{label}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-8">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 text-sm font-semibold text-gray-700 w-1/3">Metric</th>
                <th className="text-center px-4 py-3 text-sm font-semibold text-brand-red">
                  <span className="hidden sm:inline">{shortA}</span>
                  <span className="sm:hidden">School A</span>
                </th>
                <th className="text-center px-4 py-3 text-sm font-semibold text-blue-700">
                  <span className="hidden sm:inline">{shortB}</span>
                  <span className="sm:hidden">School B</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const comparable = row.aNum != null && row.bNum != null && row.aNum !== row.bNum
                const aWins = comparable && (row.lowerWins ? row.aNum! < row.bNum! : row.aNum! > row.bNum!)
                return (
                  <tr key={row.label} className={`border-b border-gray-100 ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                    <td className="px-4 py-3 text-sm font-medium text-gray-700">{row.label}</td>
                    <td className="px-4 py-3 text-sm text-center text-gray-900">
                      {row.valA}
                      {comparable && aWins && <span className="ml-1.5 text-green-600 text-xs">&#x2713;</span>}
                    </td>
                    <td className="px-4 py-3 text-sm text-center text-gray-900">
                      {row.valB}
                      {comparable && !aWins && <span className="ml-1.5 text-green-600 text-xs">&#x2713;</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {differences.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Key Differences</h2>
            <div className="space-y-4 text-gray-700 text-sm leading-relaxed">
              {differences.map((d) => (
                <div key={d.heading}>
                  <h3 className="font-semibold text-gray-900 mb-1">{d.heading}</h3>
                  <p>{d.text}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-3">School Profiles and State Rankings</h2>
          <ul className="space-y-2 text-sm">
            <li><Link href={`/place/${schoolA.slug}`} className="text-brand-red hover:underline">{schoolA.name} profile</Link></li>
            <li><Link href={`/place/${schoolB.slug}`} className="text-brand-red hover:underline">{schoolB.name} profile</Link></li>
            {stateLinks.map((s) => (
              <li key={s.code}>
                <Link href={`/rankings/${s.slug}`} className="text-brand-red hover:underline">Best Medical Schools in {stateName(s.code)}</Link>
              </li>
            ))}
            <li><Link href="/tools/school-comparison" className="text-brand-red hover:underline">Medical school comparison tool</Link></li>
          </ul>
        </div>

        {otherSchools.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Compare With Other Top Schools</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {otherSchools.map((school) => (
                <div key={school.slug} className="flex gap-2">
                  <Link
                    href={`/vs/${makeComparisonSlug(schoolA.slug, school.slug)}`}
                    className="flex-1 bg-white rounded-lg border border-gray-200 px-3 py-2 text-sm hover:border-brand-red transition-colors"
                  >
                    {shortA} vs {getShortSchoolName(school, schools)}
                  </Link>
                  <Link
                    href={`/vs/${makeComparisonSlug(schoolB.slug, school.slug)}`}
                    className="flex-1 bg-white rounded-lg border border-gray-200 px-3 py-2 text-sm hover:border-brand-red transition-colors"
                  >
                    {shortB} vs {getShortSchoolName(school, schools)}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs text-gray-400 text-center mt-8">
          Figures come from MedStack&apos;s dataset of publicly available admissions and tuition data. Scores are MedStack composite scores. Always verify details directly with each institution.
        </p>
      </div>
    </div>
  )
}
