import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Calendar,
  Car,
  CheckSquare,
  CloudOff,
  Compass,
  ExternalLink,
  Footprints,
  Info,
  MapPin,
  Navigation,
  Route,
  Share2,
  ShieldAlert,
  Sparkles,
  TrainFront,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  Destination,
  GoogleTravelMode,
  RoutePreviewResponse,
  TripPlan,
  TripTimelineStop,
} from '@shared/types';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PRESET_LOCATIONS, useLocationContext } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { GoogleHotSpotMap } from '@/components/map/GoogleHotSpotMap';
import { GooglePlacesSearch } from '@/components/map/GooglePlacesSearch';
import { RiskBadge } from '@/components/ui/RiskBadge';

const TRAVEL_STYLES = [
  'Nature Escape',
  'Weekend Escape',
  'Adventure',
  'Relaxation',
  'Photography',
  'Family Trip',
  'Couple Trip',
  'Solo Exploration',
];

const INTEREST_OPTIONS = [
  'Waterfalls',
  'Viewpoints',
  'Lakes',
  'Forests',
  'Trekking',
  'Camping',
  'Beaches',
  'Historical Places',
  'Nature Trails',
  'Backwaters',
  'Wildlife',
  'Dams & Reservoirs',
  'Eco-Tourism Spots',
  'Sunrise & Sunset Points',
];

const TRAVEL_MODES: Array<{ value: GoogleTravelMode; label: string; icon: React.ReactNode }> = [
  { value: 'DRIVE', label: 'Drive', icon: <Car className="h-3.5 w-3.5" /> },
  { value: 'TWO_WHEELER', label: 'Two-Wheeler', icon: <Navigation className="h-3.5 w-3.5" /> },
  { value: 'WALK', label: 'Walk / Trek', icon: <Footprints className="h-3.5 w-3.5" /> },
  { value: 'TRANSIT', label: 'Transit', icon: <TrainFront className="h-3.5 w-3.5" /> },
];

const PROMPT_SUGGESTIONS = [
  'Plan a 2-day weekend escape from Kochi or Coimbatore with calm waterfalls.',
  'Suggest a one-day low-risk family nature trip within 120 KM.',
  'Build an offbeat hill & lake photography route around Valparai or Munnar.',
  'Create a heritage fort and mangrove dawn-to-dusk itinerary in Tamil Nadu.',
];

const DEFAULT_CHECKLIST = [
  { id: 'id_permits', label: 'Government ID & forest checkpost / entry permit copies', checked: true },
  { id: 'offline_snapshot', label: 'Offline trip snapshot saved before entering low-signal zones', checked: false },
  { id: 'first_aid', label: 'First-aid kit, leech socks / insect repellent & ORS hydration', checked: false },
  { id: 'emergency', label: 'Emergency numbers (112 National / 108 Ambulance) & local contact saved', checked: true },
  { id: 'rain_gear', label: 'Weather check, rain shell & high-grip trekking footwear', checked: false },
];

export const OFFLINE_TRIPS_KEY = 'hotspot_offline_trips';

export interface OfflineTripSnapshot {
  localId: string;
  syncedAt: string;
  title: string;
  startingLocation: string;
  travelDate: string;
  travellersCount: number;
  durationDays: number;
  travelMode: string;
  safetySummary: string;
  estimatedTotalBudgetInr: number;
  itinerary: TripTimelineStop[];
  checklist: Array<{ id: string; label: string; checked: boolean }>;
}

interface TripPlannerPageProps {
  initialWeekend?: boolean;
}

