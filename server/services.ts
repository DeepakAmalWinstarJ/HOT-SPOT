import type {
  CapabilitiesConfig,
  Destination,
  TripTimelineStop,
  WeatherForecastDay,
  WeatherResponse,
} from '../shared/types.js';
import { estimateMountainRoadMinutes, haversineKm } from './db.js';
import { isGoogleServerConfigured } from './googleMaps.js';

export function getCapabilities(): CapabilitiesConfig {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());
  const browserKey = Boolean(process.env.VITE_GOOGLE_MAPS_BROWSER_KEY?.trim());
  const serverKey = isGoogleServerConfigured();

  return {
    googleMapsBrowserConfigured: browserKey,
    googleMapsServerConfigured: serverKey,
    placesApiEnabled: serverKey,
    routesApiEnabled: serverKey,
    aiConfigured: hasGemini || hasOpenAi,
    aiProvider: hasGemini ? 'Google Gemini' : hasOpenAi ? 'OpenAI' : null,
    weatherProvider: 'Open-Meteo Live Weather API',
  };
}

function describeWmoCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code === 45 || code === 48) return 'Mountain Mist / Fog';
  if (code >= 51 && code <= 57) return 'Light Drizzle';
  if (code >= 61 && code <= 67) return 'Rain Showers';
  if (code >= 71 && code <= 77) return 'Snow / Sleet';
  if (code >= 80 && code <= 82) return 'Passing Rain Squalls';
  if (code >= 95) return 'Thunderstorm Risk';
  return 'Variable Conditions';
}

