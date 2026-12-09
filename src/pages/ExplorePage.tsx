import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ExternalLink,
  Filter,
  Globe,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Navigation,
  RotateCcw,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import type { Category, Destination, GooglePlaceLiveResult } from '@shared/types';
import { api, type DistrictSummary } from '@/lib/api';
import { PRESET_LOCATIONS, useLocationContext } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { DestinationCard } from '@/components/cards/DestinationCard';
import { GoogleHotSpotMap } from '@/components/map/GoogleHotSpotMap';
import { GooglePlacesSearch } from '@/components/map/GooglePlacesSearch';
import { DestinationCardSkeleton, EmptyState, ErrorState } from '@/components/ui/CommonUI';

const PAGE_SIZE = 12;

export const ExplorePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { location, setLocation, detectCurrentLocation, detecting } = useLocationContext();
  const { showToast } = useToast();

  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [stateFilter, setStateFilter] = useState(searchParams.get('state') ?? '');
  const [districtFilter, setDistrictFilter] = useState(searchParams.get('district') ?? '');
  const [cityFilter, setCityFilter] = useState(searchParams.get('city') ?? '');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') ?? '');
  const [riskFilter, setRiskFilter] = useState(searchParams.get('risk') ?? '');
  const [sourceFilter, setSourceFilter] = useState(searchParams.get('sourceType') ?? '');
  const [seasonFilter, setSeasonFilter] = useState(searchParams.get('season') ?? '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') ?? '');
  const [radiusMode, setRadiusMode] = useState<string>(() => {
    const r = searchParams.get('radiusKm');
    if (!r) return 'all';
    if (['5', '10', '25', '50', '100', '150', '200'].includes(r)) return r;
    return 'custom';
  });
  const [customRadius, setCustomRadius] = useState(searchParams.get('radiusKm') ?? '120');
  const [sort, setSort] = useState(searchParams.get('sort') ?? 'recommended');

  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>('grid');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const [categories, setCategories] = useState<Category[]>([]);
  const [statesData, setStatesData] = useState<DistrictSummary[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Live Google Places results (strictly separated from HotSpot verified DB!)
  const [googlePlaces, setGooglePlaces] = useState<GooglePlaceLiveResult[]>([]);
  const [placesConfigured, setPlacesConfigured] = useState<boolean | null>(null);
  const [placesSearching, setPlacesSearching] = useState(false);

  useEffect(() => {
    void api.getCategories().then((r) => setCategories(r.categories)).catch(() => null);
    void api.getDistricts().then((r) => setStatesData(r.states)).catch(() => null);
  }, []);

  const effectiveRadius =
    radiusMode === 'all' ? undefined : radiusMode === 'custom' ? customRadius : radiusMode;

  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (q) nextParams.set('q', q);
    if (stateFilter) nextParams.set('state', stateFilter);
    if (districtFilter) nextParams.set('district', districtFilter);
    if (cityFilter) nextParams.set('city', cityFilter);
    if (categoryFilter) nextParams.set('category', categoryFilter);
    if (riskFilter) nextParams.set('risk', riskFilter);
    if (sourceFilter) nextParams.set('sourceType', sourceFilter);
    if (seasonFilter) nextParams.set('season', seasonFilter);
    if (minRating) nextParams.set('minRating', minRating);
    if (effectiveRadius) nextParams.set('radiusKm', effectiveRadius);
    if (sort !== 'recommended') nextParams.set('sort', sort);
    setSearchParams(nextParams, { replace: true });
  }, [
    q,
    stateFilter,
    districtFilter,
    cityFilter,
    categoryFilter,
    riskFilter,
    sourceFilter,
    seasonFilter,
    minRating,
    effectiveRadius,
    sort,
    setSearchParams,
  ]);

  const fetchDestinations = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDestinations({
        q: q || undefined,
        state: stateFilter || undefined,
        district: districtFilter || undefined,
        city: cityFilter || undefined,
        category: categoryFilter || undefined,
        risk: riskFilter || undefined,
        sourceType: sourceFilter || undefined,
        season: seasonFilter || undefined,
        minRating: minRating || undefined,
        lat: location.lat,
        lng: location.lng,
        radiusKm: effectiveRadius,
        sort,
        limit: visibleLimit,
      });
      setDestinations(res.destinations);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch destinations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDestinations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    q,
    stateFilter,
    districtFilter,
    cityFilter,
    categoryFilter,
    riskFilter,
    sourceFilter,
    seasonFilter,
    minRating,
    effectiveRadius,
    sort,
    location.lat,
    location.lng,
    visibleLimit,
  ]);

  const runLiveGoogleTextSearch = async (textQuery: string) => {
    setQ(textQuery);
    setPlacesSearching(true);
    try {
      const res = await api.searchPlacesText(
        textQuery,
        location.lat,
        location.lng,
        Number(effectiveRadius ?? 50),
      );
      setPlacesConfigured(res.configured);
      setGooglePlaces(res.places);
    } finally {
      setPlacesSearching(false);
    }
  };

  const clearAllFilters = () => {
    setQ('');
    setStateFilter('');
    setDistrictFilter('');
    setCityFilter('');
    setCategoryFilter('');
    setRiskFilter('');
    setSourceFilter('');
    setSeasonFilter('');
    setMinRating('');
    setRadiusMode('all');
    setSort('recommended');
    setGooglePlaces([]);
    setVisibleLimit(PAGE_SIZE);
  };

  const activeDistrictList =
    statesData.find((s) => s.state === stateFilter)?.districts ??
    statesData.flatMap((s) => s.districts);

  const activeCitiesList =
    activeDistrictList.find((d) => d.district === districtFilter)?.cities ?? [];

  const activeChips: Array<{ key: string; label: string; clear: () => void }> = [];
  if (q) activeChips.push({ key: 'q', label: `Query: "${q}"`, clear: () => setQ('') });
  if (stateFilter)
    activeChips.push({
      key: 'state',
      label: `State: ${stateFilter}`,
      clear: () => {
        setStateFilter('');
        setDistrictFilter('');
        setCityFilter('');
      },
    });
  if (districtFilter)
    activeChips.push({
      key: 'district',
      label: `District: ${districtFilter}`,
      clear: () => {
        setDistrictFilter('');
        setCityFilter('');
      },
    });
  if (cityFilter)
    activeChips.push({ key: 'city', label: `City: ${cityFilter}`, clear: () => setCityFilter('') });
  if (categoryFilter) {
    const name = categories.find((c) => c.slug === categoryFilter)?.name ?? categoryFilter;
    activeChips.push({ key: 'cat', label: name, clear: () => setCategoryFilter('') });
  }
  if (riskFilter)
    activeChips.push({ key: 'risk', label: `${riskFilter.toUpperCase()} Risk`, clear: () => setRiskFilter('') });
  if (sourceFilter)
    activeChips.push({ key: 'src', label: sourceFilter.replace('_', ' '), clear: () => setSourceFilter('') });
  if (effectiveRadius)
    activeChips.push({ key: 'rad', label: `Within ${effectiveRadius} KM`, clear: () => setRadiusMode('all') });

  const FilterControls = (
    <div className="space-y-5">
      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
          Origin &amp; Radius
        </label>
        <div className="mt-2 space-y-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-2">
            <MapPin className="h-4 w-4 shrink-0 text-[#21865B]" />
            <select
              aria-label="Origin city"
              value={location.label}
              onChange={(e) => {
                const match = PRESET_LOCATIONS.find((p) => p.label === e.target.value);
                if (match) setLocation(match);
              }}
              className="w-full bg-transparent text-xs font-semibold text-[#123F32] focus:outline-none"
            >
              {location.isLiveGps && <option value={location.label}>{location.label}</option>}
              {PRESET_LOCATIONS.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={async () => {
              const r = await detectCurrentLocation();
              showToast(r.message, r.ok ? 'success' : 'info');
            }}
            disabled={detecting}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#123F32]/15 bg-white py-2 text-xs font-semibold text-[#123F32] hover:bg-[#DCE9DF]/40"
          >
            <Navigation className="h-3.5 w-3.5 text-[#21865B]" />
            {detecting ? 'Detecting GPS...' : 'Use My Location'}
          </button>

          <select
            aria-label="Travel radius"
            value={radiusMode}
            onChange={(e) => setRadiusMode(e.target.value)}
            className="w-full rounded-xl border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-semibold text-[#123F32]"
          >
            <option value="all">Any Distance</option>
            <option value="5">Within 5 KM</option>
            <option value="10">Within 10 KM</option>
            <option value="25">Within 25 KM</option>
            <option value="50">Within 50 KM</option>
            <option value="100">Within 100 KM</option>
            <option value="150">Within 150 KM</option>
            <option value="200">Within 200 KM</option>
            <option value="custom">Custom Radius (KM)</option>
          </select>

          {radiusMode === 'custom' && (
            <input
              type="number"
              min={1}
              max={1000}
              value={customRadius}
              onChange={(e) => setCustomRadius(e.target.value)}
              placeholder="Radius in KM"
              className="w-full rounded-xl border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-semibold"
            />
          )}
        </div>
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
          India Geography Hierarchy
        </label>
        <div className="mt-2 space-y-2">
          <select
            aria-label="State"
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setDistrictFilter('');
              setCityFilter('');
            }}
            className="w-full rounded-xl border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="">All Indian States</option>
            {statesData.map((s) => (
              <option key={s.state} value={s.state}>
                {s.state} ({s.totalDestinations})
              </option>
            ))}
          </select>

          <select
            aria-label="District"
            value={districtFilter}
            onChange={(e) => {
              setDistrictFilter(e.target.value);
              setCityFilter('');
            }}
            className="w-full rounded-xl border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="">All Districts</option>
            {activeDistrictList.map((d) => (
              <option key={`${d.state}-${d.district}`} value={d.district}>
                {d.district} ({d.destinationCount})
              </option>
            ))}
          </select>

          {activeCitiesList.length > 0 && (
            <select
              aria-label="City or Taluk"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="w-full rounded-xl border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="">All Cities / Taluks</option>
              {activeCitiesList.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
          Category ({categories.length})
        </label>
        <select
          aria-label="Category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="mt-2 w-full rounded-xl border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-medium"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name} ({c.destinationCount ?? 0})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
          Safety &amp; Record Source
        </label>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {(['low', 'medium', 'high'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setRiskFilter(riskFilter === level ? '' : level)}
              className={`rounded-lg border py-1.5 text-xs font-semibold capitalize ${
                riskFilter === level
                  ? 'border-[#123F32] bg-[#123F32] text-white'
                  : 'border-[#123F32]/15 bg-white text-[#202A27]'
              }`}
            >
              {level}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by source provenance"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="mt-2 w-full rounded-xl border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-medium"
        >
          <option value="">All Verified Sources</option>
          <option value="hotspot_verified">HotSpot Verified</option>
          <option value="official_tourism">Official Tourism Source</option>
          <option value="community">Community Submitted</option>
        </select>
      </div>

      <button
        type="button"
        onClick={clearAllFilters}
        className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#123F32]/20 py-2 text-xs font-semibold text-[#123F32] hover:bg-[#F7F5ED]"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Clear All Filters
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-8">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
                HotSpot 2.0 + Google Places Discovery
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-extrabold text-[#123F32] sm:text-4xl">
                Explore hidden places across India.
              </h1>
            </div>

            <div className="flex w-full items-center gap-2 lg:w-[430px]">
              <GooglePlacesSearch
                className="flex-1"
                onTextSearch={runLiveGoogleTextSearch}
                onSelectPlace={(place) => {
                  setGooglePlaces([place]);
                  setLocation({ label: place.name, lat: place.latitude, lng: place.longitude });
                  showToast(`Centered search on Google Place: ${place.name}`, 'info');
                }}
              />
              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#123F32] px-4 py-2.5 text-xs font-semibold text-white lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-24 rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
              <div className="mb-4 flex items-center gap-2 border-b border-[#123F32]/10 pb-3">
                <Filter className="h-4 w-4 text-[#21865B]" />
                <h2 className="font-display text-sm font-bold text-[#123F32]">Refine Discovery</h2>
              </div>
              {FilterControls}
            </div>
          </aside>

          <div className="lg:col-span-9 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#123F32]/10 bg-white px-4 py-3">
              <p className="text-xs font-semibold text-[#123F32]">
                {destinations.length} of {total} curated spots
                {effectiveRadius ? ` within ${effectiveRadius} KM` : ''}
              </p>

              <div className="flex items-center gap-3">
                <select
                  aria-label="Sort results"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="rounded-full border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-1.5 text-xs font-semibold text-[#123F32]"
                >
                  <option value="recommended">Recommended</option>
                  <option value="nearest">Nearest (Geo)</option>
                  <option value="rating">Highest Rated</option>
                  <option value="reviews">Most Reviewed</option>
                  <option value="recent">Recently Added</option>
                </select>

                <div className="inline-flex rounded-full border border-[#123F32]/15 bg-[#F7F5ED] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    className={`rounded-full p-1.5 ${viewMode === 'grid' ? 'bg-[#123F32] text-white' : 'text-[#75827A]'}`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    className={`rounded-full p-1.5 ${viewMode === 'list' ? 'bg-[#123F32] text-white' : 'text-[#75827A]'}`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('map')}
                    aria-label="Map view"
                    className={`rounded-full p-1.5 ${viewMode === 'map' ? 'bg-[#123F32] text-white' : 'text-[#75827A]'}`}
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {activeChips.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={c.clear}
                    className="inline-flex items-center gap-1 rounded-full bg-[#DCE9DF] px-3 py-1 text-xs font-semibold text-[#123F32]"
                  >
                    {c.label} <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}

            {/* Distinct Live Google Places Results Section (when triggered) */}
            {(placesSearching || googlePlaces.length > 0 || placesConfigured === false) && (
              <section className="rounded-3xl border border-[#103B54]/20 bg-white p-5 editorial-shadow">
                <div className="flex items-center justify-between gap-2 border-b border-[#123F32]/10 pb-3">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#4285F4]" />
                    <h2 className="font-display text-sm font-bold text-[#103B54]">
                      Live Google Places Discovery Results
                    </h2>
                  </div>
                  <span className="text-[11px] text-[#75827A]">
                    Separate from HotSpot verified database
                  </span>
                </div>

                {placesSearching ? (
                  <p className="mt-3 text-xs text-[#75827A]">Searching Google Places API...</p>
                ) : placesConfigured === false ? (
                  <p className="mt-3 text-xs text-[#75827A]">
                    Configure <code className="font-mono font-semibold">GOOGLE_MAPS_SERVER_KEY</code> on
                    the server to include live Google Places results alongside HotSpot records.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {googlePlaces.map((p) => {
                      const photoUrl = p.photos[0]
                        ? `/api/places/photo?name=${encodeURIComponent(p.photos[0].name)}&maxWidthPx=640`
                        : null;
                      return (
                        <div
                          key={p.placeId}
                          className="flex gap-3 rounded-2xl border border-[#123F32]/10 bg-[#F7F5ED]/60 p-3"
                        >
                          {photoUrl ? (
                            <img
                              src={photoUrl}
                              alt={p.name}
                              className="h-20 w-24 shrink-0 rounded-xl object-cover"
                            />
                          ) : (
                            <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-xl bg-[#DCE9DF] text-[10px] font-semibold text-[#123F32] text-center p-1">
                              Real photo unavailable
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-display text-sm font-bold text-[#123F32]">
                              {p.name}
                            </p>
                            <p className="truncate text-[11px] text-[#75827A]">{p.formattedAddress}</p>
                            <div className="mt-1 flex items-center gap-2 text-[11px]">
                              {p.rating !== null && (
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <Star className="h-3 w-3 fill-[#F49A35] text-[#F49A35]" />
                                  {p.rating} ({p.userRatingCount ?? 0})
                                </span>
                              )}
                              {p.distanceKm !== undefined && <span>{p.distanceKm} km</span>}
                            </div>
                            <a
                              href={p.googleMapsUri}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#103B54] hover:underline"
                            >
                              Open on Google Maps <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* HotSpot Verified Records */}
            {error ? (
              <ErrorState message={error} onRetry={fetchDestinations} />
            ) : loading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <DestinationCardSkeleton key={i} />
                ))}
              </div>
            ) : destinations.length === 0 ? (
              <EmptyState
                title="No HotSpot destinations match these filters"
                description="Try increasing your radius, switching Indian state/district, or clearing filters."
                actionLabel="Clear Filters"
                onAction={clearAllFilters}
              />
            ) : viewMode === 'map' ? (
              <GoogleHotSpotMap
                destinations={destinations}
                googlePlaces={googlePlaces}
                center={[location.lat, location.lng]}
                originCoords={{ lat: location.lat, lng: location.lng, label: location.label }}
                radiusKm={effectiveRadius ? Number(effectiveRadius) : null}
                className="h-[520px] w-full rounded-3xl border border-[#123F32]/12"
              />
            ) : viewMode === 'grid' ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {destinations.map((d) => (
                  <DestinationCard key={d.id} destination={d} layout="grid" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {destinations.map((d) => (
                  <DestinationCard key={d.id} destination={d} layout="list" />
                ))}
              </div>
            )}

            {!loading && destinations.length < total && (
              <div className="flex justify-center pt-4">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((p) => p + PAGE_SIZE)}
                  className="rounded-full border border-[#123F32] bg-white px-7 py-2.5 text-xs font-semibold text-[#123F32] hover:bg-[#123F32] hover:text-white"
                >
                  Load More ({total - destinations.length} remaining)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileFilterOpen && (
        <div className="fixed inset-0 z-[1060] lg:hidden">
          <div className="absolute inset-0 bg-[#092C25]/55" onClick={() => setMobileFilterOpen(false)} />
          <aside className="relative ml-auto h-full w-80 max-w-[85vw] overflow-y-auto bg-white p-6">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="font-display text-base font-bold text-[#123F32]">Filter Hidden Spots</h2>
              <button type="button" onClick={() => setMobileFilterOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {FilterControls}
          </aside>
        </div>
      )}
    </div>
  );
};