export const TripPlannerPage: React.FC<TripPlannerPageProps> = ({ initialWeekend = false }) => {
  const { user, capabilities } = useAuth();
  const { location, detectCurrentLocation } = useLocationContext();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [startLabel, setStartLabel] = useState(location.label);
  const [startCoords, setStartCoords] = useState<{ lat: number; lng: number }>({
    lat: location.lat,
    lng: location.lng,
  });
  const [travelDate, setTravelDate] = useState(() => {
    const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [travellersCount, setTravellersCount] = useState(2);
  const [durationDays, setDurationDays] = useState(initialWeekend ? 2 : 1);
  const [maxRadiusKm, setMaxRadiusKm] = useState(initialWeekend ? 180 : 120);
  const [budgetRange, setBudgetRange] = useState(initialWeekend ? '₹4,000 – ₹8,500' : '₹2,500 – ₹5,000');
  const [travelStyle, setTravelStyle] = useState(initialWeekend ? 'Weekend Escape' : 'Nature Escape');
  const [travelMode, setTravelMode] = useState<GoogleTravelMode>('DRIVE');
  const [riskPreference, setRiskPreference] = useState<'any' | 'low_only' | 'low_medium'>('low_medium');
  const [interests, setInterests] = useState<string[]>(['Waterfalls', 'Viewpoints', 'Forests']);
  const [promptText, setPromptText] = useState('');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedShareUrl, setSavedShareUrl] = useState<string | null>(null);
  const [plan, setPlan] = useState<Omit<TripPlan, 'id' | 'userId' | 'createdAt' | 'shareToken'> | null>(
    null,
  );
  const [routeResult, setRouteResult] = useState<RoutePreviewResponse | null>(null);
  const [routingLoading, setRoutingLoading] = useState(false);

  // Travel Readiness Checklist
  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST);

  // Editable Budget Estimator (INR)
  const [budgetBreakdown, setBudgetBreakdown] = useState({
    fuelInr: initialWeekend ? 1800 : 900,
    tollsInr: initialWeekend ? 350 : 150,
    foodInr: initialWeekend ? 1800 : 800,
    stayInr: initialWeekend ? 2800 : 0,
    entryFeesInr: 400,
    miscInr: 400,
  });

  useEffect(() => {
    if (initialWeekend) {
      setDurationDays(2);
      setMaxRadiusKm(180);
      setTravelStyle('Weekend Escape');
    }
  }, [initialWeekend]);

  const totalBudgetInr =
    budgetBreakdown.fuelInr +
    budgetBreakdown.tollsInr +
    budgetBreakdown.foodInr +
    budgetBreakdown.stayInr +
    budgetBreakdown.entryFeesInr +
    budgetBreakdown.miscInr;
  const perPersonBudgetInr = Math.round(totalBudgetInr / Math.max(1, travellersCount));

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  const applySuggestion = (text: string) => {
    setPromptText(text);
    if (text.includes('weekend')) {
      setDurationDays(2);
      setMaxRadiusKm(180);
      setTravelStyle('Weekend Escape');
    } else if (text.includes('120 KM')) {
      setDurationDays(1);
      setMaxRadiusKm(120);
      setRiskPreference('low_only');
      setTravelStyle('Family Trip');
    } else if (text.includes('photography')) {
      setTravelStyle('Photography');
      setInterests(['Viewpoints', 'Lakes']);
    } else if (text.includes('heritage')) {
      setInterests(['Historical Places', 'Forests']);
    }
  };

  const handleUseCurrentGps = async () => {
    const res = await detectCurrentLocation();
    if (res.ok) {
      const saved = localStorage.getItem('hotspot_location');
      if (saved) {
        const parsed = JSON.parse(saved);
        setStartLabel(parsed.label);
        setStartCoords({ lat: parsed.lat, lng: parsed.lng });
      }
      showToast(res.message, 'success');
    } else {
      showToast(res.message, 'info');
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setSavedShareUrl(null);
    setRouteResult(null);
    try {
      const res = await api.generateTrip({
        startingLocation: startLabel,
        startLat: startCoords.lat,
        startLng: startCoords.lng,
        travelDate,
        travellersCount,
        durationDays,
        maxRadiusKm,
        budgetRange,
        travelStyle,
        travelMode,
        riskPreference,
        interests,
        promptText,
      });
      setPlan(res.planPreview);

      const km = res.planPreview.totalEstimatedDistanceKm || 90;
      setBudgetBreakdown((prev) => ({
        ...prev,
        fuelInr: Math.round(km * (travelMode === 'TWO_WHEELER' ? 4 : 9)),
        stayInr: durationDays > 1 ? (durationDays - 1) * 2600 : 0,
        foodInr: durationDays * travellersCount * 450,
      }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate itinerary.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const geoStops = (plan?.itinerary ?? []).filter(
    (s): s is TripTimelineStop & { latitude: number; longitude: number } =>
      typeof s.latitude === 'number' && typeof s.longitude === 'number',
  );

  const handleComputeGoogleRoute = async () => {
    if (!plan || geoStops.length === 0) return;
    setRoutingLoading(true);
    try {
      const destStop = geoStops[geoStops.length - 1];
      const intermediates = geoStops.slice(0, -1).map((s) => ({ lat: s.latitude, lng: s.longitude }));
      const res = await api.computeRoute({
        origin: startCoords,
        destination: { lat: destStop.latitude, lng: destStop.longitude },
        intermediates,
        travelMode,
        optimizeWaypoints: intermediates.length > 1,
      });
      setRouteResult(res);
      if (!res.available) {
        showToast(res.message || 'Google Routes API key not configured; straight-line estimate shown.', 'info');
      } else {
        showToast('Live Google Routes polyline calculated.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to compute Google Route.', 'error');
    } finally {
      setRoutingLoading(false);
    }
  };

  const moveStop = (idx: number, dir: -1 | 1) => {
    if (!plan) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= plan.itinerary.length) return;
    const copy = [...plan.itinerary];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setPlan({ ...plan, itinerary: copy });
  };

  const removeStop = (idx: number) => {
    if (!plan) return;
    setPlan({
      ...plan,
      itinerary: plan.itinerary.filter((_, i) => i !== idx),
    });
  };

  const handleSaveTrip = async () => {
    if (!plan) return;
    if (!user) {
      showToast('Sign in to save and generate a shareable trip link.', 'info');
      navigate('/login');
      return;
    }
    setSaving(true);
    try {
      const res = await api.saveTrip({
        ...plan,
        travelMode,
        estimatedBudgetSummary: `Estimated total ₹${totalBudgetInr.toLocaleString('en-IN')} (~₹${perPersonBudgetInr.toLocaleString(
          'en-IN',
        )}/person). ${plan.estimatedBudgetSummary}`,
      });
      if (res.trip.shareToken) {
        const shareUrl = `${window.location.origin}/trips/shared/${res.trip.shareToken}`;
        setSavedShareUrl(shareUrl);
      }
      showToast('Trip saved! Shareable link and My Trip Plans entry created.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save trip.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOfflineSnapshot = () => {
    if (!plan) return;
    try {
      const existingRaw = localStorage.getItem(OFFLINE_TRIPS_KEY);
      const existing: OfflineTripSnapshot[] = existingRaw ? JSON.parse(existingRaw) : [];
      const snapshot: OfflineTripSnapshot = {
        localId: `offline-${Date.now()}`,
        syncedAt: new Date().toISOString(),
        title: plan.title,
        startingLocation: plan.startingLocation,
        travelDate: plan.travelDate,
        travellersCount: plan.travellersCount,
        durationDays: plan.durationDays,
        travelMode,
        safetySummary: plan.safetySummary,
        estimatedTotalBudgetInr: totalBudgetInr,
        itinerary: plan.itinerary,
        checklist,
      };
      const updated = [snapshot, ...existing.filter((x) => x.title !== snapshot.title)].slice(0, 12);
      localStorage.setItem(OFFLINE_TRIPS_KEY, JSON.stringify(updated));
      setChecklist((prev) =>
        prev.map((c) => (c.id === 'offline_snapshot' ? { ...c, checked: true } : c)),
      );
      showToast(
        'Offline trip snapshot saved in browser storage (note: live map tiles require connectivity).',
        'success',
      );
    } catch {
      showToast('Unable to write offline snapshot to browser storage.', 'error');
    }
  };

  const handleCopySummary = async () => {
    if (!plan) return;
    const summary = savedShareUrl
      ? `${plan.title}\nView read-only HotSpot itinerary: ${savedShareUrl}`
      : `${plan.title}\n${plan.itinerary.map((s, i) => `${i + 1}. ${s.timeLabel}: ${s.title}`).join('\n')}`;
    await navigator.clipboard.writeText(summary);
    showToast(savedShareUrl ? 'Shareable link copied to clipboard.' : 'Trip itinerary copied.', 'success');
  };

  const googleMapsMultiStopUrl =
    geoStops.length > 0
      ? `https://www.google.com/maps/dir/?api=1&origin=${startCoords.lat},${startCoords.lng}&destination=${
          geoStops[geoStops.length - 1].latitude
        },${geoStops[geoStops.length - 1].longitude}${
          geoStops.length > 1
            ? `&waypoints=${geoStops
                .slice(0, -1)
                .map((s) => `${s.latitude},${s.longitude}`)
                .join('|')}`
            : ''
        }`
      : null;

  const mapDestinations: Destination[] = geoStops
    .filter((s) => Boolean(s.destinationId))
    .map((s) => ({
      id: s.destinationId!,
      slug: s.destinationSlug || '',
      name: s.destinationName || s.title,
      categorySlug: 'viewpoints',
      categoryName: s.categoryName || 'Hidden Spot',
      country: 'India',
      state: '',
      district: '',
      cityOrTaluk: '',
      locality: '',
      shortExcerpt: s.notes,
      description: s.notes,
      latitude: s.latitude,
      longitude: s.longitude,
      googlePlaceId: s.googlePlaceId ?? null,
      sourceType: 'hotspot_verified',
      sourceName: 'HotSpot Trip Planner',
      heroImage: null,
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
      distanceKm: s.distanceFromPrevKm,
    }));

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header + Honest Capabilities Banner */}
        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-10">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
                {initialWeekend ? 'Weekend Escape Finder · India' : 'HotSpot 2.0 Trip Studio'}
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#123F32] sm:text-4xl">
                {initialWeekend
                  ? 'Weekend escapes within reach.'
                  : "Let's plan something unforgettable."}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[#75827A] sm:text-base">
                Combine verified Indian hidden spots, Google travel modes, editable budgets, offline
                readiness checklists, and shareable links.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/road-trip"
                className="inline-flex items-center gap-2 rounded-full border border-[#123F32]/20 bg-[#F7F5ED] px-4 py-2 text-xs font-bold text-[#123F32] hover:bg-[#DCE9DF]"
              >
                <Route className="h-3.5 w-3.5 text-[#21865B]" />
                Multi-Stop Road Trip Mode
              </Link>
              <div
                className={`rounded-2xl border px-4 py-2.5 text-xs max-w-xs ${
                  capabilities?.aiConfigured
                    ? 'border-[#21865B]/30 bg-[#DCE9DF]/60 text-[#123F32]'
                    : 'border-[#E9BD7C] bg-[#FFF9ED] text-[#103B54]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  {capabilities?.aiConfigured ? (
                    <>
                      <Sparkles className="h-4 w-4 text-[#21865B]" />
                      AI Active ({capabilities.aiProvider})
                    </>
                  ) : (
                    <>
                      <Info className="h-4 w-4 text-[#F49A35]" />
                      Curated Route Engine (No AI Key)
                    </>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] leading-snug">
                  {capabilities?.aiConfigured
                    ? 'Uses verified HotSpot coordinates grounded in real Indian geography.'
                    : 'Builds realistic day schedules directly from verified Indian destination coordinates.'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {PROMPT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => applySuggestion(s)}
                className="rounded-full border border-[#123F32]/15 bg-[#F7F5ED] px-3.5 py-1.5 text-xs font-semibold text-[#123F32] transition-colors hover:bg-[#DCE9DF]"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Main 2-column Studio */}
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Form Column */}
          <form
            onSubmit={handleGenerate}
            className="space-y-5 rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow lg:col-span-5"
          >
            <h2 className="font-display text-lg font-bold text-[#123F32]">Trip Parameters</h2>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                  Starting Hub or City
                </label>
                <button
                  type="button"
                  onClick={handleUseCurrentGps}
                  className="text-xs font-bold text-[#21865B] hover:underline"
                >
                  Use My GPS
                </button>
              </div>
              <select
                value={PRESET_LOCATIONS.some((p) => p.label === startLabel) ? startLabel : '__custom'}
                onChange={(e) => {
                  const found = PRESET_LOCATIONS.find((p) => p.label === e.target.value);
                  if (found) {
                    setStartLabel(found.label);
                    setStartCoords({ lat: found.lat, lng: found.lng });
                  }
                }}
                className="mt-1.5 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3.5 py-2.5 text-sm font-medium text-[#202A27]"
              >
                {PRESET_LOCATIONS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
                {!PRESET_LOCATIONS.some((p) => p.label === startLabel) && (
                  <option value="__custom">{startLabel}</option>
                )}
              </select>

              <div className="mt-2">
                <GooglePlacesSearch
                  placeholder="Or search any Indian starting city / landmark..."
                  onSelectPlace={(p) => {
                    setStartLabel(p.name);
                    setStartCoords({ lat: p.latitude, lng: p.longitude });
                  }}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                Travel Mode (Google Routes)
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TRAVEL_MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setTravelMode(m.value)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${
                      travelMode === m.value
                        ? 'border-[#123F32] bg-[#123F32] text-white'
                        : 'border-[#123F32]/15 bg-[#F7F5ED] text-[#123F32]'
                    }`}
                  >
                    {m.icon}
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                  Travel Date
                </label>
                <div className="relative mt-1.5">
                  <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#75827A]" />
                  <input
                    type="date"
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                  Travellers
                </label>
                <div className="relative mt-1.5">
                  <Users className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#75827A]" />
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={travellersCount}
                    onChange={(e) => setTravellersCount(Math.max(1, Number(e.target.value)))}
                    className="w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                  Duration ({durationDays} day{durationDays > 1 ? 's' : ''})
                </label>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="mt-3 w-full accent-[#21865B]"
                />
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                  Max Radius ({maxRadiusKm} km)
                </label>
                <input
                  type="range"
                  min={30}
                  max={500}
                  step={10}
                  value={maxRadiusKm}
                  onChange={(e) => setMaxRadiusKm(Number(e.target.value))}
                  className="mt-3 w-full accent-[#21865B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                  Travel Style
                </label>
                <select
                  value={travelStyle}
                  onChange={(e) => setTravelStyle(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-2.5 text-sm"
                >
                  {TRAVEL_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                  Safety Preference
                </label>
                <select
                  value={riskPreference}
                  onChange={(e) =>
                    setRiskPreference(e.target.value as 'any' | 'low_only' | 'low_medium')
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-2.5 text-sm"
                >
                  <option value="low_only">Low Risk Only</option>
                  <option value="low_medium">Low &amp; Medium Risk</option>
                  <option value="any">All Risk Tiers</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                Target Budget Tier
              </label>
              <select
                value={budgetRange}
                onChange={(e) => setBudgetRange(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-2.5 text-sm"
              >
                <option value="Under ₹2,000">Under ₹2,000</option>
                <option value="₹2,500 – ₹5,000">₹2,500 – ₹5,000</option>
                <option value="₹4,000 – ₹8,500">₹4,000 – ₹8,500</option>
                <option value="₹8,500 – ₹15,000">₹8,500 – ₹15,000</option>
                <option value="₹15,000+">₹15,000+</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                Destination Interests
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((item) => {
                  const active = interests.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleInterest(item)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[#123F32] text-white'
                          : 'border border-[#123F32]/15 bg-[#F7F5ED] text-[#202A27]'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#75827A]">
                Custom Prompt or Notes
              </label>
              <textarea
                rows={3}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="e.g. Avoid steep treks after noon, prefer calm scenic viewpoints or coastal backwaters."
                className="mt-1.5 w-full rounded-xl border border-[#123F32]/15 bg-[#F7F5ED] px-3.5 py-2.5 text-sm focus:border-[#21865B] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={generating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#123F32] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#21865B] disabled:opacity-60"
            >
              <Compass className="h-4 w-4" />
              {generating ? 'Building Itinerary...' : 'Generate Travel Plan'}
            </button>
          </form>

          {/* Itinerary Output Column */}
          <div className="space-y-6 lg:col-span-7">
            {!plan ? (
              <div className="flex h-full min-h-[440px] flex-col items-center justify-center rounded-3xl border border-dashed border-[#123F32]/20 bg-white/80 p-10 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCE9DF] text-[#123F32]">
                  <Compass className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-[#123F32]">
                  Your custom India exploration timeline appears here
                </h3>
                <p className="mt-2 max-w-md text-sm text-[#75827A]">
                  Choose your starting hub, travel mode, safety threshold, and interests, then press
                  &ldquo;Generate Travel Plan&rdquo; to inspect stops, road distances, budget estimates,
                  and readiness checks.
                </p>
              </div>
            ) : (
              <>
                <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#123F32]/10 pb-5">
                    <div>
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                          plan.mode === 'ai'
                            ? 'bg-[#DCE9DF] text-[#123F32]'
                            : 'bg-[#FFF3DA] text-[#9A5B13]'
                        }`}
                      >
                        {plan.mode === 'ai' ? 'AI Generated Route' : 'Curated Sample Itinerary'}
                      </span>
                      <h2 className="mt-2 font-display text-2xl font-extrabold text-[#123F32]">
                        {plan.title}
                      </h2>
                      <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#75827A]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#21865B]" />
                          From {plan.startingLocation}
                        </span>
                        <span>
                          Est. {plan.totalEstimatedDistanceKm} km · {plan.durationDays} day(s) · Mode:{' '}
                          {travelMode}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleComputeGoogleRoute}
                        disabled={routingLoading}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#103B54]/25 bg-white px-3.5 py-2 text-xs font-bold text-[#103B54] hover:bg-[#103B54]/5"
                      >
                        <Route className="h-3.5 w-3.5" />
                        {routingLoading ? 'Routing...' : 'Compute Google Route'}
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveOfflineSnapshot}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#123F32]/20 bg-[#F7F5ED] px-3.5 py-2 text-xs font-bold text-[#123F32] hover:bg-[#DCE9DF]"
                      >
                        <CloudOff className="h-3.5 w-3.5" />
                        Save Offline Snapshot
                      </button>
                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#123F32]/20 px-3.5 py-2 text-xs font-bold text-[#123F32] hover:bg-[#DCE9DF]"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveTrip}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#21865B] px-4 py-2 text-xs font-bold text-white hover:bg-[#123F32]"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                        {saving ? 'Saving...' : 'Save & Share Link'}
                      </button>
                    </div>
                  </div>

                  {savedShareUrl && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#21865B]/30 bg-[#DCE9DF]/60 px-4 py-3 text-xs">
                      <div>
                        <p className="font-bold text-[#123F32]">Read-only Shareable Trip Link Ready</p>
                        <p className="mt-0.5 break-all text-[#202A27]/80">{savedShareUrl}</p>
                      </div>
                      <Link
                        to={savedShareUrl.replace(window.location.origin, '')}
                        className="rounded-full bg-[#123F32] px-3.5 py-1.5 font-bold text-white hover:bg-[#21865B]"
                      >
                        Open Public View
                      </Link>
                    </div>
                  )}

                  <p className="mt-4 rounded-xl bg-[#F7F5ED] px-4 py-2.5 text-xs text-[#75827A]">
                    {plan.aiDisclaimer}
                  </p>

                  {routeResult && (
                    <div className="mt-4 rounded-2xl border border-[#103B54]/15 bg-[#103B54]/5 p-4 text-xs">
                      {routeResult.available && routeResult.routes[0] ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#103B54]">
                            {routeResult.routes[0].label}: {routeResult.routes[0].distanceKm} km road route (~
                            {routeResult.routes[0].durationMinutes} mins)
                          </span>
                          {googleMapsMultiStopUrl && (
                            <a
                              href={googleMapsMultiStopUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-bold text-[#21865B] hover:underline"
                            >
                              Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[#103B54]">
                          <span>{routeResult.message}</span>
                          {googleMapsMultiStopUrl && (
                            <a
                              href={googleMapsMultiStopUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-bold text-[#21865B] hover:underline"
                            >
                              Navigate on Google Maps <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Timeline Stops */}
                  <div className="mt-6 space-y-4">
                    {plan.itinerary.map((stop, idx) => (
                      <div
                        key={`${stop.title}-${idx}`}
                        className="rounded-2xl border border-[#123F32]/10 bg-[#F7F5ED]/60 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#21865B]">
                              {stop.timeOfDay} · {stop.timeLabel}
                            </span>
                            <h3 className="mt-0.5 font-display text-lg font-bold text-[#123F32]">
                              {stop.destinationSlug ? (
                                <Link
                                  to={`/destinations/${stop.destinationSlug}`}
                                  className="hover:underline"
                                >
                                  {stop.title}
                                </Link>
                              ) : (
                                stop.title
                              )}
                            </h3>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {stop.riskLevel && <RiskBadge level={stop.riskLevel} />}
                            <button
                              type="button"
                              onClick={() => moveStop(idx, -1)}
                              aria-label="Move stop earlier"
                              className="rounded-lg border border-[#123F32]/15 bg-white p-1 text-[#123F32]"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveStop(idx, 1)}
                              aria-label="Move stop later"
                              className="rounded-lg border border-[#123F32]/15 bg-white p-1 text-[#123F32]"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeStop(idx)}
                              aria-label="Remove stop"
                              className="rounded-lg border border-red-200 bg-white p-1 text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="mt-2 text-xs leading-relaxed text-[#202A27]/85">{stop.notes}</p>

                        <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-[#75827A]">
                          {stop.distanceFromPrevKm !== undefined && (
                            <span className="font-semibold text-[#103B54]">
                              Leg distance: {stop.distanceFromPrevKm} km (~{stop.estimatedDriveMinutes}m)
                            </span>
                          )}
                          {stop.facilitiesHint && <span>{stop.facilitiesHint}</span>}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Safety summary */}
                  <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs">
                    <p className="flex items-center gap-1.5 font-bold text-amber-950">
                      <ShieldAlert className="h-4 w-4" />
                      Safety &amp; Emergency Summary (India Emergency 112 · Medical 108)
                    </p>
                    <p className="mt-1 text-amber-900">{plan.safetySummary}</p>
                  </div>
                </div>

                {/* Travel Budget Calculator + Readiness Checklist */}
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#123F32]">
                        <Wallet className="h-4 w-4 text-[#F49A35]" />
                        Editable Budget Calculator
                      </h3>
                      <span className="text-xs font-extrabold text-[#21865B]">
                        ₹{totalBudgetInr.toLocaleString('en-IN')} total
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#75827A]">
                      Adjust estimated trip costs (~₹{perPersonBudgetInr.toLocaleString('en-IN')}{' '}
                      per explorer for {travellersCount}). Planning estimate only.
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                      {(
                        [
                          ['fuelInr', 'Fuel / Transport'],
                          ['tollsInr', 'Tolls & Parking'],
                          ['foodInr', 'Food & Water'],
                          ['stayInr', 'Stay / Camp'],
                          ['entryFeesInr', 'Entry Permits'],
                          ['miscInr', 'Buffer / Gear'],
                        ] as const
                      ).map(([field, label]) => (
                        <label key={field} className="block">
                          <span className="text-[11px] font-semibold text-[#75827A]">{label} (₹)</span>
                          <input
                            type="number"
                            min={0}
                            step={50}
                            value={budgetBreakdown[field]}
                            onChange={(e) =>
                              setBudgetBreakdown((prev) => ({
                                ...prev,
                                [field]: Math.max(0, Number(e.target.value)),
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-[#123F32]/15 bg-[#F7F5ED] px-2.5 py-1.5 text-xs font-bold text-[#123F32]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
                    <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#123F32]">
                      <CheckSquare className="h-4 w-4 text-[#21865B]" />
                      Travel Readiness Checklist
                    </h3>
                    <p className="mt-1 text-[11px] text-[#75827A]">
                      Tick essentials before departing into hill stations, ghats, or forests.
                    </p>
                    <div className="mt-3 space-y-2">
                      {checklist.map((item) => (
                        <label
                          key={item.id}
                          className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#F7F5ED]/80 px-3 py-2 text-xs text-[#202A27]"
                        >
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={() =>
                              setChecklist((prev) =>
                                prev.map((c) =>
                                  c.id === item.id ? { ...c, checked: !c.checked } : c,
                                ),
                              )
                            }
                            className="mt-0.5 accent-[#21865B]"
                          />
                          <span className={item.checked ? 'line-through text-[#75827A]' : ''}>
                            {item.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Route Map of Planned Stops */}
                {mapDestinations.length > 0 && (
                  <div className="rounded-3xl border border-[#123F32]/10 bg-white p-4 editorial-shadow">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-[#123F32]">
                        Google Maps Itinerary Preview
                      </h3>
                      {googleMapsMultiStopUrl && (
                        <a
                          href={googleMapsMultiStopUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#21865B] hover:underline"
                        >
                          Launch Multi-Stop in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                    <GoogleHotSpotMap
                      destinations={mapDestinations}
                      originCoords={{
                        lat: plan.startLat,
                        lng: plan.startLng,
                        label: plan.startingLocation,
                      }}
                      routeGeometry={routeResult?.routes[0]?.geometry ?? null}
                      className="h-72 w-full rounded-2xl"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
