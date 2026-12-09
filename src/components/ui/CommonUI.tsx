import React from 'react';
import { Star, AlertCircle, Compass, X } from 'lucide-react';
import { Link } from 'react-router-dom';

export const RatingStars: React.FC<{
  rating: number | null;
  reviewCount?: number;
  size?: 'sm' | 'md';
}> = ({ rating, reviewCount, size = 'sm' }) => {
  if (rating === null || rating === undefined) {
    return <span className="text-xs font-medium text-[#75827A]">No reviews yet</span>;
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <Star
        className={`fill-[#F49A35] text-[#F49A35] ${
          size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'
        }`}
      />
      <span className={`font-semibold text-[#202A27] ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
        {rating.toFixed(1)}
      </span>
      {reviewCount !== undefined && (
        <span className={`text-[#75827A] ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
          ({reviewCount})
        </span>
      )}
    </span>
  );
};

export const DestinationCardSkeleton: React.FC = () => (
  <div className="overflow-hidden rounded-2xl border border-[#123F32]/10 bg-white">
    <div className="h-52 w-full animate-pulse bg-[#DCE9DF]/60" />
    <div className="space-y-3 p-5">
      <div className="h-3 w-24 animate-pulse rounded bg-[#DCE9DF]" />
      <div className="h-5 w-3/4 animate-pulse rounded bg-[#DCE9DF]" />
      <div className="h-4 w-full animate-pulse rounded bg-[#DCE9DF]/70" />
      <div className="flex justify-between pt-2">
        <div className="h-4 w-20 animate-pulse rounded bg-[#DCE9DF]" />
        <div className="h-8 w-24 animate-pulse rounded-lg bg-[#DCE9DF]" />
      </div>
    </div>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, actionTo, onAction }) => (
  <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#123F32]/20 bg-white/80 px-6 py-14 text-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#DCE9DF] text-[#123F32]">
      <Compass className="h-7 w-7" />
    </div>
    <h3 className="font-display text-xl font-bold text-[#123F32]">{title}</h3>
    <p className="mt-2 max-w-md text-sm leading-relaxed text-[#75827A]">{description}</p>
    {actionLabel && actionTo && (
      <Link
        to={actionTo}
        className="mt-6 inline-flex items-center rounded-full bg-[#123F32] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#092C25]"
      >
        {actionLabel}
      </Link>
    )}
    {actionLabel && onAction && !actionTo && (
      <button
        type="button"
        onClick={onAction}
        className="mt-6 inline-flex items-center rounded-full bg-[#123F32] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#092C25]"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/70 px-6 py-10 text-center">
    <AlertCircle className="mb-3 h-8 w-8 text-red-600" />
    <h3 className="font-display text-lg font-bold text-red-950">Unable to load content</h3>
    <p className="mt-1 max-w-md text-sm text-red-800">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-full bg-[#123F32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#092C25]"
      >
        Try Again
      </button>
    )}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, children, maxWidthClass = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-[#092C25]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`relative max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto rounded-2xl border border-[#123F32]/10 bg-[#FFFFFF] p-6 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-[#123F32]/10 pb-3">
          <h3 className="font-display text-lg font-bold text-[#123F32]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[#75827A] hover:bg-[#F7F5ED] hover:text-[#202A27]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
