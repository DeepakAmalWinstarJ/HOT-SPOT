import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, Plus, Search, Upload } from 'lucide-react';
import type { Category, TravelStory } from '@shared/types';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { StoryCard } from '@/components/cards/StoryCard';
import { EmptyState, Modal } from '@/components/ui/CommonUI';

export const CommunityPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [stories, setStories] = useState<TravelStory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState<'latest' | 'trending'>('trending');
  const [loading, setLoading] = useState(true);

  const [writeOpen, setWriteOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [destinationName, setDestinationName] = useState('');
  const [destinationDistrict, setDestinationDistrict] = useState('Coimbatore');
  const [categorySlug, setCategorySlug] = useState('waterfalls');
  const [content, setContent] = useState('');
  const [safetyTip, setSafetyTip] = useState('');
  const [coverImage, setCoverImage] = useState('/images/dest-valparai-nallamudi.jpg');
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const loadStories = async () => {
    setLoading(true);
    try {
      const [sRes, cRes] = await Promise.all([
        api.getStories({ q: q || undefined, category: category || undefined, sort }),
        api.getCategories(),
      ]);
      setStories(sRes.stories);
      setCategories(cRes.categories);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, category, sort]);

  const handleLike = async (storyId: number) => {
    if (!user) {
      showToast('Sign in to appreciate community stories.', 'info');
      navigate('/login');
      return;
    }
    try {
      const res = await api.toggleStoryLike(storyId);
      setStories((prev) =>
        prev.map((s) =>
          s.id === storyId ? { ...s, likesCount: res.likesCount, viewerHasLiked: res.liked } : s,
        ),
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to like story.', 'error');
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await api.uploadImage(file);
      setCoverImage(url);
      showToast('Cover photo uploaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    try {
      const res = await api.createStory({
        title,
        destinationName,
        destinationDistrict,
        categorySlug,
        content,
        coverImage,
        safetyTips: safetyTip.trim() ? [safetyTip.trim()] : [],
      });
      setWriteOpen(false);
      showToast('Travel story published!', 'success');
      navigate(`/community/${res.story.slug}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish story.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-10">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
                HotSpot Explorer Community
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#123F32] sm:text-4xl">
                Discover the world through other explorers.
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[#75827A] sm:text-base">
                Real trail dispatches, safety notes, and field photography from travellers venturing
                beyond tourist checklists.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    navigate('/login');
                    return;
                  }
                  setWriteOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#123F32] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#092C25]"
              >
                <Plus className="h-4 w-4" />
                Write Travel Story
              </button>
              <Link
                to={user ? '/contributions' : '/login'}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#123F32] px-5 py-2.5 text-xs font-semibold text-[#123F32] hover:bg-[#DCE9DF]/40"
              >
                <Compass className="h-4 w-4 text-[#21865B]" />
                Suggest a Hidden Spot
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#123F32]/10 pt-5">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#75827A]" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search stories, places, districts..."
                  className="w-full rounded-full border border-[#123F32]/15 bg-[#F7F5ED]/60 py-2 pl-9 pr-4 text-xs"
                />
              </div>
              <select
                aria-label="Filter stories by category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-full border border-[#123F32]/15 bg-white px-4 py-2 text-xs font-semibold text-[#123F32]"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex rounded-full border border-[#123F32]/15 bg-[#F7F5ED] p-0.5">
              <button
                type="button"
                onClick={() => setSort('trending')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  sort === 'trending' ? 'bg-[#123F32] text-white' : 'text-[#75827A]'
                }`}
              >
                Trending
              </button>
              <button
                type="button"
                onClick={() => setSort('latest')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  sort === 'latest' ? 'bg-[#123F32] text-white' : 'text-[#75827A]'
                }`}
              >
                Latest
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8">
          {loading ? (
            <p className="text-sm text-[#75827A]">Loading community stories...</p>
          ) : stories.length === 0 ? (
            <EmptyState
              title="No matching stories yet"
              description="Try clearing your search or be the first explorer to share a dispatch from this terrain."
              actionLabel="Reset Search"
              onAction={() => {
                setQ('');
                setCategory('');
              }}
            />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {stories.map((story) => (
                <StoryCard key={story.id} story={story} onLikeToggle={handleLike} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={writeOpen} onClose={() => setWriteOpen(false)} title="Share a Travel Story" maxWidthClass="max-w-xl">
        <form onSubmit={handlePublishStory} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Story Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Dawn Mist Over Valparai Ridges"
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Destination Name</label>
              <input
                type="text"
                required
                value={destinationName}
                onChange={(e) => setDestinationName(e.target.value)}
                placeholder="Nallamudi Viewpoint"
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">District</label>
              <input
                type="text"
                required
                value={destinationDistrict}
                onChange={(e) => setDestinationDistrict(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Category</label>
            <select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            >
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Cover Photograph</label>
            <div className="mt-1 flex items-center gap-3">
              <img src={coverImage} alt="Preview" className="h-14 w-20 rounded-lg object-cover" />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#123F32]/20 px-3 py-1.5 text-xs font-semibold">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? 'Uploading...' : 'Upload Photo'}
                <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" />
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Your Travel Experience</label>
            <textarea
              rows={5}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Describe the route, best arrival hours, terrain mood, and what made it memorable..."
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Safety Tip for Explorers (Optional)</label>
            <input
              type="text"
              value={safetyTip}
              onChange={(e) => setSafetyTip(e.target.value)}
              placeholder="e.g., Leave the ghat road before 5 PM due to wildlife movement."
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWriteOpen(false)}
              className="rounded-full border border-[#123F32]/20 px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={publishing}
              className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white"
            >
              {publishing ? 'Publishing...' : 'Publish Story'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
