import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Compass,
  Droplets,
  Globe,
  List,
  Map as MapIcon,
  MapPin,
  Mountain,
  Navigation,
  Radar,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { Category, Destination, TravelStory } from '@shared/types';
import { api, type DistrictSummary } from '@/lib/api';
import { PRESET_LOCATIONS, useLocationContext } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import { InteractiveCompass3D } from '@/components/three/InteractiveCompass3D';
import { TerrainHorizon3D } from '@/components/three/TerrainHorizon3D';
import { DestinationCard } from '@/components/cards/DestinationCard';
import { StoryCard } from '@/components/cards/StoryCard';
import { GoogleHotSpotMap } from '@/components/map/GoogleHotSpotMap';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { DestinationImage } from '@/components/ui/DestinationImage';
import { SourceBadge } from '@/components/ui/SourceBadge';
import { DestinationCardSkeleton, RatingStars } from '@/components/ui/CommonUI';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { location, setLocation, detectCurrentLocation, detecting } = useLocationContext();
  const { showToast } = useToast();

  // Hero Search State
  const [heroQuery, setHeroQuery] = useState('');
  const [heroRadius, setHeroRadius] = useState('100');
  const [customRadius, setCustomRadius] = useState('120');

  // Regional & Thematic Discovery Datasets
  const [categories, setCategories] = useState<Category[]>([]);
  const [states, setStates] = useState<DistrictSummary[]>([]);
  const [nearbyDestinations, setNearbyDestinations] = useState<Destination[]>([]);
  const [tnDestinations, setTnDestinations] = useState<Destination[]>([]);
  const [klDestinations, setKlDestinations] = useState<Destination[]>([]);
  const [waterfalls, setWaterfalls] = useState<Destination[]>([]);
  const [mountains, setMountains] = useState<Destination[]>([]);
  const [viewpoints, setViewpoints] = useState<Destination[]>([]);
  const [stories, setStories] = useState<TravelStory[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedMapSpot, setSelectedMapSpot] = useState<Destination | null>(null);
  const [mapViewMode, setMapViewMode] = useState<'map' | 'list'>('map');

  // Weekend Escape Finder Inline Controls
  const [escapeDays, setEscapeDays] = useState('2');
  const [escapeBudget, setEscapeBudget] = useState('₹2,500 – ₹5,000');

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      try {
        const [catRes, distRes, nearbyRes, tnRes, klRes, wfRes, mtRes, vpRes, stRes] =
          await Promise.all([
            api.getCategories(),
            api.getDistricts(),
            api.getDestinations({
              lat: location.lat,
              lng: location.lng,
              radiusKm: 150,
              sort: 'nearest',
              limit: 8,
            }),
            api.getDestinations({ state: 'Tamil Nadu', limit: 4 }),
            api.getDestinations({ state: 'Kerala', limit: 4 }),
            api.getDestinations({ category: 'waterfalls', limit: 4 }),
            api.getDestinations({ category: 'mountains', limit: 4 }),
            api.getDestinations({ category: 'viewpoints', limit: 4 }),
            api.getStories({ sort: 'trending' }),
          ]);

        if (!active) return;
        setCategories(catRes.categories);
        setStates(distRes.states);
        setNearbyDestinations(nearbyRes.destinations);
        setTnDestinations(tnRes.destinations);
        setKlDestinations(klRes.destinations);
        setWaterfalls(wfRes.destinations);
        setMountains(mtRes.destinations);
        setViewpoints(vpRes.destinations);
        setStories(stRes.stories.slice(0, 3));
        setSelectedMapSpot(nearbyRes.destinations[0] ?? tnRes.destinations[0] ?? null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadAll();
    return () => {
      active = false;
    };
  }, [location.lat, location.lng]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const radiusVal = heroRadius === 'custom' ? customRadius : heroRadius;
    const qs = new URLSearchParams();
    if (heroQuery.trim()) qs.set('q', heroQuery.trim());
    if (radiusVal) qs.set('radiusKm', radiusVal);
    navigate(`/explore?${qs.toString()}`);
  };

  const handleDetectGps = async () => {
    const res = await detectCurrentLocation();
    showToast(res.message, res.ok ? 'success' : 'info');
  };

  const handleLikeStory = async (storyId: number) => {
    if (!user) {
      showToast('Sign in to appreciate explorer stories.', 'info');
      navigate('/login');
      return;
    }
    const res = await api.toggleStoryLike(storyId);
    setStories((prev) =>
      prev.map((s) =>
        s.id === storyId ? { ...s, likesCount: res.likesCount, viewerHasLiked: res.liked } : s,
      ),
    );
  };

  return (
    <div className="overflow-x-clip bg-[#F7F5ED]">
      {/* 1. CINEMATIC DISCOVERY HERO */}
      <section className="relative flex min-h-[92vh] flex-col justify-between overflow-hidden bg-[#092C25] pt-24 pb-12 text-white">
        <img
          src="/images/hero-waterfall.jpg"
          alt="Athirappilly rainforest waterfall cascading through morning mist in South India"
          className="animate-slow-zoom absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#092C25]/75 via-[#092C25]/45 to-[#092C25]/92" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-8">
              <div className="mb-5 inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 backdrop-blur-xs">
                <BrandLogo variant="emblem" to="" className="h-5 w-5 shrink-0 rounded-full bg-white p-0.5" />
                <span className="text-[11px] font-medium tracking-wide text-[#E9BD7C] sm:text-xs">
                  India&apos;s Hidden Travel Discovery Network · Google Maps Powered
                </span>
              </div>

              <h1 className="font-display text-[32px] font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
                India is full of places you&apos;ve never discovered.
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#F7F5ED]/90 sm:text-lg">
                Explore real hidden destinations, discover authentic travel experiences and plan your
                next journey with confidence.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/explore?sort=nearest"
                  className="inline-flex items-center gap-2 rounded-full bg-[#21865B] px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#43A878]"
                >
                  Explore Nearby
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/map"
                  className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  <MapIcon className="h-4 w-4 text-[#E9BD7C]" />
                  Open Google Map
                </Link>
                <Link
                  to="/planner"
                  className="inline-flex items-center gap-2 rounded-full border border-[#F49A35]/60 bg-[#F49A35]/15 px-5 py-3.5 text-sm font-semibold text-[#E9BD7C] backdrop-blur-xs transition hover:bg-[#F49A35] hover:text-white"
                >
                  <Route className="h-4 w-4" />
                  Plan a Trip
                </Link>
              </div>
            </div>

            {/* Interactive 3D Trail Compass */}
            <div className="hidden lg:col-span-4 lg:flex lg:flex-col lg:items-end lg:gap-4">
              <div className="animate-float-gentle rounded-3xl border border-white/15 bg-[#092C25]/55 p-5 text-center backdrop-blur-md">
                <InteractiveCompass3D size={156} className="mx-auto" />
                <p className="mt-2 font-display text-xs font-bold uppercase tracking-wider text-[#E9BD7C]">
                  Interactive Trail Compass
                </p>
                <p className="mt-0.5 text-[11px] text-white/75">
                  Origin: {location.label.split(',')[0]}
                </p>
              </div>
            </div>
          </div>

          {/* Location-Based Search Panel */}
          <form
            onSubmit={handleHeroSearch}
            className="mt-10 rounded-2xl border border-[#123F32]/12 bg-[#F7F5ED] p-3 text-[#202A27] editorial-shadow-lg sm:rounded-3xl sm:p-4"
          >
            <div className="grid gap-3 md:grid-cols-12 md:items-center">
              <div className="min-w-0 md:col-span-4">
                <label className="mb-1 block text-[11px] font-semibold text-[#75827A]">
                  Starting Location
                </label>
                <div className="flex items-center gap-1.5 rounded-xl border border-[#123F32]/15 bg-white px-3 py-2">
                  <MapPin className="h-4 w-4 shrink-0 text-[#21865B]" />
                  <select
                    aria-label="Starting location"
                    value={location.label}
                    onChange={(e) => {
                      const picked = PRESET_LOCATIONS.find((p) => p.label === e.target.value);
                      if (picked) setLocation(picked);
                    }}
                    className="min-w-0 w-full bg-transparent text-xs font-medium text-[#123F32] focus:outline-none"
                  >
                    {location.isLiveGps && <option value={location.label}>{location.label}</option>}
                    {PRESET_LOCATIONS.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleDetectGps}
                    disabled={detecting}
                    title="Use My Location"
                    aria-label="Use current location"
                    className="rounded-lg bg-[#DCE9DF] p-1.5 text-[#123F32] transition hover:bg-[#21865B] hover:text-white"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="min-w-0 md:col-span-4">
                <label className="mb-1 block text-[11px] font-semibold text-[#75827A]">
                  Search Waterfalls, Hills, Lakes or Places
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-[#123F32]/15 bg-white px-3 py-2">
                  <Search className="h-4 w-4 shrink-0 text-[#75827A]" />
                  <input
                    type="text"
                    value={heroQuery}
                    onChange={(e) => setHeroQuery(e.target.value)}
                    placeholder="Hidden waterfalls near Coimbatore, Idukki..."
                    className="min-w-0 w-full bg-transparent text-xs text-[#202A27] focus:outline-none"
                  />
                </div>
              </div>

              <div className="min-w-0 md:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-[#75827A]">
                  Travel Radius
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Travel radius"
                    value={heroRadius}
                    onChange={(e) => setHeroRadius(e.target.value)}
                    className="w-full rounded-xl border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-semibold text-[#123F32]"
                  >
                    <option value="10">10 KM</option>
                    <option value="25">25 KM</option>
                    <option value="50">50 KM</option>
                    <option value="100">100 KM</option>
                    <option value="150">150 KM</option>
                    <option value="200">200 KM</option>
                    <option value="custom">Custom</option>
                  </select>
                  {heroRadius === 'custom' && (
                    <input
                      type="number"
                      min={5}
                      max={600}
                      value={customRadius}
                      onChange={(e) => setCustomRadius(e.target.value)}
                      className="w-16 rounded-xl border border-[#123F32]/15 bg-white px-2 py-2 text-xs font-semibold"
                    />
                  )}
                </div>
              </div>

              <div className="md:col-span-2 md:self-end">
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#123F32] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#092C25]"
                >
                  <Search className="h-4 w-4" />
                  Discover
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* 2. EXPLORE NEARBY */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
              Origin: {location.label}
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-extrabold text-[#123F32]">
              Explore nearby hidden places.
            </h2>
          </div>
          <div className="flex gap-2">
            <Link
              to="/radar"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#123F32]/20 bg-white px-4 py-2 text-xs font-semibold text-[#123F32] hover:bg-[#DCE9DF]/40"
            >
              <Radar className="h-3.5 w-3.5 text-[#21865B]" />
              Hidden Spot Radar
            </Link>
            <Link
              to="/explore?sort=nearest"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white"
            >
              View All Nearby
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <DestinationCardSkeleton key={i} />)
            : nearbyDestinations.slice(0, 4).map((d) => <DestinationCard key={d.id} destination={d} />)}
        </div>
      </section>

      {/* 3. DISCOVER TAMIL NADU */}
      <section className="bg-white py-16 border-y border-[#123F32]/8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#F49A35]">
                Priority Region · Tamil Nadu
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-extrabold text-[#123F32]">
                Discover Tamil Nadu.
              </h2>
              <p className="mt-1 text-sm text-[#75827A]">
                Coimbatore, Nilgiris, Dindigul, Theni, Dharmapuri, Erode, Salem, Namakkal &amp; beyond.
              </p>
            </div>
            <Link
              to="/districts?state=Tamil%20Nadu"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#123F32] hover:text-[#21865B]"
            >
              Explore Tamil Nadu Districts
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {tnDestinations.map((d) => (
              <DestinationCard key={d.id} destination={d} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. DISCOVER KERALA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
              Priority Region · Kerala
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-extrabold text-[#123F32]">
              Discover Kerala.
            </h2>
            <p className="mt-1 text-sm text-[#75827A]">
              Idukki, Wayanad, Thrissur, Palakkad, Kollam, Pathanamthitta, Kasaragod &amp; backwaters.
            </p>
          </div>
          <Link
            to="/districts?state=Kerala"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#123F32] hover:text-[#21865B]"
          >
            Explore Kerala Districts
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {klDestinations.map((d) => (
            <DestinationCard key={d.id} destination={d} />
          ))}
        </div>
      </section>

      {/* 5. EXPLORE ALL INDIA */}
      <section className="bg-[#DCE9DF]/45 py-16 border-y border-[#123F32]/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#103B54]">
                India → State → District → Locality
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-extrabold text-[#123F32]">
                Explore across India.
              </h2>
            </div>
            <Link
              to="/districts"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#123F32] px-5 py-2.5 text-xs font-semibold text-white"
            >
              <Globe className="h-3.5 w-3.5" />
              Open Hierarchy Explorer
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            {states.map((st) => (
              <Link
                key={st.state}
                to={`/districts?state=${encodeURIComponent(st.state)}`}
                className="rounded-2xl border border-[#123F32]/12 bg-white p-5 editorial-shadow transition hover:-translate-y-0.5 hover:border-[#21865B]"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#21865B]">India</p>
                <h3 className="mt-1 font-display text-lg font-bold text-[#123F32]">{st.state}</h3>
                <p className="mt-1 text-xs text-[#75827A]">
                  {st.districts.length} districts · {st.totalDestinations} spots
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6, 7, 8 — HIDDEN WATERFALLS, MOUNTAIN ESCAPES, SCENIC VIEWPOINTS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-16">
        <div>
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Droplets className="h-6 w-6 text-[#103B54]" />
              <h2 className="font-display text-2xl font-extrabold text-[#123F32] sm:text-3xl">
                Hidden waterfalls.
              </h2>
            </div>
            <Link to="/categories/waterfalls" className="text-xs font-semibold text-[#21865B] hover:underline">
              All Waterfalls →
            </Link>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {waterfalls.map((d) => (
              <DestinationCard key={d.id} destination={d} />
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Mountain className="h-6 w-6 text-[#123F32]" />
              <h2 className="font-display text-2xl font-extrabold text-[#123F32] sm:text-3xl">
                Mountain escapes.
              </h2>
            </div>
            <Link to="/categories/mountains" className="text-xs font-semibold text-[#21865B] hover:underline">
              All Mountains →
            </Link>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {mountains.map((d) => (
              <DestinationCard key={d.id} destination={d} />
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Compass className="h-6 w-6 text-[#F49A35]" />
              <h2 className="font-display text-2xl font-extrabold text-[#123F32] sm:text-3xl">
                Scenic viewpoints &amp; all {categories.length} terrains.
              </h2>
            </div>
            <Link to="/categories" className="text-xs font-semibold text-[#21865B] hover:underline">
              All {categories.length} Categories →
            </Link>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {viewpoints.map((d) => (
              <DestinationCard key={d.id} destination={d} />
            ))}
          </div>
        </div>
      </section>

      {/* 9. INTERACTIVE GOOGLE MAP */}
      <section className="bg-white py-16 border-y border-[#123F32]/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
                Google Maps Platform Integration
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-extrabold text-[#123F32]">
                Interactive Google Map.
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full border border-[#123F32]/15 bg-[#F7F5ED] p-1">
                <button
                  type="button"
                  onClick={() => setMapViewMode('map')}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    mapViewMode === 'map' ? 'bg-[#123F32] text-white' : 'text-[#75827A]'
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" /> Map
                </button>
                <button
                  type="button"
                  onClick={() => setMapViewMode('list')}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    mapViewMode === 'list' ? 'bg-[#123F32] text-white' : 'text-[#75827A]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" /> List
                </button>
              </div>
              <Link
                to="/map"
                className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white"
              >
                Full Google Map
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-8">
              {mapViewMode === 'map' ? (
                <GoogleHotSpotMap
                  destinations={nearbyDestinations}
                  center={[location.lat, location.lng]}
                  originCoords={{ lat: location.lat, lng: location.lng, label: location.label }}
                  radiusKm={150}
                  selectedId={selectedMapSpot?.id ?? null}
                  onSelectDestination={(d) => setSelectedMapSpot(d)}
                  className="h-[440px] w-full rounded-3xl border border-[#123F32]/12"
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {nearbyDestinations.slice(0, 4).map((d) => (
                    <DestinationCard key={d.id} destination={d} />
                  ))}
                </div>
              )}
            </div>

            <div className="min-w-0 lg:col-span-4 rounded-3xl border border-[#123F32]/12 bg-[#F7F5ED]/60 p-5">
              {selectedMapSpot ? (
                <div className="flex h-full flex-col justify-between">
                  <div>
                    <div className="relative h-44 overflow-hidden rounded-2xl">
                      <DestinationImage
                        src={selectedMapSpot.heroImage}
                        alt={selectedMapSpot.name}
                        attribution={selectedMapSpot.mediaMetadata?.[0]}
                        showCreditPill
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <SourceBadge sourceType={selectedMapSpot.sourceType} />
                      <RiskBadge level={selectedMapSpot.riskLevel} />
                    </div>
                    <h3 className="mt-2 font-display text-xl font-bold text-[#123F32]">
                      {selectedMapSpot.name}
                    </h3>
                    <p className="text-xs text-[#75827A]">
                      {selectedMapSpot.district}, {selectedMapSpot.state}
                      {selectedMapSpot.distanceKm !== undefined ? ` · ${selectedMapSpot.distanceKm} km geo` : ''}
                    </p>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#202A27]/85">
                      {selectedMapSpot.shortExcerpt}
                    </p>
                    <div className="mt-3">
                      <RatingStars
                        rating={selectedMapSpot.averageRating}
                        reviewCount={selectedMapSpot.reviewCount}
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2 pt-3 border-t border-[#123F32]/10">
                    <Link
                      to={`/destinations/${selectedMapSpot.slug}`}
                      className="flex-1 rounded-full bg-[#21865B] py-2.5 text-center text-xs font-semibold text-white hover:bg-[#123F32]"
                    >
                      View Details
                    </Link>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&origin=${location.lat},${location.lng}&destination=${selectedMapSpot.latitude},${selectedMapSpot.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-[#123F32]/20 bg-white px-4 py-2.5 text-xs font-semibold text-[#123F32]"
                    >
                      Directions
                    </a>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#75827A]">Select a destination marker to preview details.</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 10. WEEKEND ESCAPE RECOMMENDATIONS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#123F32] p-8 text-white editorial-shadow-lg sm:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <p className="text-xs font-bold uppercase tracking-widest text-[#E9BD7C]">
                Weekend Escape Finder
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold">
                Not sure where to drive this weekend?
              </h2>
              <p className="mt-2 text-sm text-white/80">
                Choose your available days and budget around {location.label.split(',')[0]}, or launch
                Multi-Stop Road Trip Mode for fuel, meals, and hospital stops.
              </p>
            </div>
            <div className="lg:col-span-6 grid gap-3 sm:grid-cols-3 items-end">
              <div>
                <label className="block text-[11px] text-[#E9BD7C] font-semibold">Duration</label>
                <select
                  value={escapeDays}
                  onChange={(e) => setEscapeDays(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-[#123F32]"
                >
                  <option value="1">1-Day Escape</option>
                  <option value="2">2-Day Weekend</option>
                  <option value="3">3-Day Extended</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#E9BD7C] font-semibold">Budget Target</label>
                <select
                  value={escapeBudget}
                  onChange={(e) => setEscapeBudget(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-[#123F32]"
                >
                  <option value="Under ₹2,000">Under ₹2,000</option>
                  <option value="₹2,500 – ₹5,000">₹2,500 – ₹5,000</option>
                  <option value="₹5,000 – ₹12,000">₹5,000 – ₹12,000</option>
                </select>
              </div>
              <Link
                to={`/planner?days=${escapeDays}&budget=${encodeURIComponent(escapeBudget)}`}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#F49A35] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#e18824]"
              >
                Find Escapes
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 11. DESTINATION SAFETY */}
      <section className="bg-[#DCE9DF]/45 py-16 border-y border-[#123F32]/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#123F32]">
              <ShieldCheck className="h-4 w-4 text-[#21865B]" />
              Real-World Safety Intelligence
            </span>
            <h2 className="font-display text-3xl font-extrabold text-[#123F32]">
              Never mistake a five-star rating for safe terrain.
            </h2>
            <p className="text-sm leading-relaxed text-[#202A27]/85">
              Waterfalls surge during monsoon bursts, mountain hairpins lose visibility in fog, and
              protected forests enforce strict checkpost gates. Every HotSpot record isolates terrain
              difficulty, water depth, wildlife movement, mobile signal, and verification dates.
            </p>
            <div className="flex flex-wrap gap-2">
              <RiskBadge level="low" size="md" />
              <RiskBadge level="medium" size="md" />
              <RiskBadge level="high" size="md" />
            </div>
          </div>
          <div className="lg:col-span-6 rounded-3xl bg-[#092C25] p-4">
            <TerrainHorizon3D className="h-52" />
            <p className="px-2 pt-1 text-xs text-[#E9BD7C]">
              3D Elevation Visualizer · Transparent Terrain &amp; Safety Layer
            </p>
          </div>
        </div>
      </section>

      {/* 12. COMMUNITY DISCOVERIES */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
              Community Field Network
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-extrabold text-[#123F32]">
              Community discoveries &amp; stories.
            </h2>
          </div>
          <div className="flex gap-2">
            <Link
              to="/community"
              className="rounded-full border border-[#123F32]/20 bg-white px-5 py-2 text-xs font-semibold text-[#123F32]"
            >
              Read Stories
            </Link>
            <Link
              to="/contributions"
              className="rounded-full bg-[#F49A35] px-5 py-2 text-xs font-semibold text-white"
            >
              Suggest a Spot
            </Link>
          </div>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {stories.map((s) => (
            <StoryCard key={s.id} story={s} onLikeToggle={handleLikeStory} />
          ))}
        </div>
      </section>

      {/* 13. AI TRIP PLANNER & ROAD TRIP MODE */}
      <section className="bg-white py-16 border-t border-[#123F32]/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-[#123F32]/12 bg-[#F7F5ED] p-7">
            <Sparkles className="h-7 w-7 text-[#21865B]" />
            <h3 className="mt-3 font-display text-2xl font-bold text-[#123F32]">
              AI Travel Planner 2.0
            </h3>
            <p className="mt-2 text-sm text-[#75827A]">
              Organize verified destinations, driving times, budget targets, and weather warnings into
              a morning-to-evening editable itinerary with shareable links and offline snapshots.
            </p>
            <Link
              to="/planner"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#123F32] px-6 py-2.5 text-xs font-semibold text-white"
            >
              <Calendar className="h-3.5 w-3.5" />
              Open Trip Planner
            </Link>
          </div>

          <div className="rounded-3xl border border-[#123F32]/12 bg-[#DCE9DF]/45 p-7">
            <Route className="h-7 w-7 text-[#103B54]" />
            <h3 className="mt-3 font-display text-2xl font-bold text-[#123F32]">
              Multi-Stop Road Trip Mode
            </h3>
            <p className="mt-2 text-sm text-[#75827A]">
              Chain corridors like Coimbatore → Valparai → Athirappilly → Kochi, optimize stop order,
              calculate budgets, and inspect petrol stations &amp; hospitals along your drive.
            </p>
            <Link
              to="/road-trip"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#21865B] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Launch Road Trip Mode
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 14. FINAL CALL TO ACTION */}
      <section className="relative overflow-hidden bg-[#092C25] py-20 text-white">
        <img
          src="/images/cta-evergreen.jpg"
          alt="Misty Western Ghats mountain valley at sunrise from Kolukkumalai"
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#092C25]/92 via-[#092C25]/75 to-[#092C25]/88" />
        <div className="relative z-10 mx-auto max-w-4xl px-4 text-center">
          <h2 className="font-display text-3xl font-extrabold sm:text-5xl">
            Explore more. Travel smarter. Discover the unexpected.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/80 sm:text-base">
            Join travellers building India&apos;s most trustworthy hidden-destination network.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/explore"
              className="rounded-full bg-[#21865B] px-7 py-3 text-sm font-semibold text-white hover:bg-[#43A878]"
            >
              Explore Hidden Spots
            </Link>
            <Link
              to={user ? '/dashboard' : '/register'}
              className="rounded-full border border-white/35 bg-white/10 px-7 py-3 text-sm font-semibold text-white"
            >
              {user ? 'My Explorer Dashboard' : 'Join HotSpot Free'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
