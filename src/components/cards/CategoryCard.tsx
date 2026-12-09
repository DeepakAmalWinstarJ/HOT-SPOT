import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Binoculars,
  Compass,
  Droplets,
  Flame,
  Flower2,
  Footprints,
  Landmark,
  Mountain,
  MountainSnow,
  Navigation,
  Route,
  Sailboat,
  ShieldCheck,
  Sun,
  Tent,
  Trees,
  Waves,
} from 'lucide-react';
import type { Category } from '@shared/types';
import { DestinationImage } from '@/components/ui/DestinationImage';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Droplets,
  Mountain,
  Compass,
  Waves,
  Trees,
  Sun,
  Footprints,
  Tent,
  Landmark,
  Route,
  Binoculars,
  ShieldCheck,
  Sailboat,
  Flower2,
  MountainSnow,
  Navigation,
  Flame,
};

interface CategoryCardProps {
  category: Category;
  featuredTall?: boolean;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({ category, featuredTall = false }) => {
  const Icon = ICON_MAP[category.iconName] ?? Compass;

  return (
    <Link
      to={`/categories/${category.slug}`}
      className={`group relative flex flex-col justify-end overflow-hidden rounded-2xl border border-[#123F32]/10 bg-[#092C25] editorial-shadow transition duration-300 hover:-translate-y-1 ${
        featuredTall ? 'min-h-[290px] md:min-h-[330px]' : 'min-h-[220px] md:min-h-[240px]'
      }`}
    >
      <div className="absolute inset-0">
        <DestinationImage
          src={category.coverImage}
          alt={category.name}
          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-[#092C25]/92 via-[#092C25]/45 to-[#092C25]/15 transition group-hover:from-[#092C25]/95" />

      <div className="relative z-10 flex flex-col p-5 text-white">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-[#E9BD7C] backdrop-blur-xs ring-1 ring-white/20 transition group-hover:bg-[#21865B] group-hover:text-white">
            <Icon className="h-4.5 w-4.5" />
          </span>
          {category.destinationCount !== undefined && category.destinationCount > 0 && (
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-[#F7F5ED] backdrop-blur-xs">
              {category.destinationCount} {category.destinationCount === 1 ? 'spot' : 'spots'}
            </span>
          )}
        </div>

        <h3 className="font-display text-lg font-bold tracking-tight text-white">{category.name}</h3>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/80">
          {category.description}
        </p>

        <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#43A878] transition group-hover:text-[#F49A35]">
          <span>Discover {category.name}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
        </div>
      </div>
    </Link>
  );
};
