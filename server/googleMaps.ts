import type {
  GooglePlaceLiveResult,
  GooglePlacePhotoRef,
  GoogleTravelMode,
  NearbyFacility,
  RoutePreviewResponse,
} from '../shared/types.js';
import { db, haversineKm } from './db.js';

function getServerMapsKey(): string | null {
  const key = process.env.GOOGLE_MAPS_SERVER_KEY?.trim();
  return key && key.length > 5 ? key : null;
}

export function isGoogleServerConfigured(): boolean {
  return Boolean(getServerMapsKey());
}

function logApiUsage(service: string, endpoint: string, statusCode: number, durationMs: number, errorMsg?: string): void {
  try {
    db.prepare(
      `INSERT INTO api_usage_logs (service, endpoint, status_code, duration_ms, error_message)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(service, endpoint, statusCode, Math.round(durationMs), errorMsg ? errorMsg.slice(0, 180) : null);
  } catch {
    // Non-fatal logging failure
  }
}

/**
 * Decodes a Google Encoded Polyline string into [lat, lng] coordinate tuples.
 */
export function decodeGooglePolyline(encoded: string): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

interface RawPlaceV1 {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  googleMapsUri?: string;
  primaryType?: string;
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  nationalPhoneNumber?: string;
  websiteUri?: string;
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  photos?: Array<{
    name?: string;
    widthPx?: number;
    heightPx?: number;
    authorAttributions?: Array<{ displayName?: string; uri?: string }>;
  }>;
}

function mapRawPlace(p: RawPlaceV1, origin?: { lat: number; lng: number }): GooglePlaceLiveResult | null {
  const lat = p.location?.latitude;
  const lng = p.location?.longitude;
  if (!p.id || lat === undefined || lng === undefined) return null;

  const photos: GooglePlacePhotoRef[] = (p.photos ?? [])
    .slice(0, 6)
    .filter((ph) => Boolean(ph.name))
    .map((ph) => ({
      name: String(ph.name),
      widthPx: Number(ph.widthPx ?? 800),
      heightPx: Number(ph.heightPx ?? 600),
      authorAttributions: (ph.authorAttributions ?? []).map((a) => ({
        displayName: String(a.displayName ?? 'Google Maps Contributor'),
        uri: a.uri ? String(a.uri) : null,
      })),
    }));

  return {
    placeId: p.id,
    name: p.displayName?.text ?? 'Unnamed Location',
    formattedAddress: p.formattedAddress ?? '',
    latitude: lat,
    longitude: lng,
    googleMapsUri: p.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${p.id}`,
    primaryType: p.primaryType ?? null,
    types: p.types ?? [],
    rating: p.rating !== undefined ? Number(p.rating) : null,
    userRatingCount: p.userRatingCount !== undefined ? Number(p.userRatingCount) : null,
    openNow: p.currentOpeningHours?.openNow ?? null,
    weekdayDescriptions: p.currentOpeningHours?.weekdayDescriptions ?? [],
    phoneNumber: p.nationalPhoneNumber ?? null,
    websiteUri: p.websiteUri ?? null,
    photos,
    distanceKm: origin ? Number(haversineKm(origin.lat, origin.lng, lat, lng).toFixed(1)) : undefined,
    sourceType: 'google_places',
  };
}

const PLACES_SEARCH_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.primaryType,places.types,places.rating,places.userRatingCount,places.currentOpeningHours,places.photos';

export async function searchGooglePlacesText(params: {
  textQuery: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  maxResultCount?: number;
}): Promise<{ configured: boolean; places: GooglePlaceLiveResult[]; error?: string }> {
  const key = getServerMapsKey();
  if (!key) {
    return {
      configured: false,
      places: [],
      error: 'GOOGLE_MAPS_SERVER_KEY is not configured on the server.',
    };
  }

  const started = performance.now();
  try {
    const body: Record<string, unknown> = {
      textQuery: params.textQuery,
      maxResultCount: Math.min(params.maxResultCount ?? 10, 20),
      regionCode: 'IN',
    };
    if (params.lat !== undefined && params.lng !== undefined) {
      body.locationBias = {
        circle: {
          center: { latitude: params.lat, longitude: params.lng },
          radius: Math.min(params.radiusMeters ?? 50000, 50000),
        },
      };
    }

    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': PLACES_SEARCH_FIELD_MASK,
      },
      body: JSON.stringify(body),
    });

    const elapsed = performance.now() - started;
    logApiUsage('google_places', 'places:searchText', res.status, elapsed);

    if (!res.ok) {
      return { configured: true, places: [], error: `Google Places search returned HTTP ${res.status}` };
    }

    const json = (await res.json()) as { places?: RawPlaceV1[] };
    const origin =
      params.lat !== undefined && params.lng !== undefined
        ? { lat: params.lat, lng: params.lng }
        : undefined;

    const places = (json.places ?? [])
      .map((p) => mapRawPlace(p, origin))
      .filter((p): p is GooglePlaceLiveResult => p !== null);

    return { configured: true, places };
  } catch (err) {
    logApiUsage('google_places', 'places:searchText', 500, performance.now() - started, String(err));
    return { configured: true, places: [], error: 'Unable to reach Google Places API.' };
  }
}

