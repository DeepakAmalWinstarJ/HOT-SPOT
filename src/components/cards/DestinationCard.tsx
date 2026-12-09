import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, MapPin, Clock, ArrowUpRight } from 'lucide-react';
import type { Destination } from '@shared/types';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { RatingStars } from '@/components/ui/CommonUI';
import { DestinationImage } from '@/components/ui/DestinationImage';
import { SourceBadge } from '@/components/ui/SourceBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api } from '@/lib/api';

interface DestinationCardProps {
  destination: Destination;
  layout?: 'grid' | 'list';
  onSavedChange?: (destinationId: number, isSaved: boolean) => void;
}

export const DestinationCard: React.FC<DestinationCardProps> = ({
  destination,
  layout = 'grid',
  onSavedChange,
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(Boolean(destination.isSaved));
  const [busy, setBusy] = useState(false);

  const primaryCredit = destination.mediaMetadata?.[0] ?? null;

  const handleToggleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      showToast('Sign in to save hidden spots to your collections.', 'info');
      navigate('/login');
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const res = await api.toggleSaveDestination(destination.id);
      setSaved(res.saved);
      onSavedChange?.(destination.id, res.saved);
      showToast(
        res.saved ? `Saved "${destination.name}" to your places.` : `Removed "${destination.name}" from saved places.`,
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update saved place.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (layout === 'list') {
    return (
      <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#123F32]/10 bg-white transition hover:border-[#21865B]/40 editorial-shadow md:flex-row">
        <Link
          to={`/destinations/${destination.slug}`}
          className="relative h-56 w-full shrink-0 overflow-hidden md:h-auto md:w-72"
        >
          <DestinationImage
            src={destination.heroImage}
            alt={destination.name}
            attribution={primaryCredit}
            showCreditPill
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="absolute left-3 top-3">
            <SourceBadge sourceType={destination.sourceType} />
          </div>
        </Link>

        <div className="flex flex-1 flex-col justify-between p-5 md:p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-[#21865B]">
                {destination.categoryName ?? destination.categorySlug}
              </span>
              <div className="flex items-center gap-2">
                <RiskBadge level={destination.riskLevel} />
                <button
                  type="button"
                  onClick={handleToggleSave}
                  aria-label={saved ? 'Remove from favorites' : 'Save to favorites'}
                  className={`rounded-full border p-1.5 transition ${
                    saved
                      ? 'border-[#F49A35] bg-[#F49A35]/10 text-[#F49A35]'
                      : 'border-[#123F32]/15 text-[#75827A] hover:border-[#123F32] hover:text-[#123F32]'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${saved ? 'fill-[#F49A35]' : ''}`} />
                </button>
              </div>
            </div>

            <Link to={`/destinations/${destination.slug}`}>
              <h3 className="mt-1.5 font-display text-xl font-bold text-[#123F32] transition group-hover:text-[#21865B]">
                {destination.name}
              </h3>
            </Link>

            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#75827A]">
              <MapPin className="h-3.5 w-3.5 text-[#21865B]" />
              {destination.locality}, {destination.district}, {destination.state}
            </p>

            <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#202A27]/85">
              {destination.shortExcerpt}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#123F32]/10 pt-3.5">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#75827A]">
              <RatingStars rating={destination.averageRating} reviewCount={destination.reviewCount} />
              {destination.distanceKm !== undefined && (
                <span className="font-semibold text-[#103B54]">{destination.distanceKm} km geo</span>
              )}
              {destination.estimatedTravelMinutes !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />~{Math.round(destination.estimatedTravelMinutes)} min est.
                </span>
              )}
            </div>

            <Link
              to={`/destinations/${destination.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#123F32] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#092C25]"
            >
              Explore Details
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="card-3d-wrap h-full">
      <article className="card-3d-inner group flex h-full flex-col overflow-hidden rounded-2xl border border-[#123F32]/10 bg-white editorial-shadow">
        <div className="relative h-52 overflow-hidden">
          <Link to={`/destinations/${destination.slug}`} className="block h-full w-full">
            <DestinationImage
              src={destination.heroImage}
              alt={destination.name}
              attribution={primaryCredit}
              showCreditPill
              className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
            />
          </Link>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#092C25]/55 to-transparent" />

          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#123F32] shadow-xs">
              {destination.categoryName ?? destination.categorySlug}
            </span>
            <SourceBadge sourceType={destination.sourceType} />
          </div>

          <button
            type="button"
            onClick={handleToggleSave}
            aria-label={saved ? 'Remove from favorites' : 'Save to favorites'}
            className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-105 ${
              saved ? 'text-[#F49A35]' : 'text-[#202A27]'
            }`}
          >
            <Heart className={`h-4 w-4 ${saved ? 'fill-[#F49A35]' : ''}`} />
          </button>

          {destination.distanceKm !== undefined && (
            <span className="absolute bottom-2.5 left-3 rounded-full bg-[#092C25]/85 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
              {destination.distanceKm} km geo
              {destination.estimatedTravelMinutes !== undefined
                ? ` · ~${Math.round(destination.estimatedTravelMinutes)}m est`
                : ''}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1 truncate text-xs font-medium text-[#75827A]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#21865B]" />
                <span className="truncate">
                  {destination.district}, {destination.state}
                </span>
              </p>
              <RiskBadge level={destination.riskLevel} />
            </div>

            <Link to={`/destinations/${destination.slug}`}>
              <h3 className="mt-2 font-display text-lg font-bold leading-snug text-[#123F32] transition group-hover:text-[#21865B]">
                {destination.name}
              </h3>
            </Link>

            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#75827A]">
              {destination.shortExcerpt}
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#123F32]/10 pt-3.5">
            <RatingStars rating={destination.averageRating} reviewCount={destination.reviewCount} />
            <Link
              to={`/destinations/${destination.slug}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#123F32] transition group-hover:text-[#21865B]"
            >
              Explore Details
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
};
