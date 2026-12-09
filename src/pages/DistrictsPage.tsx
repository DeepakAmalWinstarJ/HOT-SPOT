import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, MapPin, Search } from 'lucide-react';
import type { Category, Destination } from '@shared/types';
import { api, type DistrictSummary } from '@/lib/api';
import { DestinationCard } from '@/components/cards/DestinationCard';
import { GoogleHotSpotMap } from '@/components/map/GoogleHotSpotMap';
import { DestinationImage } from '@/components/ui/DestinationImage';
import { DestinationCardSkeleton, EmptyState } from '@/components/ui/CommonUI';

export const DistrictsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [states, setStates] = useState<DistrictSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [selectedState, setSelectedState] = useState(searchParams.get('state') || 'Tamil Nadu');
  const [selectedDistrict, setSelectedDistrict] = useState(searchParams.get('district') || 'Coimbatore');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  const [stateSearch, setStateSearch] = useState('');
  const [districtSearch, setDistrictSearch] = useState('');
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void api.getCategories().then((r) => setCategories(r.categories)).catch(() => null);
    void api.getDistricts().then((r) => setStates(r.states)).catch(() => null);
  }, []);

  const currentStateObj = useMemo(
    () => states.find((s) => s.state === selectedState) ?? states[0],
    [states, selectedState],
  );

  const visibleStates = useMemo(
    () => states.filter((s) => s.state.toLowerCase().includes(stateSearch.trim().toLowerCase())),
    [states, stateSearch],
  );

  const visibleDistricts = useMemo(
    () =>
      (currentStateObj?.districts ?? []).filter((d) =>
        d.district.toLowerCase().includes(districtSearch.trim().toLowerCase()),
      ),
    [currentStateObj, districtSearch],
  );

  const availableCities = useMemo(() => {
    if (!selectedDistrict) return [];
    return visibleDistricts.find((d) => d.district === selectedDistrict)?.cities ?? [];
  }, [visibleDistricts, selectedDistrict]);

  useEffect(() => {
    let active = true;
    const loadSpots = async () => {
      setLoading(true);
      try {
        const res = await api.getDestinations({
          state: selectedState || undefined,
          district: selectedDistrict || undefined,
          city: selectedCity || undefined,
          category: selectedCategory || undefined,
          limit: 50,
        });
        if (active) setDestinations(res.destinations);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadSpots();
    return () => {
      active = false;
    };
  }, [selectedState, selectedDistrict, selectedCity, selectedCategory]);

  const mapCenter: [number, number] =
    destinations[0] ? [destinations[0].latitude, destinations[0].longitude] : [11.0168, 76.9558];

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-10">
          <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
            India → State → District → City / Taluk → Destination
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#123F32] sm:text-4xl">
            Explore places across India, district by district.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#75827A]">
            Comprehensive coverage starting across Tamil Nadu &amp; Kerala with expandable Indian
            state hierarchies.
          </p>

          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#123F32]/12 bg-[#F7F5ED]/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#21865B]">
                1. India State / UT
              </p>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#75827A]" />
                <input
                  type="text"
                  value={stateSearch}
                  onChange={(e) => setStateSearch(e.target.value)}
                  placeholder="Search state..."
                  className="w-full rounded-xl border border-[#123F32]/15 bg-white py-2 pl-8 pr-3 text-xs"
                />
              </div>
              <div className="mt-2.5 flex max-h-44 flex-col gap-1.5 overflow-y-auto">
                {visibleStates.map((st) => (
                  <button
                    key={st.state}
                    type="button"
                    onClick={() => {
                      setSelectedState(st.state);
                      setSelectedDistrict(st.districts[0]?.district ?? '');
                      setSelectedCity('');
                    }}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold ${
                      selectedState === st.state
                        ? 'bg-[#123F32] text-white'
                        : 'bg-white text-[#202A27] hover:bg-[#DCE9DF]'
                    }`}
                  >
                    <span>{st.state}</span>
                    <span className="opacity-80">{st.totalDestinations}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#123F32]/12 bg-[#F7F5ED]/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#21865B]">
                2. District &amp; City / Taluk
              </p>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#75827A]" />
                <input
                  type="text"
                  value={districtSearch}
                  onChange={(e) => setDistrictSearch(e.target.value)}
                  placeholder="Search district..."
                  className="w-full rounded-xl border border-[#123F32]/15 bg-white py-2 pl-8 pr-3 text-xs"
                />
              </div>
              <div className="mt-2.5 flex max-h-36 flex-col gap-1.5 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDistrict('');
                    setSelectedCity('');
                  }}
                  className={`rounded-xl px-3 py-2 text-left text-xs font-semibold ${
                    selectedDistrict === '' ? 'bg-[#21865B] text-white' : 'bg-white'
                  }`}
                >
                  All Districts in {selectedState}
                </button>
                {visibleDistricts.map((dist) => (
                  <button
                    key={dist.district}
                    type="button"
                    onClick={() => {
                      setSelectedDistrict(dist.district);
                      setSelectedCity('');
                    }}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold ${
                      selectedDistrict === dist.district
                        ? 'bg-[#123F32] text-white'
                        : 'bg-white text-[#202A27]'
                    }`}
                  >
                    <span>{dist.district}</span>
                    <span className="opacity-80">{dist.destinationCount}</span>
                  </button>
                ))}
              </div>

              {availableCities.length > 0 && (
                <select
                  aria-label="City or Taluk"
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#123F32]/15 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="">All Taluks / Towns</option>
                  {availableCities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="rounded-2xl border border-[#123F32]/12 bg-[#F7F5ED]/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#21865B]">
                3. Filter Category
              </p>
              <div className="mt-2.5 flex max-h-52 flex-wrap gap-1.5 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('')}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    selectedCategory === '' ? 'bg-[#123F32] text-white' : 'bg-white'
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      selectedCategory === cat.slug ? 'bg-[#123F32] text-white' : 'bg-white'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* District Cards */}
        {visibleDistricts.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-xl font-bold text-[#123F32]">
              Districts in {selectedState}
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {visibleDistricts.map((d) => (
                <button
                  key={d.district}
                  type="button"
                  onClick={() => {
                    setSelectedDistrict(d.district);
                    setSelectedCity('');
                  }}
                  className={`group relative flex h-40 flex-col justify-end overflow-hidden rounded-2xl border text-left ${
                    selectedDistrict === d.district
                      ? 'border-[#F49A35] ring-2 ring-[#F49A35]'
                      : 'border-[#123F32]/12'
                  }`}
                >
                  <div className="absolute inset-0">
                    <DestinationImage
                      src={d.coverImage}
                      alt={d.district}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#092C25]/90 via-[#092C25]/35 to-transparent" />
                  <div className="relative z-10 p-4 text-white">
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E9BD7C]">
                      <MapPin className="h-3 w-3" /> {d.state}
                    </p>
                    <h3 className="font-display text-lg font-bold">{d.district}</h3>
                    <p className="text-xs text-white/80">{d.destinationCount} spots</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Results + Map */}
        <section className="mt-12 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-extrabold text-[#123F32]">
                4. Destinations in {selectedCity || selectedDistrict || selectedState}
              </h2>
              <Link
                to={`/explore?state=${encodeURIComponent(selectedState)}${
                  selectedDistrict ? `&district=${encodeURIComponent(selectedDistrict)}` : ''
                }`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#21865B] hover:underline"
              >
                Open in Advanced Explore <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="grid gap-6 sm:grid-cols-2">
                <DestinationCardSkeleton />
                <DestinationCardSkeleton />
              </div>
            ) : destinations.length === 0 ? (
              <EmptyState
                title="No destinations match these location filters"
                description="Try viewing all districts or categories in this state."
                actionLabel="Reset Filters"
                onAction={() => {
                  setSelectedDistrict('');
                  setSelectedCity('');
                  setSelectedCategory('');
                }}
              />
            ) : (
              <div className="grid gap-6 sm:grid-cols-2">
                {destinations.map((dest) => (
                  <DestinationCard key={dest.id} destination={dest} />
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4">
            <div className="sticky top-24 rounded-3xl border border-[#123F32]/10 bg-white p-4 editorial-shadow">
              <h3 className="mb-3 font-display text-sm font-bold text-[#123F32]">
                Regional Google Map
              </h3>
              <GoogleHotSpotMap
                destinations={destinations}
                center={mapCenter}
                zoom={9}
                className="h-[380px] w-full rounded-2xl border border-[#123F32]/10"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
