'use client'

import { useState, useEffect, useRef, ReactNode } from 'react'
import { Place } from '@/types'
import PlaceCard from '@/components/PlaceCard'
import FilterSidebar from '@/components/FilterSidebar'
import PlaceModal from '@/components/PlaceModal'
import Header from '@/components/Header'

const INITIAL_CARD_COUNT = 24
const CARD_BATCH_SIZE = 48

export default function SchoolsClient({ initialPlaces = [], intro }: { initialPlaces?: Place[]; intro?: ReactNode }) {
  const [places, setPlaces] = useState<Place[]>(initialPlaces)
  const [loading, setLoading] = useState(initialPlaces.length === 0)
  // Schools rendered on the server are already loaded; skip the first client refetch.
  const skipInitialFetch = useRef(initialPlaces.length > 0)
  const [searchQuery, setSearchQuery] = useState('')
  const [filters, setFilters] = useState<any>({})
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isFiltersSidebarOpen, setIsFiltersSidebarOpen] = useState(false)
  // Render an initial batch of cards to keep the first paint light. Search and
  // filters still run over every place in state; all school links stay
  // crawlable in the server-rendered directory below the grid.
  const [visibleCount, setVisibleCount] = useState(INITIAL_CARD_COUNT)
  useEffect(() => {
    setVisibleCount(INITIAL_CARD_COUNT)
  }, [searchQuery, filters])

  useEffect(() => {
    if (skipInitialFetch.current && !searchQuery) {
      skipInitialFetch.current = false
      return
    }
    fetchSchools()
  }, [searchQuery, filters])

  const fetchSchools = async () => {
    setLoading(true)
    try {
      const queryParams = new URLSearchParams()
      queryParams.append('type', 'school')
      if (searchQuery) queryParams.append('q', searchQuery)

      const response = await fetch(`/api/supabase/places?${queryParams.toString()}`)
      const data = await response.json()

      if (data.success) {
        setPlaces(data.data)
      }
    } catch (error) {
      console.error('Error fetching schools:', error)
    } finally {
      setLoading(false)
    }
  }

  const handlePlaceClick = (place: Place) => {
    setSelectedPlace(place)
    setIsModalOpen(true)
    window.history.pushState({}, '', `/place/${place.slug}`)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setSelectedPlace(null)
    window.history.pushState({}, '', '/schools')
  }

  const filteredPlaces = places.filter(place => {
    // MCAT range filter
    if (filters.mcat_range) {
      const mcat = place.mcat_avg
      const range = [
        { value: 'below-avg', min: 500, max: 510 },
        { value: 'avg', min: 511, max: 515 },
        { value: 'above-avg', min: 516, max: 520 },
        { value: 'exceptional', min: 521, max: 528 }
      ].find(r => r.value === filters.mcat_range)

      if (range && mcat && (mcat < range.min || mcat > range.max)) return false
    }

    // GPA range filter
    if (filters.gpa_range) {
      const gpa = place.gpa_avg
      const range = [
        { value: 'low', min: 3.0, max: 3.5 },
        { value: 'avg', min: 3.5, max: 3.7 },
        { value: 'high', min: 3.7, max: 3.9 },
        { value: 'exceptional', min: 3.9, max: 4.0 }
      ].find(r => r.value === filters.gpa_range)

      if (range && gpa && (gpa < range.min || gpa > range.max)) return false
    }

    // Acceptance rate filter
    if (filters.acceptance_rate) {
      const rate = place.acceptance_rate
      const range = [
        { value: 'very-competitive', min: 0, max: 5 },
        { value: 'competitive', min: 5, max: 15 },
        { value: 'moderate', min: 15, max: 30 },
        { value: 'accessible', min: 30, max: 100 }
      ].find(r => r.value === filters.acceptance_rate)

      if (range && rate && (rate < range.min || rate > range.max)) return false
    }

    // Match rate filter
    if (filters.match_rate) {
      const rate = place.match_rate
      const range = [
        { value: 'excellent', min: 95, max: 100 },
        { value: 'very-good', min: 90, max: 95 },
        { value: 'good', min: 85, max: 90 },
        { value: 'below-avg', min: 0, max: 85 }
      ].find(r => r.value === filters.match_rate)

      if (range && rate && (rate < range.min || rate > range.max)) return false
    }

    // Tuition range filter
    if (filters.tuition_range) {
      // metrics.tuition is the primary field; tuition_in_state/out_state are aliases
      const tuition = place.tuition_in_state ?? place.tuition_out_state ?? (place.metrics as any)?.tuition ?? null
      const range = [
        { value: 'free', min: 0, max: 0 },
        { value: 'low', min: 0, max: 20000 },
        { value: 'medium', min: 20000, max: 40000 },
        { value: 'high', min: 40000, max: 60000 },
        { value: 'very-high', min: 60000, max: 999999 }
      ].find(r => r.value === filters.tuition_range)

      if (range) {
        if (range.value === 'free') {
          if (tuition !== 0) return false
        } else {
          if (tuition === null || tuition < range.min || tuition > range.max) return false
        }
      }
    }

    // Financial aid filter — proxy: free tuition (metrics.financial_aid not yet in DB)
    if (filters.financial_aid) {
      const tuition = (place.metrics as any)?.tuition ?? place.tuition_in_state ?? null
      if (!((place.metrics as any)?.financial_aid || tuition === 0)) return false
    }

    // IMG friendly filter
    if (filters.img_friendly && !place.metrics.img_friendly) return false

    // Location type filter
    if (filters.location_type && !place.tags.includes(filters.location_type)) return false

    // Institution type filter — map UI values to actual tags in DB
    if (filters.institution_type) {
      const tagMap: Record<string, string> = {
        public: 'public',
        private: 'private',
        research: 'research-heavy',
        teaching: 'community-focused',
      }
      const tag = tagMap[filters.institution_type] || filters.institution_type
      if (!place.tags.includes(tag)) return false
    }

    // Region filter — derive from state (no region tags in DB)
    if (filters.region) {
      const regionMap: Record<string, string[]> = {
        northeast: ['ME','NH','VT','MA','RI','CT','NY','NJ','PA','MD','DE','DC'],
        southeast: ['VA','WV','NC','SC','GA','FL','AL','MS','TN','KY','LA','AR'],
        midwest:   ['OH','IN','IL','MI','WI','MN','IA','MO','ND','SD','NE','KS'],
        southwest: ['TX','OK','NM','AZ'],
        west:      ['CA','OR','WA','ID','MT','WY','CO','UT','NV','AK','HI'],
      }
      const states = regionMap[filters.region] || []
      if (!states.includes(place.state)) return false
    }

    // Specialization filters — use actual tags present in DB
    if (filters.strong_research && !place.tags.includes('research-heavy')) return false
    if (filters.primary_care && !place.tags.includes('community-focused')) return false
    if (filters.rural_medicine && !place.tags.includes('rural')) return false
    // small_class: class_size not in DB yet — skip to avoid blocking all results
    if (filters.highly_rated && (place.scores?.community_score ?? 0) < 8) return false

    return true
  })

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <div className="flex relative">
        {/* Mobile sidebar overlay */}
        {isFiltersSidebarOpen && (
          <div
            className="fixed inset-0 top-14 sm:top-16 bg-black/30 z-20 md:bg-transparent md:pointer-events-none"
            onClick={() => setIsFiltersSidebarOpen(false)}
          />
        )}

        {/* Sidebar — overlay on mobile, inline on desktop */}
        {isFiltersSidebarOpen && (
          <div className="fixed md:relative top-14 sm:top-16 md:top-0 bottom-0 left-0 z-30 md:z-auto">
            <FilterSidebar
              onFiltersChange={setFilters}
              currentFilters={filters}
              onClose={() => setIsFiltersSidebarOpen(false)}
            />
          </div>
        )}

        <div className="flex-1 min-w-0">
          {/* Page Header */}
          <div className="bg-white border-b border-gray-200 p-3 sm:p-6">
            <div className="max-w-6xl mx-auto">
              <div className="flex items-center space-x-2 mb-3 text-sm">
                <a href="/" className="text-gray-500 hover:text-gray-700">All</a>
                <span className="text-gray-300">/</span>
                <span className="font-semibold text-brand-red">Medical Schools</span>
              </div>

              <h1 className="text-xl sm:text-3xl font-bold mb-4">
                Medical School Directory
              </h1>
              {intro}

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsFiltersSidebarOpen(!isFiltersSidebarOpen)}
                  className={`flex-shrink-0 flex items-center space-x-2 px-3 py-2 text-sm font-medium transition-colors rounded-lg border ${
                    isFiltersSidebarOpen
                      ? 'bg-brand-red text-white border-brand-red'
                      : 'text-brand-red border-brand-red hover:bg-red-50'
                  }`}
                >
                  <span>🔧</span>
                  <span className="hidden sm:inline">{isFiltersSidebarOpen ? 'Hide Filters' : 'Filters'}</span>
                </button>
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Search medical schools..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full px-4 py-2 pr-10 border border-gray-300 rounded-xl focus:ring-2 focus:ring-brand-red focus:border-transparent text-sm"
                  />
                  <div className="absolute right-3 top-2.5 text-gray-400">🔍</div>
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 sm:p-6">
            <div className="max-w-6xl mx-auto">
              <div className="flex items-center justify-between mb-4 sm:mb-6">
                <p className="text-gray-600 text-sm sm:text-base">
                  {loading ? 'Loading...' : `${filteredPlaces.length} medical schools found`}
                </p>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="card animate-pulse">
                      <div className="h-48 bg-gray-200"></div>
                      <div className="p-4">
                        <div className="h-4 bg-gray-200 rounded mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded mb-4 w-3/4"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
                  {filteredPlaces.slice(0, visibleCount).map((place) => (
                    <PlaceCard
                      key={place.id}
                      place={place}
                      onClick={() => handlePlaceClick(place)}
                    />
                  ))}
                </div>
              )}

              {!loading && filteredPlaces.length > visibleCount && (
                <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + CARD_BATCH_SIZE)}
                    className="btn-outline px-5 py-2 text-sm"
                  >
                    Show more schools ({filteredPlaces.length - visibleCount} more)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredPlaces.length)}
                    className="text-sm font-medium text-brand-red hover:underline"
                  >
                    Show all {filteredPlaces.length}
                  </button>
                </div>
              )}

              {filteredPlaces.length === 0 && !loading && (
                <div className="text-center py-12">
                  <div className="text-4xl mb-4">🏥</div>
                  <h3 className="text-lg font-medium mb-2">No medical schools found</h3>
                  <p className="text-gray-600">Try adjusting your filters or search query</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <PlaceModal
          place={selectedPlace}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
        />
      </div>
    </div>
  )
}
