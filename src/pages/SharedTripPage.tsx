import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Calendar,
  Compass,
  ExternalLink,
  MapPin,
  PhoneCall,
  Share2,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { Destination, TripPlan } from '@shared/types';
import { api } from '@/lib/api';
import { GoogleHotSpotMap } from '@/components/map/GoogleHotSpotMap';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { useToast } from '@/context/ToastContext';

type PublicSharedTrip = Omit<
  TripPlan,
  'id' | 'userId' | 'createdAt' | 'shareToken' | 'maxRadiusKm' | 'budgetRange' | 'interests'
>;

export const SharedTripPage: React.FC = () => {
  const { shareToken } = useParams<{ shareToken: string }>();
  const { showToast } = useToast();
  const [trip, setTrip] = useState<PublicSharedTrip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!shareToken) return;
    setLoading(true);
    api
      .getSharedTrip(shareToken)
      .then((res) => setTrip(res.sharedTrip))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Shared trip not found or unavailable.'),
      )
      .finally(() => setLoading(false));
  }, [shareToken]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F5ED] pt-28 pb-20 px-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="h-44 animate-pulse rounded-3xl bg-[#DCE9DF]/60" />
          <div className="h-80 animate-pulse rounded-3xl bg-[#DCE9DF]/60" />
        </div>
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F5ED] px-4 text-center">
        <Compass className="h-10 w-10 text-[#21865B]" />
        <h1 className="mt-3 font-display text-2xl font-bold text-[#123F32]">
          Shared Itinerary Unavailable
        </h1>
        <p className="mt-2 text-sm text-[#75827A]">{error}</p>
        <Link
          to="/trip-planner"
          className="mt-5 rounded-full bg-[#123F32] px-6 py-2.5 text-sm font-bold text-white"
        >
          Plan Your Own Trip
        </Link>
      </div>
    );
  }

  const geoStops = trip.itinerary.filter(
    (s): s is typeof s & { latitude: number; longitude: number } =>
      typeof s.latitude === 'number' && typeof s.longitude === 'number',
  );

  const googleMapsUrl =
    geoStops.length > 0
      ? `https://www.google.com/maps/dir/?api=1&origin=${trip.startLat},${trip.startLng}&destination=${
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
      sourceName: 'HotSpot Shared Itinerary',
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
    }));

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-[#DCE9DF] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#123F32]">
                Read-Only Shared Itinerary
              </span>
              <h1 className="mt-2 font-display text-2xl font-extrabold text-[#123F32] sm:text-3xl">
                {trip.title}
              </h1>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-[#75827A]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#21865B]" /> From {trip.startingLocation}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#21865B]" /> {trip.travelDate} ·{' '}
                  {trip.durationDays} day(s)
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#21865B]" /> {trip.travellersCount}{' '}
                  explorer(s) · ~{trip.totalEstimatedDistanceKm} km
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(window.location.href);
                  showToast('Shareable link copied.', 'success');
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#123F32]/20 px-4 py-2 text-xs font-bold text-[#123F32] hover:bg-[#DCE9DF]"
              >
                <Share2 className="h-3.5 w-3.5" />
                Copy Link
              </button>
              {googleMapsUrl && (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#123F32] px-4 py-2 text-xs font-bold text-white hover:bg-[#21865B]"
                >
                  Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {trip.itinerary.map((stop, idx) => (
              <div
                key={`${stop.title}-${idx}`}
                className="rounded-2xl border border-[#123F32]/10 bg-[#F7F5ED]/60 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#21865B]">
                      {stop.timeOfDay} · {stop.timeLabel}
                    </span>
                    <h2 className="font-display text-lg font-bold text-[#123F32]">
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
                    </h2>
                  </div>
                  {stop.riskLevel && <RiskBadge level={stop.riskLevel} />}
                </div>
                <p className="mt-1.5 text-xs text-[#202A27]/85">{stop.notes}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#DCE9DF]/45 p-4 text-xs">
              <p className="font-bold text-[#123F32]">Budget Summary</p>
              <p className="mt-1 text-[#202A27]">{trip.estimatedBudgetSummary}</p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs">
              <p className="flex items-center gap-1.5 font-bold text-amber-950">
                <ShieldAlert className="h-4 w-4" /> Safety &amp; Emergency
              </p>
              <p className="mt-1 text-amber-900">{trip.safetySummary}</p>
              <p className="mt-1.5 flex items-center gap-1 font-bold text-red-900">
                <PhoneCall className="h-3.5 w-3.5" /> India National Emergency: 112 · Medical: 108
              </p>
            </div>
          </div>
        </div>

        {mapDestinations.length > 0 && (
          <div className="rounded-3xl border border-[#123F32]/10 bg-white p-4 editorial-shadow">
            <GoogleHotSpotMap
              destinations={mapDestinations}
              originCoords={{
                lat: trip.startLat,
                lng: trip.startLng,
                label: trip.startingLocation,
              }}
              className="h-80 w-full rounded-2xl"
            />
          </div>
        )}

        <div className="rounded-3xl bg-[#123F32] p-6 text-center text-white">
          <h3 className="font-display text-xl font-bold">Want to customize this adventure?</h3>
          <p className="mt-1 text-xs text-white/80">
            Generate your own route or switch stops inside HotSpot 2.0.
          </p>
          <Link
            to="/trip-planner"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#F49A35] px-5 py-2.5 text-xs font-bold text-[#092C25] hover:bg-[#E9BD7C]"
          >
            Open Trip Planner
          </Link>
        </div>
      </div>
    </div>
  );
};
