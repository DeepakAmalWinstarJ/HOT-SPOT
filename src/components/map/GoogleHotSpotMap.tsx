import React, { useEffect, useRef, useState } from 'react';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

let mapsOptionsInitialized = false;
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import { ExternalLink, Layers, MapPin, ShieldAlert } from 'lucide-react';
import type { Destination, GooglePlaceLiveResult } from '@shared/types';

// Forest-green minimalist custom style for HotSpot Google Maps
const HOTSPOT_MAP_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#f5f4ee' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#202a27' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#ffffff' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#e2ece4' }] },
  { featureType: 'park', elementType: 'geometry', stylers: [{ color: '#cfe3d5' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#c4decb' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#f6d8a8' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#b7d7df' }] },
];

const CATEGORY_COLORS: Record<string, string> = {
  waterfalls: '#103B54',
  mountains: '#123F32',
  viewpoints: '#F49A35',
  lakes: '#21865B',
  beaches: '#E9BD7C',
  forests: '#092C25',
  trekking: '#21865B',
  camping: '#43A878',
  'nature-trails': '#21865B',
  'historical-places': '#103B54',
  wildlife: '#123F32',
  dams: '#103B54',
  backwaters: '#21865B',
};

function createPinSvg(color: string, active: boolean): string {
  const stroke = active ? '#F49A35' : '#FFFFFF';
  const scale = active ? 1.2 : 1;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(32 * scale)}" height="${Math.round(
    40 * scale,
  )}" viewBox="0 0 32 40">
    <path d="M16 1C8.3 1 2 7.3 2 15c0 10.5 14 23 14 23s14-12.5 14-23C30 7.3 23.7 1 16 1z" fill="${color}" stroke="${stroke}" stroke-width="2.5"/>
    <circle cx="16" cy="15" r="5" fill="#FFFFFF"/>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

interface GoogleHotSpotMapProps {
  destinations: Destination[];
  googlePlaces?: GooglePlaceLiveResult[];
  center?: [number, number];
  zoom?: number;
  originCoords?: { lat: number; lng: number; label?: string } | null;
  radiusKm?: number | null;
  selectedId?: number | null;
  selectedPlaceId?: string | null;
  routeGeometry?: Array<[number, number]> | null;
  onSelectDestination?: (dest: Destination) => void;
  onSelectGooglePlace?: (place: GooglePlaceLiveResult) => void;
  className?: string;
}

/**
 * Official Google Maps Platform component powered by @googlemaps/js-api-loader
 * and @googlemaps/markerclusterer.
 * When VITE_GOOGLE_MAPS_BROWSER_KEY is missing, displays an explicit setup state
 * instead of faking Google Maps with another provider.
 */
export const GoogleHotSpotMap: React.FC<GoogleHotSpotMapProps> = ({
  destinations,
  googlePlaces = [],
  center = [11.0168, 76.9558],
  zoom = 8,
  originCoords = null,
  radiusKm = null,
  selectedId = null,
  selectedPlaceId = null,
  routeGeometry = null,
  onSelectDestination,
  onSelectGooglePlace,
  className = 'h-[460px] w-full rounded-2xl',
}) => {
  const browserKey = (import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY as string | undefined)?.trim();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const overlaysRef = useRef<Array<{ setMap: (m: null) => void }>>([]);

  const [mapType, setMapType] = useState<'roadmap' | 'terrain' | 'satellite' | 'hybrid'>('terrain');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sdkReady, setSdkReady] = useState(false);

  const onSelectDestRef = useRef(onSelectDestination);
  onSelectDestRef.current = onSelectDestination;
  const onSelectPlaceRef = useRef(onSelectGooglePlace);
  onSelectPlaceRef.current = onSelectGooglePlace;

  // Load Google Maps JavaScript API when browser key is present
  useEffect(() => {
    if (!browserKey || !containerRef.current || mapInstanceRef.current) return;

    let cancelled = false;
    if (!mapsOptionsInitialized) {
      setOptions({
        key: browserKey,
        v: 'weekly',
      });
      mapsOptionsInitialized = true;
    }

    importLibrary('maps')
      .then(({ Map }) => {
        if (cancelled || !containerRef.current) return;
        const map = new Map(containerRef.current, {
          center: { lat: center[0], lng: center[1] },
          zoom,
          mapTypeId: mapType,
          styles: HOTSPOT_MAP_STYLE,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        mapInstanceRef.current = map;
        setSdkReady(true);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Unable to load Google Maps JavaScript SDK. Verify VITE_GOOGLE_MAPS_BROWSER_KEY restrictions.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [browserKey]);

  useEffect(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setMapTypeId(mapType);
    }
  }, [mapType]);

  useEffect(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo({ lat: center[0], lng: center[1] });
    }
  }, [center[0], center[1]]);

  // Render Markers, Clustering, Radius Circle, Origin Marker & Route Polyline
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!sdkReady || !map) return;

    // Clear previous overlays
    if (clustererRef.current) {
      clustererRef.current.clearMarkers();
      clustererRef.current = null;
    }
    overlaysRef.current.forEach((o) => o.setMap(null));
    overlaysRef.current = [];

    const bounds = new google.maps.LatLngBounds();

    // 1. Origin & Radius Circle
    if (originCoords) {
      if (radiusKm && radiusKm > 0) {
        const circle = new google.maps.Circle({
          map,
          center: { lat: originCoords.lat, lng: originCoords.lng },
          radius: radiusKm * 1000,
          strokeColor: '#21865B',
          strokeOpacity: 0.75,
          strokeWeight: 1.75,
          fillColor: '#43A878',
          fillOpacity: 0.08,
        });
        overlaysRef.current.push(circle);
        const circleBounds = circle.getBounds();
        if (circleBounds) bounds.union(circleBounds);
      }

      const originMarker = new google.maps.Marker({
        map,
        position: { lat: originCoords.lat, lng: originCoords.lng },
        title: originCoords.label || 'Search Origin',
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: '#103B54',
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 3,
        },
        zIndex: 999,
      });
      overlaysRef.current.push(originMarker);
      bounds.extend({ lat: originCoords.lat, lng: originCoords.lng });
    }

    // 2. Route Polyline from Google Routes API
    if (routeGeometry && routeGeometry.length > 1) {
      const path = routeGeometry.map(([lat, lng]) => ({ lat, lng }));
      const polyline = new google.maps.Polyline({
        map,
        path,
        strokeColor: '#103B54',
        strokeWeight: 5,
        strokeOpacity: 0.9,
      });
      overlaysRef.current.push(polyline);
      path.forEach((pt) => bounds.extend(pt));
    }

    // 3. HotSpot Destination Markers with MarkerClusterer
    const markers: google.maps.Marker[] = [];

    destinations.forEach((dest) => {
      const isActive = selectedId === dest.id;
      const color = isActive ? '#F49A35' : CATEGORY_COLORS[dest.categorySlug] ?? '#21865B';
      const marker = new google.maps.Marker({
        position: { lat: dest.latitude, lng: dest.longitude },
        title: `${dest.name} (${dest.categoryName ?? dest.categorySlug})`,
        icon: {
          url: createPinSvg(color, isActive),
          scaledSize: new google.maps.Size(isActive ? 38 : 30, isActive ? 46 : 38),
        },
        zIndex: isActive ? 500 : 10,
      });
      marker.addListener('click', () => onSelectDestRef.current?.(dest));
      markers.push(marker);
      bounds.extend({ lat: dest.latitude, lng: dest.longitude });
    });

    // 4. Live Google Places Discovery Markers (distinct Blue/Orange outline)
    googlePlaces.forEach((place) => {
      const isActive = selectedPlaceId === place.placeId;
      const marker = new google.maps.Marker({
        position: { lat: place.latitude, lng: place.longitude },
        title: `${place.name} · Google Places`,
        icon: {
          url: createPinSvg('#4285F4', isActive),
          scaledSize: new google.maps.Size(isActive ? 38 : 28, isActive ? 46 : 36),
        },
        zIndex: isActive ? 520 : 20,
      });
      marker.addListener('click', () => onSelectPlaceRef.current?.(place));
      markers.push(marker);
      bounds.extend({ lat: place.latitude, lng: place.longitude });
    });

    if (markers.length > 0) {
      clustererRef.current = new MarkerClusterer({ map, markers });
    }

    if ((routeGeometry && routeGeometry.length > 1) || (!selectedId && markers.length > 1)) {
      map.fitBounds(bounds, 40);
    }
  }, [sdkReady, destinations, googlePlaces, originCoords, radiusKm, selectedId, selectedPlaceId, routeGeometry]);

  // Honest Setup State when Google Maps browser key is missing
  if (!browserKey || loadError) {
    return (
      <div
        className={`flex flex-col justify-between rounded-2xl border border-[#123F32]/15 bg-[#F7F5ED] p-6 ${className}`}
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF9ED] border border-[#E9BD7C] px-3 py-1 text-xs font-bold text-[#103B54]">
            <ShieldAlert className="h-4 w-4 text-[#F49A35]" />
            {loadError ? 'Google Maps SDK Error' : 'Google Maps API Key Required'}
          </div>
          <h3 className="mt-3 font-display text-lg font-extrabold text-[#123F32]">
            {loadError
              ? 'Google Maps could not initialize'
              : 'Configure VITE_GOOGLE_MAPS_BROWSER_KEY to render live Google Maps'}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#75827A]">
            {loadError
              ? loadError
              : 'HotSpot 2.0 integrates directly with the official Google Maps Platform (Maps JavaScript API, Places API New, and Routes API) and never substitutes OpenStreetMap pretending to be Google Maps.'}
          </p>

          <div className="mt-4 rounded-xl border border-[#123F32]/12 bg-white p-3.5 text-[11px] font-mono text-[#123F32]">
            VITE_GOOGLE_MAPS_BROWSER_KEY=your_browser_restricted_key
            <br />
            GOOGLE_MAPS_SERVER_KEY=your_server_restricted_key
          </div>
        </div>

        {/* Interactive coordinate quick-links for currently matched destinations */}
        <div className="mt-4 border-t border-[#123F32]/10 pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#75827A]">
            Matched Destinations ({destinations.length}) — Direct Google Maps Links
          </p>
          <div className="mt-2 grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">
            {destinations.slice(0, 6).map((d) => (
              <div
                key={d.id}
                onClick={() => onSelectDestination?.(d)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                  selectedId === d.id
                    ? 'border-[#21865B] bg-[#DCE9DF]/60 font-semibold text-[#123F32]'
                    : 'border-[#123F32]/10 bg-white hover:bg-[#DCE9DF]/30'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#21865B]" />
                  <span className="truncate">{d.name}</span>
                </span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${d.latitude},${d.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="shrink-0 text-[#103B54] hover:text-[#21865B]"
                  title="Open in Google Maps"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={containerRef} className="h-full w-full" />

      {/* Map Type Switcher */}
      <div className="absolute left-3 top-3 z-10 flex items-center gap-1 rounded-full border border-[#123F32]/15 bg-white/95 p-1 shadow-md backdrop-blur-xs">
        <Layers className="ml-1.5 h-3.5 w-3.5 text-[#123F32]" />
        {(['terrain', 'roadmap', 'satellite', 'hybrid'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setMapType(t)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
              mapType === t ? 'bg-[#123F32] text-white' : 'text-[#75827A] hover:text-[#123F32]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
};
