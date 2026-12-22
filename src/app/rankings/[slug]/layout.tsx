import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getRankingPageBySlug, getAllRankingPages } from '@/lib/rankings-data'

// Every ranking slug is known at build time; anything else is a real 404.
export const dynamicParams = false

export async function generateStaticParams() {
  return getAllRankingPages().map(page => ({ slug: page.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const page = getRankingPageBySlug(slug)

  if (!page) notFound()

  return {
    title: page.title,
    description: page.description,
    keywords: page.keywords,
    alternates: {
      canonical: `https://mymedstack.com/rankings/${slug}`,
    },
    openGraph: {
      title: page.title,
      description: page.description,
      url: `https://mymedstack.com/rankings/${slug}`,
      type: 'website',
      siteName: 'MedStack',
    },
  }
}

export default function RankingLayout({ children }: { children: React.ReactNode }) {
  return children
}
