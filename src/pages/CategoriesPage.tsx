import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { Category, Destination } from '@shared/types';
import { api } from '@/lib/api';
import { useLocationContext } from '@/context/LocationContext';
import { CategoryCard } from '@/components/cards/CategoryCard';
import { DestinationCard } from '@/components/cards/DestinationCard';
import { DestinationCardSkeleton, EmptyState } from '@/components/ui/CommonUI';
import { DestinationImage } from '@/components/ui/DestinationImage';

export const CategoriesPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const { location } = useLocationContext();

  const [categories, setCategories] = useState<Category[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [riskFilter, setRiskFilter] = useState('');
  const [sort, setSort] = useState('recommended');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void api.getCategories().then((r) => setCategories(r.categories)).catch(() => null);
  }, []);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.getDestinations({
          category: slug,
          risk: riskFilter || undefined,
          sort,
          lat: location.lat,
          lng: location.lng,
          limit: 50,
        });
        if (active) setDestinations(res.destinations);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [slug, riskFilter, sort, location.lat, location.lng]);

  const activeCategory = categories.find((c) => c.slug === slug);

  if (!slug) {
    return (
      <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
              {categories.length || 17} Exploration Terrains · India-Wide
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#123F32] sm:text-4xl">
              Explore by Landscape Category.
            </h1>
            <p className="mt-2 text-sm text-[#75827A] sm:text-base">
              Choose the environment that calls to you — from tucked-away forest falls to misty
              ridge camps and granite fortresses.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <CategoryCard key={cat.slug} category={cat} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/categories"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#123F32] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Categories
        </Link>

        {activeCategory && (
          <div className="relative mt-4 overflow-hidden rounded-3xl bg-[#092C25] p-8 text-white sm:p-12">
            <DestinationImage
              src={activeCategory.coverImage}
              alt={activeCategory.name}
              className="absolute inset-0 h-full w-full object-cover opacity-40"
            />
            <div className="relative z-10 max-w-2xl">
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#E9BD7C]">
                Category Explorer
              </span>
              <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-5xl">
                {activeCategory.name}
              </h1>
              <p className="mt-2 text-sm text-white/85 sm:text-base">
                {activeCategory.description}
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            {['', 'low', 'medium', 'high'].map((lvl) => (
              <button
                key={lvl || 'all'}
                type="button"
                onClick={() => setRiskFilter(lvl)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${
                  riskFilter === lvl
                    ? 'bg-[#123F32] text-white'
                    : 'bg-white text-[#202A27] border border-[#123F32]/15'
                }`}
              >
                {lvl ? `${lvl} Risk` : 'All Risk Levels'}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort category spots"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-full border border-[#123F32]/15 bg-white px-4 py-2 text-xs font-semibold text-[#123F32]"
          >
            <option value="recommended">Recommended</option>
            <option value="nearest">Nearest First</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <DestinationCardSkeleton />
              <DestinationCardSkeleton />
              <DestinationCardSkeleton />
            </div>
          ) : destinations.length === 0 ? (
            <EmptyState
              title="No spots match this category & risk filter"
              description="Try viewing all risk levels in this category."
              actionLabel="Show All"
              onAction={() => setRiskFilter('')}
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {destinations.map((d) => (
                <DestinationCard key={d.id} destination={d} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
