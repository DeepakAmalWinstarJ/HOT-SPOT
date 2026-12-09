import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  List,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  Radar,
  Route,
  Star,
} from 'lucide-react';
import type {
  Category,
  Destination,
  GooglePlaceLiveResult,
  GoogleTravelMode,
  RoutePreviewResponse,
} from '@shared/types';
import { api } from '@/lib/api';
import { PRESET_LOCATIONS, useLocationContext } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { GoogleHotSpotMap } from '@/components/map/GoogleHotSpotMap';
import { GooglePlacesSearch } from '@/components/map/GooglePlacesSearch';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { DestinationImage } from '@/components/ui/DestinationImage';
import { SourceBadge } from '@/components/ui/SourceBadge';
import { RatingStars } from '@/components/ui/CommonUI';
import { DestinationCard } from '@/components/cards/DestinationCard';

export const MapExplorerPage: React.FC<{ initialRadar?: boolean }> = ({ initialRadar = false }) => {
  const { location, setLocation, detectCurrentLocation, detecting } = useLocationContext();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [googlePlaces, setGooglePlaces] = useState<GooglePlaceLiveResult[]>([]);
  const [selected, setSelected] = useState<Destination | null>(null);
  const [selectedGooglePlace, setSelectedGooglePlace] = useState<GooglePlaceLiveResult | null>(null);

  const [travelMode, setTravelMode] = useState<GoogleTravelMode>('DRIVE');
  const [routeData, setRouteData] = useState<RoutePreviewResponse | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [radiusMode, setRadiusMode] = useState('150');
  const [customRadius, setCustomRadius] = useState('120');
  const [radarActive, setRadarActive] = useState(initialRadar);
  const [radarLoading, setRadarLoading] = useState(false);

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [fullScreen, setFullScreen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(true);
  const [activeRouteIndex, setActiveRouteIndex] = useState(0);

  const effectiveRadiusKm =
    radiusMode === 'custom' ? Math.max(5, Number(customRadius) || 100) : Number(radiusMode);

  useEffect(() => {
    void api.getCategories().then((r) => setCategories(r.categories)).catch(() => null);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await api.getDestinations({
          q: q || undefined,
          category: category || undefined,
          lat: location.lat,
          lng: location.lng,
          radiusKm: effectiveRadiusKm,
          sort: 'nearest',
          limit: 60,
        });
        if (!active) return;
        setDestinations(res.destinations);
        if (res.destinations.length > 0 && !selectedGooglePlace) {
          setSelected((prev) =>
            prev && res.destinations.some((d) => d.id === prev.id) ? prev : res.destinations[0],
          );
        } else if (res.destinations.length === 0) {
          setSelected(null);
        }
      } catch {
        // ignore
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [q, category, effectiveRadiusKm, location.lat, location.lng, selectedGooglePlace]);

  const handleLoadRadarPlaces = async () => {
    setRadarLoading(true);
    setRadarActive(true);
    try {
      const res = await api.searchPlacesNearby(
        location.lat,
        location.lng,
        Math.min(effectiveRadiusKm, 50),
        ['tourist_attraction', 'natural_feature', 'park'],
      );
      if (!res.configured) {
        showToast(
          'Google Maps Server Key not configured — showing verified HotSpot radar pins only.',
          'info',
        );
      } else {
        setGooglePlaces(res.places);
        showToast(`Radar detected ${res.places.length} live Google Places nearby.`, 'success');
      }
    } finally {
      setRadarLoading(false);
    }
  };

  const handleLoadRoute = async (destLat: number, destLng: number, slug?: string) => {
    setRouteLoading(true);
    setActiveRouteIndex(0);
    try {
      const route = slug
        ? await api.getRoutePreview(slug, location.lat, location.lng, travelMode)
        : await api.computeRoute({
            origin: { lat: location.lat, lng: location.lng },
            destination: { lat: destLat, lng: destLng },
            travelMode,
          });
      setRouteData(route);
      if (!route.available) {
        showToast(route.message || 'Live Google Routes API unavailable.', 'info');
      }
    } catch {
      showToast('Failed to compute Google Route.', 'error');
    } finally {
      setRouteLoading(false);
    }
  };

  const activeRouteGeometry =
    routeData?.available && routeData.routes[activeRouteIndex]
      ? routeData.routes[activeRouteIndex].geometry
      : null;

  const googleDirectionsTravelMode =
    travelMode === 'WALK'
      ? 'walking'
      : travelMode === 'TRANSIT'
        ? 'transit'
        : 'driving';

  const activeTarget = selectedGooglePlace
    ? {
        name: selectedGooglePlace.name,
        lat: selectedGooglePlace.latitude,
        lng: selectedGooglePlace.longitude,
        slug: undefined,
      }
    : selected
      ? {
          name: selected.name,
          lat: selected.latitude,
          lng: selected.longitude,
          slug: selected.slug,
        }
      : null;

  return (
    <div
      className={`bg-[#F7F5ED] ${
        fullScreen ? 'fixed inset-0 z-[950] p-3' : 'min-h-screen pt-20 pb-10'
      }`}
    >
      <div className={fullScreen ? 'flex h-full flex-col gap-3' : 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'}>
        {/* Top Search & Radar Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#123F32]/12 bg-white p-3 editorial-shadow">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <GooglePlacesSearch
              className="min-w-[230px] flex-1 sm:max-w-sm"
              placeholder="Google Places: waterfalls, hotels, hospitals..."
              onTextSearch={(text) => setQ(text)}
              onSelectPlace={(place) => {
                setGooglePlaces([place]);
                setSelectedGooglePlace(place);
                setSelected(null);
                setRouteData(null);
              }}
            />

            <select
              aria-label="Origin city"
              value={location.label}
              onChange={(e) => {
                const picked = PRESET_LOCATIONS.find((p) => p.label === e.target.value);
                if (picked) {
                  setLocation(picked);
                  setRouteData(null);
                }
              }}
              className="rounded-full border border-[#123F32]/15 bg-[#F7F5ED] px-3 py-2 text-xs font-semibold text-[#123F32]"
            >
              {location.isLiveGps && <option value={location.label}>{location.label}</option>}
              {PRESET_LOCATIONS.map((p) => (
                <option key={p.label} value={p.label}>
                  Origin: {p.label.split(',')[0]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={async () => {
                const res = await detectCurrentLocation();
                setRouteData(null);
                showToast(res.message, res.ok ? 'success' : 'info');
              }}
              disabled={detecting}
              className="inline-flex items-center gap-1 rounded-full border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-semibold text-[#123F32] hover:bg-[#DCE9DF]/40"
            >
              <Navigation className="h-3.5 w-3.5 text-[#21865B]" />
              Use My Location
            </button>

            <select
              aria-label="Radius filter"
              value={radiusMode}
              onChange={(e) => setRadiusMode(e.target.value)}
              className="rounded-full border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-semibold text-[#123F32]"
            >
              <option value="5">5 KM</option>
              <option value="10">10 KM</option>
              <option value="25">25 KM</option>
              <option value="50">50 KM</option>
              <option value="100">100 KM</option>
              <option value="150">150 KM</option>
              <option value="200">200 KM</option>
              <option value="custom">Custom</option>
            </select>

            {radiusMode === 'custom' && (
              <input
                type="number"
                min={2}
                max={600}
                value={customRadius}
                onChange={(e) => setCustomRadius(e.target.value)}
                className="w-16 rounded-full border border-[#123F32]/15 px-2.5 py-2 text-xs font-semibold"
              />
            )}

            <select
              aria-label="Category filter"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-full border border-[#123F32]/15 bg-white px-3 py-2 text-xs font-semibold text-[#123F32]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleLoadRadarPlaces}
              disabled={radarLoading}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                radarActive
                  ? 'bg-[#F49A35] text-white'
                  : 'border border-[#123F32]/20 bg-white text-[#123F32] hover:bg-[#DCE9DF]/40'
              }`}
            >
              <Radar className="h-3.5 w-3.5" />
              {radarLoading ? 'Scanning...' : 'Hidden Spot Radar'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full border border-[#123F32]/15 bg-[#F7F5ED] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  viewMode === 'map' ? 'bg-[#123F32] text-white' : 'text-[#75827A]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Map
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  viewMode === 'list' ? 'bg-[#123F32] text-white' : 'text-[#75827A]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFullScreen((f) => !f)}
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#123F32]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#123F32]"
            >
              {fullScreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Main Content */}
        {viewMode === 'list' ? (
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>
        ) : (
          <div className={`grid gap-4 lg:grid-cols-12 ${fullScreen ? 'flex-1 min-h-0' : 'mt-4'}`}>
            <div className="relative lg:col-span-8">
              <GoogleHotSpotMap
                destinations={destinations}
                googlePlaces={googlePlaces}
                center={[location.lat, location.lng]}
                originCoords={{ lat: location.lat, lng: location.lng, label: location.label }}
                radiusKm={effectiveRadiusKm}
                selectedId={selected?.id ?? null}
                selectedPlaceId={selectedGooglePlace?.placeId ?? null}
                routeGeometry={activeRouteGeometry}
                onSelectDestination={(dest) => {
                  setSelected(dest);
                  setSelectedGooglePlace(null);
                  setRouteData(null);
                  setMobileSheetOpen(true);
                }}
                onSelectGooglePlace={(place) => {
                  setSelectedGooglePlace(place);
                  setSelected(null);
                  setRouteData(null);
                  setMobileSheetOpen(true);
                }}
                className={
                  fullScreen
                    ? 'h-[calc(100vh-120px)] w-full rounded-3xl border border-[#123F32]/12'
                    : 'h-[68vh] min-h-[480px] w-full rounded-3xl border border-[#123F32]/12'
                }
              />
            </div>

            <div className="lg:col-span-4">
              <div className="flex h-full flex-col rounded-3xl border border-[#123F32]/12 bg-white p-5 editorial-shadow">
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen((v) => !v)}
                  className="mb-3 flex w-full items-center justify-between lg:hidden"
                >
                  <span className="font-display text-sm font-bold text-[#123F32]">
                    {activeTarget?.name ?? 'Destination Preview'}
                  </span>
                  {mobileSheetOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                </button>

                <div className={`${mobileSheetOpen ? 'block' : 'hidden'} lg:flex lg:flex-1 lg:flex-col lg:justify-between`}>
                  {selectedGooglePlace ? (
                    <div className="space-y-3">
                      {selectedGooglePlace.photos[0] ? (
                        <div className="relative h-40 overflow-hidden rounded-2xl">
                          <img
                            src={`/api/places/photo?name=${encodeURIComponent(selectedGooglePlace.photos[0].name)}&maxWidthPx=720`}
                            alt={selectedGooglePlace.name}
                            className="h-full w-full object-cover"
                          />
                          {selectedGooglePlace.photos[0].authorAttributions[0] && (
                            <span className="absolute bottom-2 right-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] text-white">
                              Photo: {selectedGooglePlace.photos[0].authorAttributions[0].displayName}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="h-36 overflow-hidden rounded-2xl">
                          <DestinationImage src={null} alt={selectedGooglePlace.name} />
                        </div>
                      )}
                      <SourceBadge sourceType="google_places" />
                      <h2 className="font-display text-xl font-bold text-[#123F32]">
                        {selectedGooglePlace.name}
                      </h2>
                      <p className="text-xs text-[#75827A]">{selectedGooglePlace.formattedAddress}</p>
                      {selectedGooglePlace.rating !== null && (
                        <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#123F32]">
                          <Star className="h-3.5 w-3.5 fill-[#F49A35] text-[#F49A35]" />
                          {selectedGooglePlace.rating} ({selectedGooglePlace.userRatingCount ?? 0} Google reviews)
                        </p>
                      )}
                      <a
                        href={selectedGooglePlace.googleMapsUri}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#103B54] hover:underline"
                      >
                        View Source on Google Maps <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ) : selected ? (
                    <div className="space-y-3">
                      <div className="relative h-44 overflow-hidden rounded-2xl">
                        <DestinationImage
                          src={selected.heroImage}
                          alt={selected.name}
                          attribution={selected.mediaMetadata?.[0]}
                          showCreditPill
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <SourceBadge sourceType={selected.sourceType} />
                        <RiskBadge level={selected.riskLevel} />
                      </div>
                      <h2 className="font-display text-xl font-bold text-[#123F32]">
                        {selected.name}
                      </h2>
                      <p className="flex items-center gap-1 text-xs text-[#75827A]">
                        <MapPin className="h-3.5 w-3.5 text-[#21865B]" />
                        {selected.locality}, {selected.district}, {selected.state}
                      </p>
                      <div className="flex items-center justify-between">
                        <RatingStars rating={selected.averageRating} reviewCount={selected.reviewCount} />
                        {selected.distanceKm !== undefined && (
                          <span className="text-xs font-bold text-[#103B54]">
                            {selected.distanceKm} km geo
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-[#202A27]/85">
                        {selected.shortExcerpt}
                      </p>
                    </div>
                  ) : (
                    <div className="py-10 text-center text-sm text-[#75827A]">
                      No destinations inside {effectiveRadiusKm} KM. Expand your radius above.
                    </div>
                  )}

                  {/* Google Routes API Panel */}
                  {activeTarget && (
                    <div className="mt-4 space-y-3 border-t border-[#123F32]/10 pt-3">
                      <div className="rounded-2xl border border-[#123F32]/12 bg-[#F7F5ED] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#123F32]">
                            <Route className="h-3.5 w-3.5 text-[#21865B]" />
                            Google Routes
                          </span>
                          <select
                            aria-label="Travel mode"
                            value={travelMode}
                            onChange={(e) => setTravelMode(e.target.value as GoogleTravelMode)}
                            className="rounded-lg border border-[#123F32]/15 bg-white px-2 py-1 text-[11px] font-semibold"
                          >
                            <option value="DRIVE">Driving</option>
                            <option value="TWO_WHEELER">Two-Wheeler</option>
                            <option value="WALK">Walking</option>
                            <option value="TRANSIT">Public Transit</option>
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleLoadRoute(activeTarget.lat, activeTarget.lng, activeTarget.slug)
                          }
                          disabled={routeLoading}
                          className="mt-2 w-full rounded-full bg-[#123F32] py-1.5 text-[11px] font-semibold text-white hover:bg-[#092C25]"
                        >
                          {routeLoading ? 'Computing Google Route...' : 'Calculate Road Route'}
                        </button>

                        {routeData && (
                          <div className="mt-2 space-y-1.5 text-[11px]">
                            {routeData.available && routeData.routes.length > 0 ? (
                              routeData.routes.map((rt, idx) => (
                                <button
                                  key={rt.label}
                                  type="button"
                                  onClick={() => setActiveRouteIndex(idx)}
                                  className={`flex w-full justify-between rounded-lg px-2.5 py-1.5 text-left ${
                                    activeRouteIndex === idx
                                      ? 'bg-white font-bold text-[#123F32] shadow-xs'
                                      : 'text-[#75827A]'
                                  }`}
                                >
                                  <span>{rt.label}</span>
                                  <span>
                                    {rt.distanceKm} km · {rt.durationMinutes}m
                                  </span>
                                </button>
                              ))
                            ) : (
                              <p className="text-[#75827A]">
                                {routeData.message} (Geographic distance: {routeData.straightLineKm} km)
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2">
                        {selected && (
                          <Link
                            to={`/destinations/${selected.slug}`}
                            className="flex flex-1 items-center justify-center gap-1 rounded-full bg-[#21865B] py-2.5 text-xs font-semibold text-white hover:bg-[#123F32]"
                          >
                            View Details <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&origin=${location.lat},${location.lng}&destination=${activeTarget.lat},${activeTarget.lng}&travelmode=${googleDirectionsTravelMode}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-[#123F32]/20 bg-white px-3 py-2.5 text-xs font-semibold text-[#123F32] hover:bg-[#F7F5ED]"
                        >
                          Open in Google Maps <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