export async function fetchLiveWeather(lat: number, lng: number): Promise<WeatherResponse> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lng)}` +
    `&current=temperature_2m,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=4`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        available: false,
        source: 'Open-Meteo Live Weather API',
        message: `Live weather service returned status ${res.status}. Refer to general seasonal recommendations.`,
      };
    }

    const data = (await res.json()) as {
      current?: {
        temperature_2m: number;
        wind_speed_10m: number;
        weather_code: number;
        time: string;
      };
      daily?: {
        time: string[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max?: Array<number | null>;
        weather_code: number[];
      };
    };

    if (!data.current) {
      return {
        available: false,
        source: 'Open-Meteo Live Weather API',
        message: 'Live weather telemetry unavailable for these coordinates.',
      };
    }

    const daily: WeatherForecastDay[] = (data.daily?.time ?? []).map((date, idx) => {
      const code = Number(data.daily?.weather_code?.[idx] ?? 0);
      return {
        date,
        tempMaxC: Number(data.daily?.temperature_2m_max?.[idx] ?? 0),
        tempMinC: Number(data.daily?.temperature_2m_min?.[idx] ?? 0),
        precipitationProbability:
          data.daily?.precipitation_probability_max?.[idx] !== undefined &&
          data.daily?.precipitation_probability_max?.[idx] !== null
            ? Number(data.daily.precipitation_probability_max[idx])
            : null,
        weatherCode: code,
        conditionLabel: describeWmoCode(code),
      };
    });

    return {
      available: true,
      source: 'Open-Meteo Live Weather API',
      current: {
        temperatureC: Number(data.current.temperature_2m),
        windSpeedKmh: Number(data.current.wind_speed_10m),
        weatherCode: Number(data.current.weather_code),
        conditionLabel: describeWmoCode(Number(data.current.weather_code)),
        observedAt: data.current.time,
      },
      daily,
    };
  } catch {
    return {
      available: false,
      source: 'Open-Meteo Live Weather API',
      message: 'Unable to reach live weather provider right now. Refer to general seasonal notes.',
    };
  }
}

export interface TripBuildInput {
  startingLocation: string;
  startLat: number;
  startLng: number;
  travelDate: string;
  travellersCount: number;
  durationDays: number;
  maxRadiusKm: number;
  budgetRange: string;
  travelStyle: string;
  travelMode?: string;
  riskPreference?: 'any' | 'low_only' | 'low_medium';
  interests: string[];
  promptText?: string;
}

export interface TripBuildResult {
  title: string;
  mode: 'ai' | 'sample_preview';
  aiDisclaimer: string;
  totalEstimatedDistanceKm: number;
  estimatedBudgetSummary: string;
  safetySummary: string;
  itinerary: TripTimelineStop[];
}

function buildDeterministicPreview(
  input: TripBuildInput,
  candidates: Destination[],
): TripBuildResult {
  const sorted = [...candidates]
    .filter((d) => (d.distanceKm ?? 0) <= input.maxRadiusKm)
    .filter((d) => {
      if (input.riskPreference === 'low_only') return d.riskLevel === 'low';
      if (input.riskPreference === 'low_medium') return d.riskLevel !== 'high';
      return true;
    })
    .sort((a, b) => {
      const aMatch = input.interests.some((i) =>
        `${a.categorySlug} ${a.categoryName ?? ''} ${a.shortExcerpt} ${a.state} ${a.district}`
          .toLowerCase()
          .includes(i.toLowerCase()),
      )
        ? 1
        : 0;
      const bMatch = input.interests.some((i) =>
        `${b.categorySlug} ${b.categoryName ?? ''} ${b.shortExcerpt} ${b.state} ${b.district}`
          .toLowerCase()
          .includes(i.toLowerCase()),
      )
        ? 1
        : 0;
      if (input.travelStyle === 'Family Trip' || input.travelStyle === 'Relaxation') {
        const riskScore = { low: 0, medium: 1, high: 2 };
        if (riskScore[a.riskLevel] !== riskScore[b.riskLevel]) {
          return riskScore[a.riskLevel] - riskScore[b.riskLevel];
        }
      }
      if (aMatch !== bMatch) return bMatch - aMatch;
      return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
    });

  const maxStops = Math.min(sorted.length, Math.max(2, Math.min(input.durationDays * 3, 6)));
  const picks = sorted.slice(0, maxStops);

  const itinerary: TripTimelineStop[] = [];
  let prevLat = input.startLat;
  let prevLng = input.startLng;
  let totalDist = 0;

  const slotTemplates: Array<{ timeOfDay: TripTimelineStop['timeOfDay']; label: string }> = [
    { timeOfDay: 'Morning', label: '07:00 AM — First Hidden Spot' },
    { timeOfDay: 'Afternoon', label: '12:30 PM — Midday Stop & Lunch' },
    { timeOfDay: 'Evening', label: '04:30 PM — Golden Hour Viewpoint' },
    { timeOfDay: 'Morning', label: 'Day 2 · 07:30 AM — Forest / Trail Escape' },
    { timeOfDay: 'Afternoon', label: 'Day 2 · 01:00 PM — Waterside Pause' },
    { timeOfDay: 'Return', label: 'Day 2 · 05:00 PM — Scenic Return Journey' },
  ];

  if (picks.length === 0) {
    itinerary.push({
      timeOfDay: 'Morning',
      timeLabel: '07:00 AM — Radius Notice',
      title: `No verified spots matching your risk filter within ${input.maxRadiusKm} KM of ${input.startingLocation}`,
      notes: 'Try expanding your radius to 150–250 KM or allowing Medium Risk spots.',
    });
  } else {
    picks.forEach((spot, index) => {
      const legKm = Number(haversineKm(prevLat, prevLng, spot.latitude, spot.longitude).toFixed(1));
      totalDist += legKm;
      prevLat = spot.latitude;
      prevLng = spot.longitude;
      const slot = slotTemplates[index] ?? {
        timeOfDay: 'Afternoon' as const,
        label: `Stop ${index + 1}`,
      };
      const firstFood = spot.facilities.find(
        (f) => f.type === 'Restaurant' || f.type === 'Tea Shop' || f.type === 'Cafe',
      );
      itinerary.push({
        timeOfDay: slot.timeOfDay,
        timeLabel: slot.label,
        title: spot.name,
        destinationId: spot.id,
        destinationSlug: spot.slug,
        destinationName: spot.name,
        googlePlaceId: spot.googlePlaceId ?? undefined,
        categoryName: spot.categoryName ?? spot.categorySlug,
        latitude: spot.latitude,
        longitude: spot.longitude,
        distanceFromPrevKm: legKm,
        estimatedDriveMinutes: estimateMountainRoadMinutes(legKm),
        riskLevel: spot.riskLevel,
        notes: spot.shortExcerpt,
        facilitiesHint: firstFood
          ? `Recorded refreshment: ${firstFood.name}${firstFood.distanceKm ? ` (${firstFood.distanceKm} km)` : ''}`
          : 'Check live Nearby Places for restaurants, fuel, and medical points.',
      });
    });
    totalDist += Number(haversineKm(prevLat, prevLng, input.startLat, input.startLng).toFixed(1));
  }

  const hasHighRisk = picks.some((p) => p.riskLevel === 'high');
  const safetySummary = hasHighRisk
    ? 'Includes one or more HIGH RISK terrain locations. Check local forest entry advisories, avoid dusk return on steep ghat roads, and carry offline route notes.'
    : 'Selected destinations are Low to Medium risk. Verify live weather and forest checkpost status before departure.';

  return {
    title: `${input.travelStyle} from ${input.startingLocation.split(',')[0]} (${input.durationDays}D)`,
    mode: 'sample_preview',
    aiDisclaimer:
      'GEMINI_API_KEY / OPENAI_API_KEY is not configured on the server. Showing a deterministic preview curated directly from HotSpot verified destination records.',
    totalEstimatedDistanceKm: Number(totalDist.toFixed(1)),
    estimatedBudgetSummary: `Target budget: ${input.budgetRange} for ${input.travellersCount} traveller(s). Fuel, tolls, permits, and meals are estimates only.`,
    safetySummary,
    itinerary,
  };
}

export async function generateTripItinerary(
  input: TripBuildInput,
  candidates: Destination[],
): Promise<TripBuildResult> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  const matching = candidates
    .filter((d) => (d.distanceKm ?? 999) <= input.maxRadiusKm)
    .filter((d) => {
      if (input.riskPreference === 'low_only') return d.riskLevel === 'low';
      if (input.riskPreference === 'low_medium') return d.riskLevel !== 'high';
      return true;
    })
    .slice(0, 14);

  if (geminiKey && matching.length > 0) {
    try {
      const prompt = `You are HotSpot's travel route planner for India. Given ONLY these verified database destinations within ${input.maxRadiusKm} km of ${input.startingLocation}, select 2 to 5 stops and return valid JSON with keys: "title", "estimatedBudgetSummary", "safetySummary", and "stops" (array of { "destinationId": number, "timeOfDay": "Morning"|"Afternoon"|"Evening"|"Return", "timeLabel": string, "notes": string }).
