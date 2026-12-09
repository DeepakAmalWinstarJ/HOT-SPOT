import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudSun,
  Compass,
  ExternalLink,
  Flag,
  Heart,
  Hospital,
  MapPin,
  Navigation,
  PhoneCall,
  Route,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Star,
  ThumbsUp,
  Ticket,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Destination,
  GooglePlaceLiveResult,
  GoogleTravelMode,
  NearbyFacility,
  Review,
  RoutePreviewResponse,
  SafetyObservationReport,
  WeatherResponse,
} from '@shared/types';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useLocationContext } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { SourceBadge } from '@/components/ui/SourceBadge';
import { DestinationImage } from '@/components/ui/DestinationImage';
import { GoogleHotSpotMap } from '@/components/map/GoogleHotSpotMap';
import { DestinationCard } from '@/components/cards/DestinationCard';
import { LoadingScreen } from '@/components/layout/ProtectedRoute';
import { ErrorState, Modal, RatingStars } from '@/components/ui/CommonUI';

const COLLECTIONS = [
  'Weekend Wishlist',
  'My Dream Destinations',
  'Waterfalls to Explore',
  'Kerala Adventures',
  'Tamil Nadu Hidden Gems',
];

export const DestinationDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { location } = useLocationContext();
  const { showToast } = useToast();

  const [destination, setDestination] = useState<Destination | null>(null);
  const [similar, setSimilar] = useState<Destination[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [distribution, setDistribution] = useState<Record<number, number>>({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [routePreview, setRoutePreview] = useState<RoutePreviewResponse | null>(null);
  const [travelMode, setTravelMode] = useState<GoogleTravelMode>('DRIVE');
  const [liveFacilities, setLiveFacilities] = useState<NearbyFacility[]>([]);
  const [facilitiesConfigured, setFacilitiesConfigured] = useState<boolean | null>(null);
  const [googlePlaceDetail, setGooglePlaceDetail] = useState<GooglePlaceLiveResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [collectionChoice, setCollectionChoice] = useState(COLLECTIONS[0]);
  const [saveNote, setSaveNote] = useState('');

  // Safety Observation Modal
  const [safetyModalOpen, setSafetyModalOpen] = useState(false);
  const [safetyReportType, setSafetyReportType] =
    useState<SafetyObservationReport['reportType']>('safety_hazard');
  const [safetyDetails, setSafetyDetails] = useState('');
  const [submittingSafety, setSubmittingSafety] = useState(false);

  // Review state
  const [reviewSort, setReviewSort] = useState<'recent' | 'helpful'>('recent');
  const [ratingInput, setRatingInput] = useState(5);
  const [titleInput, setTitleInput] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [reviewPhotos, setReviewPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [editingReview, setEditingReview] = useState<Review | null>(null);

  const loadAll = async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const [detailRes, revRes] = await Promise.all([
        api.getDestination(slug, { lat: location.lat, lng: location.lng }),
        api.getReviews(slug, reviewSort),
      ]);
      const dest = detailRes.destination;
      setDestination(dest);
      setSimilar(detailRes.similarDestinations);
      setReviews(revRes.reviews);
      setDistribution(revRes.distribution);
      setActiveImgIdx(0);

      void api.getWeather(slug).then(setWeather).catch(() => null);
      void api.getRoutePreview(slug, location.lat, location.lng, travelMode).then(setRoutePreview).catch(() => null);
      void api
        .getLiveFacilities(slug)
        .then((r) => {
          setFacilitiesConfigured(r.configured);
          setLiveFacilities(r.facilities);
        })
        .catch(() => null);
      if (dest.googlePlaceId) {
        void api
          .getPlaceDetails(dest.googlePlaceId)
          .then((r) => setGooglePlaceDetail(r.place))
          .catch(() => null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load destination.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, location.lat, location.lng]);

  useEffect(() => {
    if (!slug) return;
    void api.getRoutePreview(slug, location.lat, location.lng, travelMode).then(setRoutePreview).catch(() => null);
  }, [slug, location.lat, location.lng, travelMode]);

  useEffect(() => {
    if (!slug) return;
    void api
      .getReviews(slug, reviewSort)
      .then((r) => {
        setReviews(r.reviews);
        setDistribution(r.distribution);
      })
      .catch(() => null);
  }, [slug, reviewSort]);

  if (loading) return <LoadingScreen message="Loading destination intelligence and safety profile..." />;
  if (error || !destination) {
    return (
      <div className="mx-auto max-w-4xl px-4 pt-28 pb-20">
        <ErrorState message={error ?? 'Destination not found.'} onRetry={loadAll} />
      </div>
    );
  }

  const gallery =
    destination.galleryImages.length > 0
      ? destination.galleryImages
      : destination.heroImage
        ? [destination.heroImage]
        : [];
  const activeImgSrc = gallery[activeImgIdx] ?? destination.heroImage;
  const activeMediaMeta = destination.mediaMetadata?.find((m) => m.url === activeImgSrc) ?? destination.mediaMetadata?.[0];

  const handleSaveFavorite = async () => {
    if (!user) {
      showToast('Sign in to save places into collections.', 'info');
      navigate('/login');
      return;
    }
    if (destination.isSaved) {
      await api.removeSavedDestination(destination.id);
      setDestination({ ...destination, isSaved: false, savedCollection: null });
      showToast('Removed from Saved Places.', 'info');
      return;
    }
    setSaveModalOpen(true);
  };

  const confirmSaveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.toggleSaveDestination(destination.id, {
      collectionName: collectionChoice,
      notes: saveNote,
      forceSave: true,
    });
    setDestination({ ...destination, isSaved: true, savedCollection: collectionChoice });
    setSaveModalOpen(false);
    showToast(`Saved to "${collectionChoice}".`, 'success');
  };

  const handleShareLocation = async () => {
    const shareText = `${destination.name} (${destination.district}, ${destination.state})\nGPS: ${destination.latitude.toFixed(5)}, ${destination.longitude.toFixed(5)}\nGoogle Maps: https://www.google.com/maps/search/?api=1&query=${destination.latitude},${destination.longitude}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: destination.name, text: shareText, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(shareText);
        showToast('Destination coordinates & Google Maps link copied.', 'success');
      }
    } catch {
      // cancelled
    }
  };

  const handleSafetyReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSafety(true);
    try {
      const res = await api.reportSafety(destination.slug, {
        reportType: safetyReportType,
        details: safetyDetails,
      });
      setSafetyModalOpen(false);
      setSafetyDetails('');
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit report.', 'error');
    } finally {
      setSubmittingSafety(false);
    }
  };

  const handleUploadReviewPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const url = await api.uploadImage(file);
      setReviewPhotos((prev) => [...prev, url]);
      showToast('Photo uploaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.createReview(destination.slug, {
        rating: ratingInput,
        title: titleInput,
        comment: commentInput,
        photos: reviewPhotos,
      });
      setTitleInput('');
      setCommentInput('');
      setReviewPhotos([]);
      showToast('Review published!', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not publish review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleUpdateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReview) return;
    await api.updateReview(editingReview.id, {
      rating: editingReview.rating,
      title: editingReview.title,
      comment: editingReview.comment,
    });
    setEditingReview(null);
    showToast('Review updated.', 'success');
    await loadAll();
  };

  const handleDeleteReview = async (id: number) => {
    await api.deleteReview(id);
    showToast('Review removed.', 'info');
    await loadAll();
  };

  const handleHelpful = async (id: number) => {
    if (!user) {
      showToast('Sign in to mark reviews helpful.', 'info');
      return;
    }
    const res = await api.toggleReviewHelpful(id);
    setReviews((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, helpfulCount: res.helpfulCount, viewerHasMarkedHelpful: res.marked } : r,
      ),
    );
  };

  const handleReportReview = async (id: number) => {
    if (!user) {
      showToast('Sign in to report reviews.', 'info');
      return;
    }
    const res = await api.reportReview(id, 'Flagged for accuracy check');
    showToast(res.message, 'info');
  };

  const userHasReviewed = Boolean(user && reviews.some((r) => r.userId === user.id));

  // Auto-tailored Travel Readiness Checklist (Part 14.7)
  const checklist = [
    '2L+ drinking water & oral rehydration salts',
    destination.riskFactors.terrainDifficulty.toLowerCase().includes('steep') ||
    destination.riskLevel !== 'low'
      ? 'Ankle-grip outdoor footwear / trekking shoes'
      : 'Comfortable walking footwear with wet grip',
    weather?.daily?.[0]?.precipitationProbability && weather.daily[0].precipitationProbability > 35
      ? 'Rain shell & waterproof phone pouch (rain forecast active)'
      : 'Sun protection & light weather layer',
    'Compact first-aid kit & personal medications',
    destination.riskFactors.mobileNetwork.toLowerCase().includes('zero') ||
    destination.riskFactors.mobileNetwork.toLowerCase().includes('weak')
      ? 'Saved offline trip notes (low mobile signal area)'
      : 'Charged power bank',
    destination.riskFactors.seasonalRestrictions
      ? `Check local permit / gate note: ${destination.riskFactors.seasonalRestrictions}`
      : 'Respect forest checkpost & plastic-free rules',
  ];

  // Prioritize Hospitals, Pharmacies, Petrol Stations first in Nearby Facilities (Part 9)
  const combinedFacilities = [...liveFacilities, ...destination.facilities].sort((a, b) => {
    const priority = (t: string) =>
      t === 'Hospital' || t === 'Pharmacy' || t === 'Petrol Station' ? 0 : 1;
    return priority(a.type) - priority(b.type);
  });

  const riskBoxTheme =
    destination.riskLevel === 'low'
      ? {
          border: 'border-[#21865B]/35 bg-[#DCE9DF]/45',
          title: 'LOW RISK — Normal outdoor precautions recommended',
          icon: ShieldCheck,
          accent: 'text-[#123F32]',
        }
      : destination.riskLevel === 'high'
        ? {
            border: 'border-red-300 bg-red-50/80',
            title: 'HIGH RISK — Potentially hazardous; experience & strict preparation required',
            icon: ShieldAlert,
            accent: 'text-red-900',
          }
        : {
            border: 'border-amber-300 bg-amber-50/80',
            title: 'MEDIUM RISK — Additional precautions and weather awareness required',
            icon: AlertTriangle,
            accent: 'text-amber-950',
          };
  const RiskIcon = riskBoxTheme.icon;

  return (
    <div className="bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb & Source Provenance */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-[#75827A]">
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/explore" className="inline-flex items-center gap-1 text-[#123F32] hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Explore
            </Link>
            <span>/</span>
            <Link to={`/districts?state=${encodeURIComponent(destination.state)}`} className="hover:text-[#123F32]">
              {destination.state}
            </Link>
            <span>/</span>
            <Link
              to={`/districts?state=${encodeURIComponent(destination.state)}&district=${encodeURIComponent(destination.district)}`}
              className="hover:text-[#123F32]"
            >
              {destination.district}
            </Link>
            <span>/</span>
            <span className="font-semibold text-[#123F32]">{destination.name}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SourceBadge sourceType={destination.sourceType} recentlyUpdated />
            <span className="text-[11px] text-[#75827A]">Source: {destination.sourceName}</span>
          </div>
        </div>

        {/* Authentic Image Gallery + Author Attribution */}
        <section className="grid gap-3 md:grid-cols-12">
          <div className="relative h-72 overflow-hidden rounded-3xl bg-[#092C25] sm:h-96 md:col-span-8 lg:h-[440px]">
            <DestinationImage
              src={activeImgSrc}
              alt={destination.name}
              onClick={() => activeImgSrc && setLightboxOpen(true)}
              className="h-full w-full cursor-zoom-in object-cover"
            />
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveImgIdx((i) => (i - 1 + gallery.length) % gallery.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-[#123F32] shadow-md"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImgIdx((i) => (i + 1) % gallery.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-[#123F32] shadow-md"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
            {activeImgSrc && (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="absolute bottom-3 right-3 rounded-full bg-[#092C25]/85 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Fullscreen ({activeImgIdx + 1}/{Math.max(1, gallery.length)})
              </button>
            )}
          </div>

          <div className="flex flex-col justify-between gap-3 md:col-span-4">
            <div className="grid grid-cols-3 gap-2 md:grid-cols-1 md:flex-1">
              {gallery.slice(0, 3).map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  className={`relative h-24 overflow-hidden rounded-2xl border-2 md:h-28 ${
                    activeImgIdx === idx ? 'border-[#21865B]' : 'border-transparent opacity-85'
                  }`}
                >
                  <img src={img} alt={`Thumbnail ${idx + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>

            {/* Image Attribution Box (Part 4B & 4C) */}
            <div className="rounded-2xl border border-[#123F32]/12 bg-white p-4 text-xs">
              <p className="font-bold text-[#123F32]">Photograph Attribution &amp; License</p>
              {activeMediaMeta ? (
                <div className="mt-1 space-y-1 text-[#75827A]">
                  <p>
                    <strong className="text-[#202A27]">Source:</strong> {activeMediaMeta.source}
                  </p>
                  <p>
                    <strong className="text-[#202A27]">Author:</strong> {activeMediaMeta.attribution}
                  </p>
                  <p>
                    <strong className="text-[#202A27]">License:</strong> {activeMediaMeta.license}
                  </p>
                  {activeMediaMeta.sourceUrl && (
                    <a
                      href={activeMediaMeta.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#103B54] hover:underline"
                    >
                      View Original Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-[#75827A]">
                  No verified photograph loaded yet. Only authentic attributed media is permitted.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Overview Card */}
        <section className="mt-8 rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-[#DCE9DF] px-3 py-1 text-xs font-semibold text-[#123F32]">
                  {destination.categoryName}
                </span>
                <RiskBadge level={destination.riskLevel} size="md" />
                <RatingStars rating={destination.averageRating} reviewCount={destination.reviewCount} size="md" />
                {googlePlaceDetail?.rating && (
                  <span className="rounded-full border border-[#4285F4]/30 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#103B54]">
                    Google Rating: {googlePlaceDetail.rating} ★ ({googlePlaceDetail.userRatingCount ?? 0})
                  </span>
                )}
              </div>

              <h1 className="mt-3 font-display text-3xl font-extrabold text-[#123F32] sm:text-4xl">
                {destination.name}
              </h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs font-medium text-[#75827A] sm:text-sm">
                <span className="inline-flex items-center gap-1.5 text-[#202A27]">
                  <MapPin className="h-4 w-4 text-[#21865B]" />
                  {destination.locality}, {destination.cityOrTaluk}, {destination.district}, {destination.state}
                </span>
                <span className="font-mono text-xs">
                  {destination.latitude.toFixed(4)}, {destination.longitude.toFixed(4)}
                </span>
                {destination.distanceKm !== undefined && (
                  <span className="font-semibold text-[#103B54]">
                    {destination.distanceKm} km geo distance
                  </span>
                )}
              </div>

              <p className="mt-5 max-w-3xl text-base leading-relaxed text-[#202A27]/90">
                {destination.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 lg:flex-col lg:w-60 shrink-0">
              <button
                type="button"
                onClick={handleSaveFavorite}
                className={`inline-flex items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold ${
                  destination.isSaved
                    ? 'border-[#F49A35] bg-[#F49A35]/10 text-[#F49A35]'
                    : 'border-[#123F32]/20 bg-white text-[#123F32] hover:bg-[#DCE9DF]/40'
                }`}
              >
                <Heart className={`h-4 w-4 ${destination.isSaved ? 'fill-[#F49A35]' : ''}`} />
                {destination.isSaved ? 'Saved' : 'Save to Collection'}
              </button>

              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${location.lat},${location.lng}&destination=${destination.latitude},${destination.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#123F32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#092C25]"
              >
                <Navigation className="h-4 w-4" />
                Open in Google Maps
              </a>

              <button
                type="button"
                onClick={handleShareLocation}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#123F32]/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#123F32]"
              >
                <Share2 className="h-4 w-4" />
                Share Location
              </button>
            </div>
          </div>
        </section>

        {/* Quick Info Cards (Honest "Not verified" for null fields) */}
        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Ticket, label: 'Entry Fee', value: destination.entryFee },
            { icon: Clock, label: 'Opening Hours', value: destination.openingHours },
            { icon: Calendar, label: 'Best Season', value: destination.bestSeason },
            { icon: Compass, label: 'Recommended Duration / Window', value: destination.recommendedTime },
            { icon: CheckCircle2, label: 'Accessibility', value: destination.accessibilityInfo },
            { icon: Car, label: 'Parking Availability', value: destination.parkingInfo },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#21865B]">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </div>
                <p className="mt-2 text-sm font-medium text-[#202A27]">
                  {item.value || 'Not verified / Information unavailable'}
                </p>
              </div>
            );
          })}
        </section>

        {/* Advanced Safety Assessment + Report Safety / Correction */}
        <section className={`mt-8 rounded-3xl border p-6 sm:p-8 ${riskBoxTheme.border}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#75827A]">
                HotSpot Safety Intelligence · {destination.riskFactors.assessmentSource || 'Field Assessment'}
              </span>
              <h2 className={`mt-1 flex items-center gap-2.5 font-display text-xl font-extrabold sm:text-2xl ${riskBoxTheme.accent}`}>
                <RiskIcon className="h-6 w-6 shrink-0" />
                {riskBoxTheme.title}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setSafetyModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#123F32]/25 bg-white px-4 py-2 text-xs font-semibold text-[#123F32] hover:bg-[#123F32] hover:text-white"
            >
              <Flag className="h-3.5 w-3.5" />
              Report Safety / Correction
            </button>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { k: 'Terrain Difficulty', v: destination.riskFactors.terrainDifficulty },
              { k: 'Water Depth & Currents', v: destination.riskFactors.waterDepth },
              { k: 'Wildlife Considerations', v: destination.riskFactors.wildlifePresence },
              { k: 'Mobile Connectivity', v: destination.riskFactors.mobileNetwork },
              { k: 'Road Conditions', v: destination.riskFactors.roadConditions },
              { k: 'Seasonal Restrictions / History', v: destination.riskFactors.seasonalRestrictions || destination.riskFactors.historicalIncidents },
            ].map((row) => (
              <div key={row.k} className="rounded-2xl bg-white/90 p-4 border border-black/5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#75827A]">{row.k}</p>
                <p className="mt-1.5 text-sm font-medium text-[#202A27]">{row.v}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl bg-white/90 p-5">
              <h3 className="font-display text-sm font-bold text-[#123F32]">Travel Readiness Checklist</h3>
              <ul className="mt-2.5 space-y-1.5 text-sm text-[#202A27]">
                {checklist.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#21865B]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-white/90 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-red-900">Warnings &amp; Emergency Info</h3>
              <ul className="space-y-1 text-sm text-red-950">
                {destination.riskFactors.warnings.map((w, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
              <div className="rounded-xl bg-[#092C25] p-3 text-xs text-white flex items-start gap-2">
                <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-[#F49A35]" />
                <span>
                  <strong>Emergency Helplines:</strong> India Universal Emergency <strong>112</strong> ·
                  Ambulance <strong>108</strong>. {destination.riskFactors.emergencyGuidance}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Google Map, Routes API & Weather */}
        <section className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#123F32]">
                  Google Map &amp; Routes
                </h2>
                <p className="text-xs text-[#75827A]">
                  Origin: {location.label}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Route travel mode"
                  value={travelMode}
                  onChange={(e) => setTravelMode(e.target.value as GoogleTravelMode)}
                  className="rounded-full border border-[#123F32]/20 bg-[#F7F5ED] px-3 py-1.5 text-xs font-semibold text-[#123F32]"
                >
                  <option value="DRIVE">Drive</option>
                  <option value="TWO_WHEELER">Two-Wheeler</option>
                  <option value="WALK">Walk</option>
                  <option value="TRANSIT">Transit</option>
                </select>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&origin=${location.lat},${location.lng}&destination=${destination.latitude},${destination.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#21865B] px-4 py-1.5 text-xs font-semibold text-white"
                >
                  <Route className="h-3.5 w-3.5" />
                  Directions
                </a>
              </div>
            </div>

            <GoogleHotSpotMap
              destinations={[destination]}
              center={[destination.latitude, destination.longitude]}
              zoom={11}
              originCoords={{ lat: location.lat, lng: location.lng, label: location.label }}
              selectedId={destination.id}
              routeGeometry={
                routePreview?.available && routePreview.routes[0]
                  ? routePreview.routes[0].geometry
                  : null
              }
              className="h-80 w-full rounded-2xl border border-[#123F32]/10"
            />

            <div className="mt-4 rounded-2xl bg-[#F7F5ED] p-4 text-xs">
              {routePreview?.available && routePreview.routes.length > 0 ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-bold text-[#123F32]">
                    Google Routes API ({travelMode}): {routePreview.routes[0].distanceKm} km road ·{' '}
                    {routePreview.routes[0].durationMinutes} min
                  </span>
                  <span className="text-[#75827A]">
                    Geographic straight-line: {routePreview.straightLineKm} km
                  </span>
                </div>
              ) : (
                <p className="text-[#75827A]">
                  {routePreview?.message} (Geographic reference: {destination.distanceKm ?? '—'} km)
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#21865B]">
                <CloudSun className="h-4 w-4" /> Weather &amp; Conditions
              </div>
              {weather?.available && weather.current ? (
                <div className="mt-4 rounded-2xl bg-[#092C25] p-4 text-white">
                  <p className="text-[11px] text-[#E9BD7C]">Live ({weather.source})</p>
                  <div className="mt-2 flex items-baseline gap-3">
                    <span className="font-display text-3xl font-extrabold">
                      {weather.current.temperatureC}°C
                    </span>
                    <span className="text-sm text-[#43A878]">{weather.current.conditionLabel}</span>
                  </div>
                  {weather.daily && (
                    <div className="mt-3 space-y-1.5 border-t border-white/15 pt-3 text-xs">
                      {weather.daily.slice(0, 4).map((d) => (
                        <div key={d.date} className="flex justify-between">
                          <span>{d.date.slice(5)}</span>
                          <span>
                            {Math.round(d.tempMinC)}°–{Math.round(d.tempMaxC)}°
                            {d.precipitationProbability !== null ? ` · ${d.precipitationProbability}% rain` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl bg-[#F7F5ED] p-4 text-xs text-[#75827A]">
                  {weather?.message || 'Live weather unavailable.'}
                </div>
              )}

              <div className="mt-4 rounded-2xl bg-[#DCE9DF]/50 p-4 text-xs">
                <p className="font-bold text-[#123F32]">Seasonal Recommendation</p>
                <p className="mt-1 font-medium text-[#202A27]">
                  Best Season: {destination.bestSeason || 'Not verified'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Nearby Facilities (Medical & Fuel Prioritized) */}
        <section className="mt-8 rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#123F32]">
                <Hospital className="h-5 w-5 text-[#21865B]" />
                Nearby Facilities &amp; Emergency Support
              </h2>
              <p className="text-xs text-[#75827A]">
                Hospitals, pharmacies &amp; petrol stations prioritized alongside eateries and stays.
                {facilitiesConfigured === false &&
                  ' (Configure GOOGLE_MAPS_SERVER_KEY for live Google Places Nearby lookups.)'}
              </p>
            </div>
          </div>

          {combinedFacilities.length === 0 ? (
            <p className="mt-4 text-sm text-[#75827A]">No nearby facilities verified yet.</p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {combinedFacilities.map((fac, idx) => {
                const isCritical =
                  fac.type === 'Hospital' || fac.type === 'Pharmacy' || fac.type === 'Petrol Station';
                return (
                  <div
                    key={`${fac.name}-${idx}`}
                    className={`rounded-2xl border p-4 ${
                      isCritical
                        ? 'border-[#103B54]/25 bg-[#F7F5ED]'
                        : 'border-[#123F32]/10 bg-white'
                    }`}
                  >
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        isCritical
                          ? 'bg-[#103B54] text-white'
                          : 'bg-[#DCE9DF] text-[#123F32]'
                      }`}
                    >
                      {fac.type}
                    </span>
                    <p className="mt-2 font-display text-sm font-bold text-[#123F32]">{fac.name}</p>
                    <p className="mt-1 text-xs text-[#75827A]">
                      {fac.distanceKm !== null ? `${fac.distanceKm} km away` : 'Distance unavailable'}
                      {fac.openNow !== undefined && fac.openNow !== null
                        ? fac.openNow
                          ? ' · Open now'
                          : ' · Currently closed'
                        : ''}
                    </p>
                    {fac.googleMapsUri && (
                      <a
                        href={fac.googleMapsUri}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#103B54] hover:underline"
                      >
                        Directions <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Reviews */}
        <section className="mt-8 rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#123F32]">
                HotSpot Community Reviews
              </h2>
              <RatingStars rating={destination.averageRating} reviewCount={destination.reviewCount} size="md" />
            </div>
            <select
              value={reviewSort}
              onChange={(e) => setReviewSort(e.target.value as 'recent' | 'helpful')}
              className="rounded-full border border-[#123F32]/15 bg-[#F7F5ED] px-4 py-2 text-xs font-semibold"
            >
              <option value="recent">Most Recent</option>
              <option value="helpful">Most Helpful</option>
            </select>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-12">
            <div className="md:col-span-4 space-y-2 rounded-2xl bg-[#F7F5ED] p-5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = distribution[star] ?? 0;
                const pct = reviews.length ? Math.round((count / reviews.length) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs">
                    <span className="w-10 font-semibold text-[#123F32]">{star} ★</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white">
                      <div className="h-full bg-[#F49A35]" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right text-[#75827A]">{count}</span>
                  </div>
                );
              })}
            </div>

            <div className="md:col-span-8">
              {user ? (
                userHasReviewed ? (
                  <p className="rounded-2xl bg-[#DCE9DF]/40 p-4 text-sm text-[#123F32]">
                    You have reviewed this destination. Edit or delete your review below.
                  </p>
                ) : (
                  <form onSubmit={handleReviewSubmit} className="space-y-3 rounded-2xl bg-[#F7F5ED]/60 p-5">
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} type="button" onClick={() => setRatingInput(n)}>
                          <Star
                            className={`h-5 w-5 ${
                              n <= ratingInput ? 'fill-[#F49A35] text-[#F49A35]' : 'text-[#75827A]/40'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      required
                      value={titleInput}
                      onChange={(e) => setTitleInput(e.target.value)}
                      placeholder="Short summary..."
                      className="w-full rounded-xl border border-[#123F32]/15 bg-white px-3.5 py-2 text-sm"
                    />
                    <textarea
                      required
                      rows={3}
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder="Share road condition, water safety, or timing notes..."
                      className="w-full rounded-xl border border-[#123F32]/15 bg-white px-3.5 py-2 text-sm"
                    />
                    <div className="flex items-center justify-between">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-xs font-semibold">
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingPhoto ? 'Uploading...' : 'Attach Photo'}
                        <input type="file" accept="image/*" onChange={handleUploadReviewPhoto} className="hidden" />
                      </label>
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white"
                      >
                        {submittingReview ? 'Publishing...' : 'Publish Review'}
                      </button>
                    </div>
                  </form>
                )
              ) : (
                <div className="flex items-center justify-between rounded-2xl bg-[#F7F5ED] p-5">
                  <p className="text-xs text-[#75827A]">Sign in to write a trail review.</p>
                  <Link to="/login" className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white">
                    Sign In
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {reviews.map((rev) => (
              <article key={rev.id} className="rounded-2xl border border-[#123F32]/10 bg-[#F7F5ED]/45 p-5">
                <div className="flex justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#123F32]">{rev.userName}</p>
                    <p className="text-[11px] text-[#75827A]">{new Date(rev.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < rev.rating ? 'fill-[#F49A35] text-[#F49A35]' : 'text-[#75827A]/30'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <h4 className="mt-2 font-bold text-sm text-[#123F32]">{rev.title}</h4>
                <p className="mt-1 text-sm text-[#202A27]/90">{rev.comment}</p>
                <div className="mt-3 flex justify-between text-xs">
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => handleHelpful(rev.id)}
                      className="inline-flex items-center gap-1 text-[#75827A] hover:text-[#123F32]"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" /> Helpful ({rev.helpfulCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportReview(rev.id)}
                      className="inline-flex items-center gap-1 text-[#75827A] hover:text-red-700"
                    >
                      <Flag className="h-3.5 w-3.5" /> Report
                    </button>
                  </div>
                  {user && (user.id === rev.userId || user.role === 'admin') && (
                    <div className="flex gap-3">
                      {user.id === rev.userId && (
                        <button type="button" onClick={() => setEditingReview(rev)} className="text-[#103B54] font-semibold">
                          Edit
                        </button>
                      )}
                      <button type="button" onClick={() => handleDeleteReview(rev.id)} className="text-red-700 font-semibold">
                        <Trash2 className="h-3.5 w-3.5 inline" /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Similar Places */}
        {similar.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-extrabold text-[#123F32]">Similar Places to Discover</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {similar.map((s) => (
                <DestinationCard key={s.id} destination={s} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox */}
      {lightboxOpen && activeImgSrc && (
        <div
          className="fixed inset-0 z-[1200] flex flex-col items-center justify-center bg-black/92 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-5 top-5 rounded-full bg-white/15 p-2 text-white"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={activeImgSrc}
            alt={destination.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-[92vw] rounded-2xl object-contain"
          />
          {activeMediaMeta && (
            <p className="mt-3 text-xs text-white/80">
              {activeMediaMeta.source} · {activeMediaMeta.attribution} ({activeMediaMeta.license})
            </p>
          )}
        </div>
      )}

      {/* Save Collection Modal */}
      <Modal open={saveModalOpen} onClose={() => setSaveModalOpen(false)} title={`Save ${destination.name}`}>
        <form onSubmit={confirmSaveCollection} className="space-y-4">
          <select
            value={collectionChoice}
            onChange={(e) => setCollectionChoice(e.target.value)}
            className="w-full rounded-xl border border-[#123F32]/20 bg-[#F7F5ED] px-3 py-2.5 text-sm font-medium"
          >
            {COLLECTIONS.map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            value={saveNote}
            onChange={(e) => setSaveNote(e.target.value)}
            placeholder="Personal trip notes..."
            className="w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSaveModalOpen(false)} className="rounded-full border px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white">
              Save
            </button>
          </div>
        </form>
      </Modal>

      {/* Safety Observation / Correction Modal */}
      <Modal
        open={safetyModalOpen}
        onClose={() => setSafetyModalOpen(false)}
        title={`Report Safety or Info Update — ${destination.name}`}
      >
        <form onSubmit={handleSafetyReportSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Report Type</label>
            <select
              value={safetyReportType}
              onChange={(e) =>
                setSafetyReportType(e.target.value as SafetyObservationReport['reportType'])
              }
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            >
              <option value="safety_hazard">New Safety Hazard / Landslide / Current</option>
              <option value="road_closure">Road or Checkpost Closure</option>
              <option value="incorrect_info">Incorrect Coordinates / Fee / Hours</option>
              <option value="suggested_correction">Suggested Description Correction</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Observation Details</label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={safetyDetails}
              onChange={(e) => setSafetyDetails(e.target.value)}
              placeholder="Describe what you observed on the ground and date observed..."
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            />
          </div>
          <p className="text-[11px] text-[#75827A]">
            User observations are reviewed by platform administrators before official risk status updates.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSafetyModalOpen(false)} className="rounded-full border px-4 py-2 text-xs">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingSafety}
              className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white"
            >
              {submittingSafety ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Review Modal */}
      <Modal open={Boolean(editingReview)} onClose={() => setEditingReview(null)} title="Edit Review">
        {editingReview && (
          <form onSubmit={handleUpdateReview} className="space-y-4">
            <input
              type="text"
              required
              value={editingReview.title}
              onChange={(e) => setEditingReview({ ...editingReview, title: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              required
              value={editingReview.comment}
              onChange={(e) => setEditingReview({ ...editingReview, comment: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingReview(null)} className="rounded-full border px-4 py-2 text-xs">
                Cancel
              </button>
              <button type="submit" className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white">
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
