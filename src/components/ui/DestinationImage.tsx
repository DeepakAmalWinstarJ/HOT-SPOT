import React, { useState } from 'react';
import { Camera } from 'lucide-react';
import type { MediaAttribution } from '@shared/types';

interface DestinationImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  attribution?: MediaAttribution | null;
  showCreditPill?: boolean;
  onClick?: () => void;
}

/**
 * Renders genuine verified destination photographs ONLY.
 * When no authentic photograph exists (null/empty/error), renders HotSpot's
 * dignified neutral fallback: "Real destination photograph coming soon."
 */
export const DestinationImage: React.FC<DestinationImageProps> = ({
  src,
  alt,
  className = 'h-full w-full object-cover',
  attribution = null,
  showCreditPill = false,
  onClick,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-[#DCE9DF]/65 px-4 text-center text-[#123F32] ${
          onClick ? 'cursor-pointer' : ''
        }`}
        onClick={onClick}
      >
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#21865B] shadow-xs">
          <Camera className="h-5 w-5" />
        </div>
        <p className="font-display text-xs font-bold">Real destination photograph coming soon.</p>
        <p className="mt-0.5 text-[10px] text-[#75827A]">Authentic verified media only</p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        onClick={onClick}
        className={className}
      />
      {showCreditPill && attribution && (
        <span
          title={`${attribution.source} · ${attribution.attribution} (${attribution.license})`}
          className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] text-white/90 backdrop-blur-xs"
        >
          © {attribution.attribution.slice(0, 22)}
        </span>
      )}
    </div>
  );
};