User Preferences: Style=${input.travelStyle}, Mode=${input.travelMode ?? 'DRIVE'}, Duration=${input.durationDays} day(s), Travellers=${input.travellersCount}, Budget=${input.budgetRange}, Interests=${input.interests.join(', ')}, Request="${input.promptText ?? ''}".
Destinations JSON: ${JSON.stringify(
        matching.map((d) => ({
          id: d.id,
          name: d.name,
          category: d.categoryName,
          district: d.district,
          state: d.state,
          distanceKm: d.distanceKm,
          riskLevel: d.riskLevel,
          bestSeason: d.bestSeason,
          excerpt: d.shortExcerpt,
        })),
      )}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        },
      );

      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text) as {
            title?: string;
            estimatedBudgetSummary?: string;
            safetySummary?: string;
            stops?: Array<{
              destinationId: number;
              timeOfDay: TripTimelineStop['timeOfDay'];
              timeLabel: string;
              notes: string;
            }>;
          };
          const byId = new Map(matching.map((m) => [m.id, m]));
          let prevLat = input.startLat;
          let prevLng = input.startLng;
          let totalDist = 0;
          const stops: TripTimelineStop[] = [];

          for (const s of parsed.stops ?? []) {
            const spot = byId.get(Number(s.destinationId));
            if (!spot) continue;
            const leg = Number(haversineKm(prevLat, prevLng, spot.latitude, spot.longitude).toFixed(1));
            totalDist += leg;
            prevLat = spot.latitude;
            prevLng = spot.longitude;
            stops.push({
              timeOfDay: s.timeOfDay || 'Morning',
              timeLabel: s.timeLabel || spot.recommendedTime || 'Daytime Visit',
              title: spot.name,
              destinationId: spot.id,
              destinationSlug: spot.slug,
              destinationName: spot.name,
              googlePlaceId: spot.googlePlaceId ?? undefined,
              categoryName: spot.categoryName ?? spot.categorySlug,
              latitude: spot.latitude,
              longitude: spot.longitude,
              distanceFromPrevKm: leg,
              estimatedDriveMinutes: estimateMountainRoadMinutes(leg),
              riskLevel: spot.riskLevel,
              notes: s.notes || spot.shortExcerpt,
            });
          }

          if (stops.length > 0) {
            totalDist += Number(haversineKm(prevLat, prevLng, input.startLat, input.startLng).toFixed(1));
            return {
              title: parsed.title || `${input.travelStyle} near ${input.startingLocation}`,
              mode: 'ai',
              aiDisclaimer: 'AI-assisted itinerary generated via Google Gemini using verified HotSpot database records.',
              totalEstimatedDistanceKm: Number(totalDist.toFixed(1)),
              estimatedBudgetSummary:
                parsed.estimatedBudgetSummary || `Estimated for ${input.travellersCount} traveller(s) (${input.budgetRange}).`,
              safetySummary:
                parsed.safetySummary || 'Verify live weather and local checkpost timings before departure.',
              itinerary: stops,
            };
          }
        }
      }
    } catch {
      // Fall back cleanly
    }
  }

  if (openAiKey && matching.length > 0) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Return JSON { "title": string, "estimatedBudgetSummary": string, "safetySummary": string, "stops": [{"destinationId": number, "timeOfDay": "Morning"|"Afternoon"|"Evening"|"Return", "timeLabel": string, "notes": string}] } using ONLY supplied destination IDs.',
            },
            {
              role: 'user',
              content: JSON.stringify({
                input,
                destinations: matching.map((d) => ({
                  id: d.id,
                  name: d.name,
                  risk: d.riskLevel,
                  dist: d.distanceKm,
                  excerpt: d.shortExcerpt,
                })),
              }),
            },
          ],
        }),
      });
      if (res.ok) {
        const payload = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = payload.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content) as {
            title?: string;
            estimatedBudgetSummary?: string;
            safetySummary?: string;
            stops?: Array<{
              destinationId: number;
              timeOfDay: TripTimelineStop['timeOfDay'];
              timeLabel: string;
              notes: string;
            }>;
          };
          const byId = new Map(matching.map((m) => [m.id, m]));
          let prevLat = input.startLat;
          let prevLng = input.startLng;
          let totalDist = 0;
          const stops: TripTimelineStop[] = [];
          for (const s of parsed.stops ?? []) {
            const spot = byId.get(Number(s.destinationId));
            if (!spot) continue;
            const leg = Number(haversineKm(prevLat, prevLng, spot.latitude, spot.longitude).toFixed(1));
            totalDist += leg;
            prevLat = spot.latitude;
            prevLng = spot.longitude;
            stops.push({
              timeOfDay: s.timeOfDay || 'Morning',
              timeLabel: s.timeLabel || 'Visit',
              title: spot.name,
              destinationId: spot.id,
              destinationSlug: spot.slug,
              destinationName: spot.name,
              googlePlaceId: spot.googlePlaceId ?? undefined,
              categoryName: spot.categoryName ?? spot.categorySlug,
              latitude: spot.latitude,
              longitude: spot.longitude,
              distanceFromPrevKm: leg,
              estimatedDriveMinutes: estimateMountainRoadMinutes(leg),
              riskLevel: spot.riskLevel,
              notes: s.notes || spot.shortExcerpt,
            });
          }
          if (stops.length > 0) {
            totalDist += Number(haversineKm(prevLat, prevLng, input.startLat, input.startLng).toFixed(1));
            return {
              title: parsed.title || `${input.travelStyle} near ${input.startingLocation}`,
              mode: 'ai',
              aiDisclaimer: 'AI-assisted itinerary generated via OpenAI using verified HotSpot database records.',
              totalEstimatedDistanceKm: Number(totalDist.toFixed(1)),
              estimatedBudgetSummary:
                parsed.estimatedBudgetSummary || `Target ${input.budgetRange} for ${input.travellersCount} traveller(s).`,
              safetySummary:
                parsed.safetySummary || 'Check local terrain and weather updates prior to travel.',
              itinerary: stops,
            };
          }
        }
      }
    } catch {
      // Fall back cleanly
    }
  }

  return buildDeterministicPreview(input, candidates);
}
