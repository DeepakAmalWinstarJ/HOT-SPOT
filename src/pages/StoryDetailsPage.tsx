import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, MapPin, MessageCircle, ShieldCheck } from 'lucide-react';
import type { Destination, TravelStory } from '@shared/types';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { LoadingScreen } from '@/components/layout/ProtectedRoute';
import { DestinationCard } from '@/components/cards/DestinationCard';
import { ErrorState } from '@/components/ui/CommonUI';
import { DestinationImage } from '@/components/ui/DestinationImage';

export const StoryDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [story, setStory] = useState<TravelStory | null>(null);
  const [relatedDest, setRelatedDest] = useState<Destination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const res = await api.getStory(slug);
      setStory(res.story);
      setRelatedDest(res.relatedDestination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Story not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (loading) return <LoadingScreen message="Opening field story..." />;
  if (error || !story) {
    return (
      <div className="mx-auto max-w-4xl px-4 pt-28 pb-20">
        <ErrorState message={error ?? 'Story not found.'} onRetry={load} />
      </div>
    );
  }

  const handleLike = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const res = await api.toggleStoryLike(story.id);
    setStory({ ...story, likesCount: res.likesCount, viewerHasLiked: res.liked });
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.addStoryComment(story.id, commentText);
      setStory({
        ...story,
        commentsCount: story.commentsCount + 1,
        comments: [...(story.comments ?? []), res.comment],
      });
      setCommentText('');
      showToast('Comment posted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to post comment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/community"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#123F32] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Community Stories
        </Link>

        <article className="mt-4 overflow-hidden rounded-3xl border border-[#123F32]/10 bg-white editorial-shadow">
          <div className="relative h-72 sm:h-96">
            <DestinationImage src={story.coverImage} alt={story.title} className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#092C25]/85 via-transparent to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-[#E9BD7C] backdrop-blur-xs">
                <MapPin className="h-3.5 w-3.5" />
                {story.destinationName} · {story.destinationDistrict}, {story.destinationState}
              </p>
              <h1 className="mt-3 font-display text-2xl font-extrabold leading-tight sm:text-4xl">
                {story.title}
              </h1>
            </div>
          </div>

          <div className="p-6 sm:p-10">
            {/* Author & Engagement */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#123F32]/10 pb-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#123F32] font-display text-xs font-bold text-white">
                  {story.userName
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)}
                </span>
                <div>
                  <p className="text-sm font-bold text-[#123F32]">{story.userName}</p>
                  <p className="text-xs text-[#75827A]">
                    @{story.userUsername} · {new Date(story.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleLike}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold ${
                    story.viewerHasLiked
                      ? 'border-[#F49A35] bg-[#F49A35]/10 text-[#F49A35]'
                      : 'border-[#123F32]/20 text-[#123F32]'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${story.viewerHasLiked ? 'fill-[#F49A35]' : ''}`} />
                  {story.likesCount} Likes
                </button>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F5ED] px-3.5 py-1.5 text-xs font-semibold text-[#75827A]">
                  <MessageCircle className="h-3.5 w-3.5" />
                  {story.commentsCount} Comments
                </span>
              </div>
            </div>

            {/* Narrative */}
            <div className="mt-6 space-y-4 text-base leading-relaxed text-[#202A27]/90">
              {story.content.split('\n\n').map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            {/* Photo Gallery */}
            {story.galleryImages.length > 1 && (
              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {story.galleryImages.map((img, i) => (
                  <img
                    key={i}
                    src={img}
                    alt={`${story.title} frame ${i + 1}`}
                    className="h-40 w-full rounded-2xl object-cover"
                  />
                ))}
              </div>
            )}

            {/* Safety Tips */}
            {story.safetyTips.length > 0 && (
              <div className="mt-8 rounded-2xl border border-[#21865B]/25 bg-[#DCE9DF]/45 p-5">
                <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#123F32]">
                  <ShieldCheck className="h-4 w-4 text-[#21865B]" />
                  Explorer Safety Tips
                </h2>
                <ul className="mt-2.5 list-disc space-y-1 pl-5 text-sm text-[#202A27]">
                  {story.safetyTips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Comments */}
            <section className="mt-10 border-t border-[#123F32]/10 pt-8">
              <h2 className="font-display text-xl font-bold text-[#123F32]">
                Discussion ({story.comments?.length ?? 0})
              </h2>

              <form onSubmit={handleAddComment} className="mt-4 flex gap-2">
                <input
                  type="text"
                  required
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={user ? 'Ask a route question or share encouragement...' : 'Sign in to comment...'}
                  className="flex-1 rounded-full border border-[#123F32]/20 bg-[#F7F5ED]/60 px-4 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-[#123F32] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#092C25]"
                >
                  {submitting ? 'Posting...' : 'Comment'}
                </button>
              </form>

              <div className="mt-6 space-y-3">
                {(story.comments ?? []).map((c) => (
                  <div key={c.id} className="rounded-2xl bg-[#F7F5ED]/70 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#123F32]">{c.userName}</span>
                      <span className="text-[#75827A]">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#202A27]">{c.content}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </article>

        {/* Related Destination */}
        {relatedDest && (
          <section className="mt-10">
            <h2 className="mb-4 font-display text-xl font-bold text-[#123F32]">
              Featured Destination in This Story
            </h2>
            <div className="max-w-sm">
              <DestinationCard destination={relatedDest} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
