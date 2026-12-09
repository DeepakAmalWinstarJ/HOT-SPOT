import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  ExternalLink,
  Fuel,
  Hospital,
  MapPin,
  Plus,
  Route,
  Search,
  Sparkles,
  Trash2,
  Utensils,
  Wallet,
} from 'lucide-react';
import type {
  Destination,
  GooglePlaceLiveResult,
  GoogleTravelMode,
  RoutePreviewResponse,
  TripTimelineStop,
} from '@shared/types';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PRESET_LOCATIONS, useLocationContext } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { GoogleHotSpotMap } from '@/components/map/GoogleHotSpotMap';
import { GooglePlacesSearch } from '@/components/map/GooglePlacesSearch';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { DestinationImage } from '@/components/ui/DestinationImage';

interface RoadTripStop {
  uid: string;
  name: string;
  latitude: number;
  longitude: number;
  state: string;
  district: string;
  categoryName: string;
  riskLevel?: Destination['riskLevel'];
  slug?: string;
  destinationId?: number;
  googlePlaceId?: string | null;
  heroImage?: string | null;
}

export const RoadTripPage: React.FC = () => {
  const { user } = useAuth();
  const { location, detectCurrentLocation } = useLocationContext();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tripTitle, setTripTitle] = useState('Western Ghats Hidden Circuit');
  const [origin, setOrigin] = useState<{ label: string; lat: number; lng: number }>({
    label: location.label,
    lat: location.lat,
    lng: location.lng,
  });
  const [travelMode, setTravelMode] = useState<GoogleTravelMode>('DRIVE');
  const [catalog, setCatalog] = useState<Destination[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [stops, setStops] = useState<RoadTripStop[]>([]);
  const [routeResult, setRouteResult] = useState<RoutePreviewResponse | null>(null);
  const [computing, setComputing] = useState(false);

  const [nearbyPlaces, setNearbyPlaces] = useState<GooglePlaceLiveResult[]>([]);
  const [nearbyConfigured, setNearbyConfigured] = useState<boolean | null>(null);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const [fuelRateInrPerKm, setFuelRateInrPerKm] = useState(9);
  const [stayNights, setStayNights] = useState(1);
  const [stayCostPerNight, setStayCostPerNight] = useState(2500);

  useEffect(() => {
    api
      .getDestinations({ limit: 40 })
      .then((res) => {
        setCatalog(res.destinations);
        if (stops.length === 0 && res.destinations.length >= 2) {
          const initial = res.destinations.slice(0, 3).map((d) => ({
            uid: `dest-${d.id}`,
            name: d.name,
            latitude: d.latitude,
            longitude: d.longitude,
            state: d.state,
            district: d.district,
            categoryName: d.categoryName || 'Hidden Spot',
            riskLevel: d.riskLevel,
            slug: d.slug,
            destinationId: d.id,
            googlePlaceId: d.googlePlaceId,
            heroImage: d.heroImage,
          }));
          setStops(initial);
        }
      })
      .catch(() => {});
  }, []);

  const filteredCatalog = catalog.filter((d) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      d.district.toLowerCase().includes(q) ||
      d.state.toLowerCase().includes(q) ||
      (d.categoryName || '').toLowerCase().includes(q)
    );
  });

  const addDestinationStop = (d: Destination) => {
    if (stops.some((s) => s.destinationId === d.id)) {
      showToast(`${d.name} is already on your route.`, 'info');
      return;
    }
    setStops((prev) => [
      ...prev,
      {
        uid: `dest-${d.id}-${Date.now()}`,
        name: d.name,
        latitude: d.latitude,
        longitude: d.longitude,
        state: d.state,
        district: d.district,
        categoryName: d.categoryName || 'Hidden Spot',
        riskLevel: d.riskLevel,
        slug: d.slug,
        destinationId: d.id,
        googlePlaceId: d.googlePlaceId,
        heroImage: d.heroImage,
      },
    ]);
    setRouteResult(null);
  };

  const addGooglePlaceStop = (p: GooglePlaceLiveResult) => {
    setStops((prev) => [
      ...prev,
      {
        uid: `gp-${p.placeId}-${Date.now()}`,
        name: p.name,
        latitude: p.latitude,
        longitude: p.longitude,
        state: 'India',
        district: p.formattedAddress,
        categoryName: 'Google Place Stop',
        googlePlaceId: p.placeId,
      },
    ]);
    setRouteResult(null);
    showToast(`Added ${p.name} as route waypoint.`, 'success');
  };

  const moveStop = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= stops.length) return;
    const copy = [...stops];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setStops(copy);
    setRouteResult(null);
  };

  const removeStop = (uid: string) => {
    setStops((prev) => prev.filter((s) => s.uid !== uid));
    setRouteResult(null);
  };

  const handleComputeRoute = async (optimize = false) => {
    if (stops.length === 0) {
      showToast('Add at least 1 stop to compute a road trip route.', 'info');
      return;
    }
    setComputing(true);
    try {
      const dest = stops[stops.length - 1];
      const intermediates = stops.slice(0, -1).map((s) => ({ lat: s.latitude, lng: s.longitude }));
      const res = await api.computeRoute({
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: dest.latitude, lng: dest.longitude },
        intermediates,
        travelMode,
        optimizeWaypoints: optimize && intermediates.length > 1,
      });
      setRouteResult(res);

      // Reorder intermediate stops if Google Routes returned optimized indices
      const order = res.routes[0]?.waypointOrder;
      if (optimize && order && order.length === intermediates.length) {
        const prefix = stops.slice(0, -1);
        const reordered = order.map((oldIdx) => prefix[oldIdx]).filter(Boolean);
        if (reordered.length === prefix.length) {
          setStops([...reordered, dest]);
        }
      }

      if (!res.available) {
        showToast(res.message || 'Google Routes API key missing; showing straight-line fallback.', 'info');
      } else {
        showToast(
          optimize ? 'Waypoints optimized via Google Routes.' : 'Road trip route calculated.',
          'success',
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to compute route.', 'error');
    } finally {
      setComputing(false);
    }
  };

  const handleFindNearbySupport = async (
    type: 'gas_station' | 'hospital' | 'restaurant' | 'lodging',
  ) => {
    const anchor = stops[0] ?? { latitude: origin.lat, longitude: origin.lng, name: origin.label };
    setLoadingNearby(true);
    try {
      const res = await api.searchPlacesNearby(anchor.latitude, anchor.longitude, 25, [type]);
      setNearbyConfigured(res.configured);
      setNearbyPlaces(res.places);
      if (!res.configured) {
        showToast('Google Places server key not configured for live nearby search.', 'info');
      } else {
        showToast(`Found ${res.places.length} live facilities near ${anchor.name}.`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Nearby facility lookup failed.', 'error');
    } finally {
      setLoadingNearby(false);
    }
  };

  const estimatedDistanceKm =
    routeResult?.routes[0]?.distanceKm ??
    Math.round((routeResult?.straightLineKm ?? Math.max(45, stops.length * 65)) * 1.32);
  const estimatedFuelCost = Math.round(estimatedDistanceKm * fuelRateInrPerKm);
  const estimatedTotalCost = estimatedFuelCost + stayNights * stayCostPerNight + stops.length * 500;

  const googleMapsUrl =
    stops.length > 0
      ? `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${
          stops[stops.length - 1].latitude
        },${stops[stops.length - 1].longitude}${
          stops.length > 1
            ? `&waypoints=${stops
                .slice(0, -1)
                .map((s) => `${s.latitude},${s.longitude}`)
                .join('|')}`
            : ''
        }`
      : null;

  const handleSaveRoadTrip = async () => {
    if (stops.length === 0) return;
    if (!user) {
      showToast('Sign in to save your multi-stop road trip and share link.', 'info');
      navigate('/login');
      return;
    }
    setSaving(true);
    try {
      const itinerary: TripTimelineStop[] = stops.map((stop, idx) => ({
        timeOfDay: idx === 0 ? 'Morning' : idx === stops.length - 1 ? 'Evening' : 'Afternoon',
        timeLabel: `Stop ${idx + 1}`,
        title: stop.name,
        destinationId: stop.destinationId,
        destinationSlug: stop.slug,
        destinationName: stop.name,
        googlePlaceId: stop.googlePlaceId ?? undefined,
        categoryName: stop.categoryName,
        latitude: stop.latitude,
        longitude: stop.longitude,
        riskLevel: stop.riskLevel,
        notes: `${stop.categoryName} in ${stop.district}, ${stop.state}.`,
      }));
      const res = await api.saveTrip({
        title: tripTitle.trim() || 'India Road Trip',
        startingLocation: origin.label,
        startLat: origin.lat,
        startLng: origin.lng,
        travelDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        travellersCount: 2,
        durationDays: Math.max(1, stayNights + 1),
        maxRadiusKm: Math.max(100, estimatedDistanceKm),
        budgetRange: `~₹${estimatedTotalCost.toLocaleString('en-IN')}`,
        travelStyle: 'Road Trip Circuit',
        travelMode,
        interests: stops.map((s) => s.categoryName),
        mode: 'sample_preview',
        aiDisclaimer: 'Built in HotSpot Multi-Stop Road Trip Mode.',
        totalEstimatedDistanceKm: estimatedDistanceKm,
        estimatedBudgetSummary: `Est. Fuel ₹${estimatedFuelCost.toLocaleString('en-IN')} + Stay ₹${(
          stayNights * stayCostPerNight
        ).toLocaleString('en-IN')} + Food/Misc ₹${(stops.length * 500).toLocaleString('en-IN')}`,
        safetySummary:
          'Check live weather and forest/ghat timings before departure. Emergency India: 112 · Ambulance: 108.',
        itinerary,
      });
      if (res.trip.shareToken) {
        setShareUrl(`${window.location.origin}/trips/shared/${res.trip.shareToken}`);
      }
      showToast('Road trip saved with shareable link!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save road trip.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const mapDestinations: Destination[] = stops.map((s, idx) => ({
    id: s.destinationId ?? -(idx + 1),
    slug: s.slug || '',
    name: s.name,
    categorySlug: 'viewpoints',
    categoryName: s.categoryName,
    country: 'India',
    state: s.state,
    district: s.district,
    cityOrTaluk: '',
    locality: '',
    shortExcerpt: `Stop ${idx + 1} · ${s.categoryName}`,
    description: '',
    latitude: s.latitude,
    longitude: s.longitude,
    googlePlaceId: s.googlePlaceId ?? null,
    sourceType: s.destinationId ? 'hotspot_verified' : 'google_places',
    sourceName: s.destinationId ? 'HotSpot Verified' : 'Google Places',
    heroImage: s.heroImage ?? null,
    galleryImages: [],
    mediaMetadata: [],
    riskLevel: s.riskLevel ?? 'low',
    riskFactors: {
      terrainDifficulty: '',
      waterDepth: '',
      wildlifePresence: '',
      mobileNetwork: '',
      roadConditions: '',
      historicalIncidents: '',
      recommendations: [],
      warnings: [],
      emergencyGuidance: '',
      verifiedDate: null,
    },
    entryFee: null,
    openingHours: null,
    bestSeason: null,
    recommendedTime: null,
    accessibilityInfo: null,
    parkingInfo: null,
    facilities: [],
    averageRating: null,
    reviewCount: 0,
    isSampleData: true,
    isFeatured: false,
    isArchived: false,
    verificationStatus: 'approved',
    submittedByUserId: null,
    adminFeedback: null,
    verifiedAt: null,
    createdAt: '',
    updatedAt: '',
  }));

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#123F32]/10 pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
              HotSpot 2.0 · Multi-Stop Circuit Builder
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-extrabold text-[#123F32] sm:text-4xl">
              Multi-Stop Road Trip Mode
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#75827A]">
              Combine verified hidden spots across India with custom Google Places waypoints,
              optimize stop sequences, check fuel/hospitals nearby, and export to Google Maps.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleComputeRoute(true)}
              disabled={computing || stops.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#123F32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#21865B] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#F49A35]" />
              {computing ? 'Optimizing...' : 'Optimize Order & Route'}
            </button>
            <button
              type="button"
              onClick={handleSaveRoadTrip}
              disabled={saving || stops.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#21865B] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#123F32] disabled:opacity-50"
            >
              <Bookmark className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save & Share Trip'}
            </button>
          </div>
        </div>

        {shareUrl && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#21865B]/30 bg-[#DCE9DF] px-5 py-3 text-xs">
            <div>
              <p className="font-bold text-[#123F32]">Shareable Road Trip Link Created</p>
              <p className="break-all text-[#202A27]/80">{shareUrl}</p>
            </div>
            <Link
              to={shareUrl.replace(window.location.origin, '')}
              className="rounded-full bg-[#123F32] px-4 py-1.5 font-bold text-white"
            >
              View Public Page
            </Link>
          </div>
        )}

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Left: Route Builder & Stop Sequence */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow space-y-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                  Road Trip Name
                </label>
                <input
                  type="text"
                  value={tripTitle}
                  onChange={(e) => setTripTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3.5 py-2 text-sm font-bold text-[#123F32]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                    Origin Hub
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      const gps = await detectCurrentLocation();
                      if (gps.ok) {
                        const saved = localStorage.getItem('hotspot_location');
                        if (saved) {
                          const parsed = JSON.parse(saved);
                          setOrigin({ label: parsed.label, lat: parsed.lat, lng: parsed.lng });
                        }
                      } else {
                        showToast(gps.message, 'info');
                      }
                    }}
                    className="text-xs font-bold text-[#21865B] hover:underline"
                  >
                    Use GPS
                  </button>
                </div>
                <select
                  value={PRESET_LOCATIONS.some((p) => p.label === origin.label) ? origin.label : '__custom'}
                  onChange={(e) => {
                    const p = PRESET_LOCATIONS.find((x) => x.label === e.target.value);
                    if (p) setOrigin({ label: p.label, lat: p.lat, lng: p.lng });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-2 text-sm"
                >
                  {PRESET_LOCATIONS.map((p) => (
                    <option key={p.label} value={p.label}>
                      {p.label}
                    </option>
                  ))}
                  {!PRESET_LOCATIONS.some((p) => p.label === origin.label) && (
                    <option value="__custom">{origin.label}</option>
                  )}
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                {(['DRIVE', 'TWO_WHEELER', 'WALK'] as GoogleTravelMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTravelMode(m)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                      travelMode === m
                        ? 'bg-[#123F32] text-white'
                        : 'border border-[#123F32]/15 bg-[#F7F5ED] text-[#123F32]'
                    }`}
                  >
                    {m === 'DRIVE' ? 'Car / SUV' : m === 'TWO_WHEELER' ? 'Motorcycle' : 'Trek'}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Stop Sequence */}
            <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#123F32]">
                  Route Stops ({stops.length})
                </h2>
                {googleMapsUrl && (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#21865B] hover:underline"
                  >
                    Google Maps <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <div className="mt-3 space-y-2.5">
                {stops.length === 0 ? (
                  <p className="rounded-xl bg-[#F7F5ED] p-4 text-xs text-[#75827A]">
                    Select destinations below or search a Google Place to build your stop list.
                  </p>
                ) : (
                  stops.map((s, idx) => (
                    <div
                      key={s.uid}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#123F32]/10 bg-[#F7F5ED]/60 p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#123F32] text-[11px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#123F32]">{s.name}</p>
                          <p className="truncate text-[11px] text-[#75827A]">
                            {s.district}, {s.state} · {s.categoryName}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {s.riskLevel && <RiskBadge level={s.riskLevel} />}
                        <button
                          type="button"
                          onClick={() => moveStop(idx, -1)}
                          className="rounded-lg border border-[#123F32]/15 bg-white p-1 text-[#123F32]"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStop(idx, 1)}
                          className="rounded-lg border border-[#123F32]/15 bg-white p-1 text-[#123F32]"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStop(s.uid)}
                          className="rounded-lg border border-red-200 bg-white p-1 text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={() => handleComputeRoute(false)}
                disabled={computing || stops.length === 0}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#103B54] py-2.5 text-xs font-bold text-white hover:bg-[#123F32]"
              >
                <Route className="h-4 w-4" />
                Compute Google Road Polyline
              </button>
            </div>

            {/* Add Stops: Verified Catalog or Google Places */}
            <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow space-y-4">
              <h3 className="font-display text-sm font-bold text-[#123F32]">
                Add Stop via Google Places (India)
              </h3>
              <GooglePlacesSearch
                placeholder="Search fuel pump, viewpoint, town, or attraction..."
                onSelectPlace={addGooglePlaceStop}
              />

              <div className="pt-2 border-t border-[#123F32]/10">
                <h3 className="font-display text-sm font-bold text-[#123F32]">
                  Add Verified HotSpot Destination
                </h3>
                <div className="relative mt-2">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#75827A]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by state, district, or name..."
                    className="w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] pl-8 pr-3 py-2 text-xs"
                  />
                </div>
                <div className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
                  {filteredCatalog.slice(0, 12).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#123F32]/10 bg-[#F7F5ED]/60 p-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-9 w-12 shrink-0 overflow-hidden rounded-lg">
                          <DestinationImage src={d.heroImage} alt={d.name} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#123F32]">{d.name}</p>
                          <p className="truncate text-[10px] text-[#75827A]">
                            {d.district}, {d.state}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addDestinationStop(d)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#123F32] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#21865B]"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Google Map, Route Telemetry, Nearby Support & Budget */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-3xl border border-[#123F32]/10 bg-white p-4 editorial-shadow">
              <GoogleHotSpotMap
                destinations={mapDestinations}
                googlePlaces={nearbyPlaces}
                originCoords={{ lat: origin.lat, lng: origin.lng, label: origin.label }}
                routeGeometry={routeResult?.routes[0]?.geometry ?? null}
                className="h-[460px] w-full rounded-2xl"
              />
            </div>

            {routeResult && (
              <div className="rounded-2xl border border-[#103B54]/15 bg-white p-4 text-xs editorial-shadow">
                {routeResult.available && routeResult.routes[0] ? (
                  <p className="font-bold text-[#103B54]">
                    {routeResult.routes[0].label}: {routeResult.routes[0].distanceKm} km (~
                    {routeResult.routes[0].durationMinutes} minutes by {travelMode})
                  </p>
                ) : (
                  <p className="text-[#103B54]">
                    {routeResult.message ||
                      `Straight-line circuit sum ~${routeResult.straightLineKm} km (Estimated driving distance ~${estimatedDistanceKm} km).`}
                  </p>
                )}
              </div>
            )}

            {/* Nearby Road Support */}
            <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#123F32]">
                    Live Nearby Support Along Route
                  </h3>
                  <p className="text-xs text-[#75827A]">
                    Queries Google Places API (New) within 25 km of your first stop.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={loadingNearby}
                    onClick={() => handleFindNearbySupport('hospital')}
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-800 hover:bg-red-100"
                  >
                    <Hospital className="h-3.5 w-3.5" /> Hospitals
                  </button>
                  <button
                    type="button"
                    disabled={loadingNearby}
                    onClick={() => handleFindNearbySupport('gas_station')}
                    className="inline-flex items-center gap-1 rounded-full border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-1.5 text-xs font-bold text-[#123F32] hover:bg-[#DCE9DF]"
                  >
                    <Fuel className="h-3.5 w-3.5" /> Petrol Bunks
                  </button>
                  <button
                    type="button"
                    disabled={loadingNearby}
                    onClick={() => handleFindNearbySupport('restaurant')}
                    className="inline-flex items-center gap-1 rounded-full border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-1.5 text-xs font-bold text-[#123F32] hover:bg-[#DCE9DF]"
                  >
                    <Utensils className="h-3.5 w-3.5" /> Food Stops
                  </button>
                </div>
              </div>

              {nearbyConfigured === false && (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Live Google Places search requires `GOOGLE_MAPS_SERVER_KEY` in your server `.env`.
                </p>
              )}

              {nearbyPlaces.length > 0 && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {nearbyPlaces.slice(0, 6).map((p) => (
                    <a
                      key={p.placeId}
                      href={p.googleMapsUri}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#123F32]/10 bg-[#F7F5ED]/60 p-3 text-xs hover:bg-[#DCE9DF]/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#123F32]">{p.name}</p>
                        <p className="truncate text-[11px] text-[#75827A]">{p.formattedAddress}</p>
                      </div>
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#21865B]" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Editable Road Trip Budget */}
            <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#123F32]">
                  <Wallet className="h-4 w-4 text-[#F49A35]" />
                  Road Trip Cost Estimator
                </h3>
                <span className="text-sm font-extrabold text-[#21865B]">
                  ~₹{estimatedTotalCost.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
                <label className="block">
                  <span className="font-semibold text-[#75827A]">Vehicle Rate (₹/km)</span>
                  <input
                    type="number"
                    min={1}
                    value={fuelRateInrPerKm}
                    onChange={(e) => setFuelRateInrPerKm(Math.max(1, Number(e.target.value)))}
                    className="mt-1 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-1.5 font-bold"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#75827A]">Stay Nights</span>
                  <input
                    type="number"
                    min={0}
                    max={14}
                    value={stayNights}
                    onChange={(e) => setStayNights(Math.max(0, Number(e.target.value)))}
                    className="mt-1 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-1.5 font-bold"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#75827A]">Nightly Stay (₹)</span>
                  <input
                    type="number"
                    min={0}
                    step={250}
                    value={stayCostPerNight}
                    onChange={(e) => setStayCostPerNight(Math.max(0, Number(e.target.value)))}
                    className="mt-1 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-1.5 font-bold"
                  />
                </label>
              </div>
              <p className="mt-2 text-[11px] text-[#75827A]">
                Est. distance ~{estimatedDistanceKm} km · Fuel ~₹{estimatedFuelCost.toLocaleString('en-IN')}.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