export async function searchGooglePlacesNearby(params: {
  lat: number;
  lng: number;
  radiusMeters: number;
  includedTypes: string[];
  maxResultCount?: number;
}): Promise<{ configured: boolean; places: GooglePlaceLiveResult[]; error?: string }> {
  const key = getServerMapsKey();
  if (!key) {
    return {
      configured: false,
      places: [],
      error: 'GOOGLE_MAPS_SERVER_KEY is not configured on the server.',
    };
  }

  const started = performance.now();
  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': PLACES_SEARCH_FIELD_MASK,
      },
      body: JSON.stringify({
        includedTypes: params.includedTypes,
        maxResultCount: Math.min(params.maxResultCount ?? 10, 20),
        locationRestriction: {
          circle: {
            center: { latitude: params.lat, longitude: params.lng },
            radius: Math.min(Math.max(params.radiusMeters, 500), 50000),
          },
        },
      }),
    });

    logApiUsage('google_places', 'places:searchNearby', res.status, performance.now() - started);
    if (!res.ok) {
      return { configured: true, places: [], error: `Google Nearby Search returned HTTP ${res.status}` };
    }

    const json = (await res.json()) as { places?: RawPlaceV1[] };
    const places = (json.places ?? [])
      .map((p) => mapRawPlace(p, { lat: params.lat, lng: params.lng }))
      .filter((p): p is GooglePlaceLiveResult => p !== null);

    return { configured: true, places };
  } catch (err) {
    logApiUsage('google_places', 'places:searchNearby', 500, performance.now() - started, String(err));
    return { configured: true, places: [], error: 'Unable to reach Google Nearby Search API.' };
  }
}

export async function autocompleteGooglePlaces(params: {
  input: string;
  lat?: number;
  lng?: number;
}): Promise<{
  configured: boolean;
  suggestions: Array<{ placeId: string; text: string; secondaryText: string }>;
}> {
  const key = getServerMapsKey();
  if (!key || params.input.trim().length < 2) {
    return { configured: Boolean(key), suggestions: [] };
  }

  const started = performance.now();
  try {
    const body: Record<string, unknown> = {
      input: params.input.trim(),
      includedRegionCodes: ['in'],
    };
    if (params.lat !== undefined && params.lng !== undefined) {
      body.locationBias = {
        circle: {
          center: { latitude: params.lat, longitude: params.lng },
          radius: 50000,
        },
      };
    }

    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
      },
      body: JSON.stringify(body),
    });

    logApiUsage('google_places', 'places:autocomplete', res.status, performance.now() - started);
    if (!res.ok) return { configured: true, suggestions: [] };

    const json = (await res.json()) as {
      suggestions?: Array<{
        placePrediction?: {
          placeId?: string;
          text?: { text?: string };
          structuredFormat?: {
            mainText?: { text?: string };
            secondaryText?: { text?: string };
          };
        };
      }>;
    };

    const suggestions = (json.suggestions ?? [])
      .map((s) => s.placePrediction)
      .filter((p): p is NonNullable<typeof p> => Boolean(p?.placeId))
      .map((p) => ({
        placeId: String(p.placeId),
        text: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
        secondaryText: p.structuredFormat?.secondaryText?.text ?? '',
      }));

    return { configured: true, suggestions };
  } catch {
    return { configured: true, suggestions: [] };
  }
}

