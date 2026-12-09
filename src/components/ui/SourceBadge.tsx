import React from 'react';
import { Award, CheckCircle2, Globe, MapPin, ShieldCheck, Users } from 'lucide-react';
import type { DestinationSourceType } from '@shared/types';

export const SourceBadge: React.FC<{
  sourceType: DestinationSourceType;
  recentlyUpdated?: boolean;
}> = ({ sourceType, recentlyUpdated = false }) => {
  if (sourceType === 'google_places') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#103B54]/25 bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#103B54]">
        <Globe className="h-3 w-3 text-[#4285F4]" />
        Google Places Live
      </span>
    );
  }

  if (sourceType === 'official_tourism') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#21865B]/30 bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#123F32]">
        <Award className="h-3 w-3 text-[#21865B]" />
        Official Tourism Source
      </span>
    );
  }

  if (sourceType === 'community') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#F49A35]/35 bg-[#FFF9ED] px-2.5 py-0.5 text-[10px] font-bold text-[#103B54]">
        <Users className="h-3 w-3 text-[#F49A35]" />
        Community Submitted
      </span>
    );
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#21865B]/30 bg-[#DCE9DF]/95 px-2.5 py-0.5 text-[10px] font-bold text-[#123F32]">
      {recentlyUpdated ? (
        <CheckCircle2 className="h-3 w-3 text-[#21865B]" />
      ) : (
        <ShieldCheck className="h-3 w-3 text-[#21865B]" />
      )}
      {recentlyUpdated ? 'Recently Updated' : 'HotSpot Verified'}
    </span>
  );
};

export const GoogleAttributionMark: React.FC = () => (
  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#75827A]">
    <MapPin className="h-3 w-3 text-[#4285F4]" />
    Powered by Google Maps Platform
  </span>
);
