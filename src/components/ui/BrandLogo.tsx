import React from 'react';
import { Link } from 'react-router-dom';

interface BrandLogoProps {
  variant?: 'navbar' | 'full' | 'emblem';
  tone?: 'dark' | 'light';
  className?: string;
  to?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'navbar',
  tone = 'dark',
  className = '',
  to = '/',
}) => {
  if (variant === 'full') {
    const img = (
      <img
        src="/brand/hotspot-logo.png"
        alt="HotSpot — Discover Beyond the Ordinary"
        className={`object-contain select-none ${className}`}
      />
    );
    return to ? <Link to={to}>{img}</Link> : img;
  }

  if (variant === 'emblem') {
    const img = (
      <img
        src="/brand/hotspot-emblem.png"
        alt="HotSpot emblem"
        className={`object-contain select-none ${className}`}
      />
    );
    return to ? <Link to={to}>{img}</Link> : img;
  }

  const content = (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src="/brand/hotspot-emblem.png"
        alt="HotSpot logo"
        className="h-9 w-9 rounded-full object-contain shadow-sm ring-1 ring-black/5 bg-white/95 p-0.5"
      />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-lg font-extrabold tracking-tight ${
            tone === 'light' ? 'text-white' : 'text-[#103B54]'
          }`}
        >
          HotSpot
        </span>
        <span
          className={`text-[10px] font-medium tracking-wide ${
            tone === 'light' ? 'text-white/75' : 'text-[#75827A]'
          }`}
        >
          Beyond the Ordinary
        </span>
      </span>
    </span>
  );

  return to ? (
    <Link to={to} className="inline-flex items-center focus-visible:outline-none">
      {content}
    </Link>
  ) : (
    content
  );
};