export async function getGooglePlaceDetails(
  placeId: string,
): Promise<{ configured: boolean; place: GooglePlaceLiveResult | null; error?: string }> {
  const key = getServerMapsKey();
  if (!key) {
    return { configured: false, place: null, error: 'GOOGLE_MAPS_SERVER_KEY not configured.' };
  }

  const started = performance.now();
  try {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
      {
        headers: {
          'X-Goog-Api-Key': key,
          'X-Goog-FieldMask':
            'id,displayName,formattedAddress,location,googleMapsUri,primaryType,types,rating,userRatingCount,nationalPhoneNumber,websiteUri,currentOpeningHours,photos',
        },
      },
    );
    logApiUsage('google_places', 'places:details', res.status, performance.now() - started);
    if (!res.ok) {
      return { configured: true, place: null, error: `Google Place Details returned HTTP ${res.status}` };
    }
    const raw = (await res.json()) as RawPlaceV1;
    return { configured: true, place: mapRawPlace(raw) };
  } catch (err) {
    logApiUsage('google_places', 'places:details', 500, performance.now() - started, String(err));
    return { configured: true, place: null, error: 'Failed to load live Google Place details.' };
  }
}

export async function fetchGooglePlacePhotoBuffer(
  photoName: string,
  maxWidthPx = 900,
): Promise<{ ok: boolean; contentType?: string; buffer?: Buffer; status: number }> {
  const key = getServerMapsKey();
  if (!key) return { ok: false, status: 503 };
  const safeWidth = Math.min(Math.max(maxWidthPx, 200), 1600);
  const started = performance.now();
  try {
    const url = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=${safeWidth}&key=${encodeURIComponent(key)}`;
    const res = await fetch(url);
    logApiUsage('google_places', 'places:photo', res.status, performance.now() - started);
    if (!res.ok) return { ok: false, status: res.status };
    const arr = await res.arrayBuffer();
    return {
      ok: true,
      status: 200,
      contentType: res.headers.get('content-type') || 'image/jpeg',
      buffer: Buffer.from(arr),
    };
  } catch {
    return { ok: false, status: 502 };
  }
}

export async function fetchGoogleNearbyFacilities(
  lat: number,
  lng: number,
): Promise<{ configured: boolean; facilities: NearbyFacility[] }> {
  const key = getServerMapsKey();
  if (!key) return { configured: false, facilities: [] };

  const [medicalRes, fuelRes, foodStayRes] = await Promise.all([
    searchGooglePlacesNearby({
      lat,
      lng,
      radiusMeters: 25000,
      includedTypes: ['hospital', 'pharmacy'],
      maxResultCount: 4,
    }),
    searchGooglePlacesNearby({
      lat,
      lng,
      radiusMeters: 25000,
      includedTypes: ['gas_station'],
      maxResultCount: 3,
    }),
    searchGooglePlacesNearby({
      lat,
      lng,
      radiusMeters: 15000,
      includedTypes: ['restaurant', 'cafe', 'lodging'],
      maxResultCount: 5,
    }),
  ]);

  const mapType = (primaryType: string | null): NearbyFacility['type'] => {
    if (primaryType === 'hospital') return 'Hospital';
    if (primaryType === 'pharmacy') return 'Pharmacy';
    if (primaryType === 'gas_station') return 'Petrol Station';
    if (primaryType === 'cafe') return 'Cafe';
    if (primaryType === 'lodging' || primaryType === 'hotel') return 'Hotel';
    return 'Restaurant';
  };

  const combined = [...medicalRes.places, ...fuelRes.places, ...foodStayRes.places].map((p) => ({
    type: mapType(p.primaryType),
    name: p.name,
    distanceKm: p.distanceKm ?? null,
    googleMapsUri: p.googleMapsUri,
    rating: p.rating,
    openNow: p.openNow,
    phoneNumber: p.phoneNumber,
    note: 'Live Google Places proximity (confirm open status locally)',
  }));

  return { configured: true, facilities: combined };
}

export async function computeGoogleRoute(params: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  intermediates?: Array<{ lat: number; lng: number }>;
  travelMode?: GoogleTravelMode;
  optimizeWaypoints?: boolean;
}): Promise<RoutePreviewResponse> {
  const mode: GoogleTravelMode = params.travelMode ?? 'DRIVE';
  const straightLineKm = Number(
    haversineKm(params.origin.lat, params.origin.lng, params.destination.lat, params.destination.lng).toFixed(1),
  );

  const key = getServerMapsKey();
  if (!key) {
    return {
      available: false,
      provider: 'Google Routes API',
      travelMode: mode,
      straightLineKm,
      routes: [],
      message:
        'GOOGLE_MAPS_SERVER_KEY is not configured. Configure it in .env to compute live road distance, driving duration, and route polylines.',
    };
  }

  const started = performance.now();
  try {
    const body: Record<string, unknown> = {
      origin: { location: { latLng: { latitude: params.origin.lat, longitude: params.origin.lng } } },
      destination: {
        location: { latLng: { latitude: params.destination.lat, longitude: params.destination.lng } },
      },
      travelMode: mode,
      computeAlternativeRoutes: !params.intermediates?.length && mode !== 'TRANSIT',
      units: 'METRIC',
    };

    if (params.intermediates && params.intermediates.length > 0 && mode !== 'TRANSIT') {
      body.intermediates = params.intermediates.map((pt) => ({
        location: { latLng: { latitude: pt.lat, longitude: pt.lng } },
      }));
      if (params.optimizeWaypoints) {
        body.optimizeWaypointOrder = true;
      }
    }

    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask':
          'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.optimizedIntermediateWaypointIndex',
      },
      body: JSON.stringify(body),
    });

    logApiUsage('google_routes', 'directions:computeRoutes', res.status, performance.now() - started);
    if (!res.ok) {
      return {
        available: false,
        provider: 'Google Routes API',
        travelMode: mode,
        straightLineKm,
        routes: [],
        message: `Google Routes API returned status ${res.status}.`,
      };
    }

    const json = (await res.json()) as {
      routes?: Array<{
        distanceMeters?: number;
        duration?: string;
        polyline?: { encodedPolyline?: string };
        optimizedIntermediateWaypointIndex?: number[];
      }>;
    };

    const routes = (json.routes ?? []).slice(0, 2).map((r, idx) => {
      const secs = Number(String(r.duration ?? '0s').replace('s', '')) || 0;
      return {
        label: idx === 0 ? `Primary ${mode.toLowerCase()} route` : `Alternative route ${idx}`,
        distanceKm: Number(((r.distanceMeters ?? 0) / 1000).toFixed(1)),
        durationMinutes: Math.max(1, Math.round(secs / 60)),
        geometry: r.polyline?.encodedPolyline ? decodeGooglePolyline(r.polyline.encodedPolyline) : [],
        waypointOrder: r.optimizedIntermediateWaypointIndex,
      };
    });

    return {
      available: routes.length > 0,
      provider: 'Google Routes API',
      travelMode: mode,
      straightLineKm,
      routes,
      message: routes.length === 0 ? 'No route found for the selected travel mode.' : undefined,
    };
  } catch (err) {
    logApiUsage('google_routes', 'directions:computeRoutes', 500, performance.now() - started, String(err));
    return {
      available: false,
      provider: 'Google Routes API',
      travelMode: mode,
      straightLineKm,
      routes: [],
      message: 'Google Routes API could not be reached.',
    };
  }
}
