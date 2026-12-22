import { NextRequest, NextResponse } from 'next/server'
import { getPlaceDetail } from '@/lib/places-data'

// Returns the place row plus the same data-driven profile text that
// /place/[slug] renders on the server, so the client modal matches the HTML.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const lookup = await getPlaceDetail(slug)

  if (lookup.status === 'not_found') {
    return NextResponse.json({ success: false, error: 'Place not found' }, { status: 404 })
  }
  if (lookup.status === 'error' || !lookup.data) {
    return NextResponse.json({ success: false, error: 'Failed to fetch place' }, { status: 500 })
  }

  return NextResponse.json({ success: true, data: lookup.data })
}
