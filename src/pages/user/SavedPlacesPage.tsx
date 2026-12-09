import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderHeart, MapPin, Plus, Search, Trash2 } from 'lucide-react';
import type { SavedPlaceItem } from '@shared/types';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { UserShell } from '@/pages/user/UserShell';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { EmptyState, RatingStars } from '@/components/ui/CommonUI';
import { DestinationImage } from '@/components/ui/DestinationImage';
import { SourceBadge } from '@/components/ui/SourceBadge';

const PRESET_COLLECTIONS = [
  'My Dream Destinations',
  'Weekend Wishlist',
  'Waterfalls to Explore',
  'Kerala Adventures',
  'Tamil Nadu Hidden Gems',
  'Solo Trips',
];

export const SavedPlacesPage: React.FC = () => {
  const { showToast } = useToast();
  const [items, setItems] = useState<SavedPlaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [collection, setCollection] = useState('All');
  const [customCollections, setCustomCollections] = useState<string[]>([]);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'recent' | 'name'>('recent');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getSaved();
      setItems(res.saved);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const allCollections = useMemo(() => {
    const dynamic = items.map((i) => i.collectionName).filter(Boolean);
    const merged = Array.from(new Set([...PRESET_COLLECTIONS, ...customCollections, ...dynamic]));
    return ['All', ...merged];
  }, [items, customCollections]);

  const handleCreateCollection = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCollectionName.trim();
    if (!cleaned) return;
    if (!allCollections.includes(cleaned)) {
      setCustomCollections((prev) => [...prev, cleaned]);
    }
    setCollection(cleaned);
    setNewCollectionName('');
    showToast(`Collection "${cleaned}" ready. Assign spots to it using the card selector.`, 'success');
  };

  const handleRemove = async (destId: number, name: string) => {
    await api.removeSavedDestination(destId);
    setItems((prev) => prev.filter((x) => x.destinationId !== destId));
    showToast(`Removed "${name}" from Saved Places.`, 'info');
  };

  const handleChangeCollection = async (destId: number, nextCol: string, notes: string) => {
    await api.updateSavedDestination(destId, nextCol, notes);
    setItems((prev) =>
      prev.map((x) => (x.destinationId === destId ? { ...x, collectionName: nextCol } : x)),
    );
    showToast(`Moved to "${nextCol}".`, 'success');
  };

  const filtered = items
    .filter((i) => (collection === 'All' ? true : i.collectionName === collection))
    .filter((i) =>
      q.trim()
        ? `${i.destination.name} ${i.destination.district} ${i.destination.state} ${i.notes}`
            .toLowerCase()
            .includes(q.trim().toLowerCase())
        : true,
    )
    .sort((a, b) =>
      sort === 'name'
        ? a.destination.name.localeCompare(b.destination.name)
        : b.createdAt.localeCompare(a.createdAt),
    );

  return (
    <UserShell
      title="My Saved Collections"
      subtitle="Organize hidden waterfalls, Kerala backwaters, Tamil Nadu ridges, and weekend wishlists."
    >
      <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#75827A]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search saved places..."
              className="w-full rounded-full border border-[#123F32]/15 bg-[#F7F5ED]/60 py-2 pl-9 pr-4 text-xs"
            />
          </div>

          <form onSubmit={handleCreateCollection} className="flex items-center gap-1.5">
            <input
              type="text"
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              placeholder="New collection name..."
              className="rounded-full border border-[#123F32]/15 bg-[#F7F5ED]/60 px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-full bg-[#21865B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#123F32]"
            >
              <Plus className="h-3.5 w-3.5" /> Create
            </button>
          </form>

          <select
            aria-label="Sort saved places"
            value={sort}
            onChange={(e) => setSort(e.target.value as 'recent' | 'name')}
            className="rounded-full border border-[#123F32]/15 bg-[#F7F5ED] px-4 py-2 text-xs font-semibold text-[#123F32]"
          >
            <option value="recent">Recently Saved</option>
            <option value="name">Alphabetical</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {allCollections.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => setCollection(col)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                collection === col
                  ? 'bg-[#123F32] text-white'
                  : 'bg-[#F7F5ED] text-[#202A27] hover:bg-[#DCE9DF]'
              }`}
            >
              <FolderHeart className="h-3.5 w-3.5" />
              {col}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[#75827A]">Loading saved destinations...</p>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={
            collection === 'All'
              ? 'Your next favourite place is waiting to be discovered.'
              : `No spots saved inside "${collection}" yet.`
          }
          description="Explore hidden waterfalls, misty peaks, and quiet forest lakes and assign them into custom collections."
          actionLabel="Explore Hidden Spots"
          actionTo="/explore"
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#123F32]/10 bg-white editorial-shadow"
            >
              <Link to={`/destinations/${item.destination.slug}`} className="relative h-44 overflow-hidden">
                <DestinationImage
                  src={item.destination.heroImage}
                  alt={item.destination.name}
                  className="h-full w-full object-cover"
                />
              </Link>
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#21865B]">
                      {item.destination.categoryName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <SourceBadge sourceType={item.destination.sourceType} />
                      <RiskBadge level={item.destination.riskLevel} />
                    </div>
                  </div>
                  <Link to={`/destinations/${item.destination.slug}`}>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-[#123F32] hover:text-[#21865B]">
                      {item.destination.name}
                    </h3>
                  </Link>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-[#75827A]">
                    <MapPin className="h-3.5 w-3.5 text-[#21865B]" />
                    {item.destination.district}, {item.destination.state}
                  </p>
                  {item.notes && (
                    <p className="mt-2 rounded-xl bg-[#F7F5ED] px-3 py-2 text-xs text-[#202A27]">
                      Note: {item.notes}
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-3 border-t border-[#123F32]/10 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <RatingStars
                      rating={item.destination.averageRating}
                      reviewCount={item.destination.reviewCount}
                    />
                    <select
                      aria-label="Move to collection"
                      value={item.collectionName}
                      onChange={(e) =>
                        handleChangeCollection(item.destinationId, e.target.value, item.notes)
                      }
                      className="rounded-lg border border-[#123F32]/15 bg-[#F7F5ED] px-2 py-1 text-[11px] font-semibold text-[#123F32]"
                    >
                      {allCollections
                        .filter((c) => c !== 'All')
                        .map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/destinations/${item.destination.slug}`}
                      className="flex-1 rounded-full bg-[#123F32] py-2 text-center text-xs font-semibold text-white hover:bg-[#092C25]"
                    >
                      Open Guide
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.destinationId, item.destination.name)}
                      aria-label="Remove from saved"
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </UserShell>
  );
};
