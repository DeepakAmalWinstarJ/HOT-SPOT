import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, MapPin, ArrowUpRight } from 'lucide-react';
import type { TravelStory } from '@shared/types';
import { DestinationImage } from '@/components/ui/DestinationImage';

export const StoryCard: React.FC<{
  story: TravelStory;
  onLikeToggle?: (storyId: number) => void;
}> = ({ story, onLikeToggle }) => {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#123F32]/10 bg-white editorial-shadow transition hover:-translate-y-0.5">
      <Link to={`/community/${story.slug}`} className="relative block h-52 overflow-hidden">
        <DestinationImage
          src={story.coverImage}
          alt={story.title}
          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#092C25]/80 px-2.5 py-1 text-[11px] font-medium text-[#F7F5ED] backdrop-blur-xs">
          <MapPin className="h-3 w-3 text-[#F49A35]" />
          {story.destinationDistrict}, {story.destinationState}
        </span>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DCE9DF] font-display text-xs font-bold text-[#123F32]">
              {story.userAvatar ? (
                <img
                  src={story.userAvatar}
                  alt={story.userName}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                story.userName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#202A27]">{story.userName}</p>
              <p className="truncate text-[11px] text-[#75827A]">{story.destinationName}</p>
            </div>
          </div>

          <Link to={`/community/${story.slug}`}>
            <h3 className="mt-3 font-display text-lg font-bold leading-snug text-[#123F32] transition group-hover:text-[#21865B]">
              {story.title}
            </h3>
          </Link>

          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#75827A]">
            {story.excerpt}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#123F32]/10 pt-3.5 text-xs">
          <div className="flex items-center gap-3.5 text-[#75827A]">
            <button
              type="button"
              onClick={() => onLikeToggle?.(story.id)}
              className={`inline-flex items-center gap-1 font-medium transition ${
                story.viewerHasLiked ? 'text-[#F49A35]' : 'hover:text-[#123F32]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${story.viewerHasLiked ? 'fill-[#F49A35]' : ''}`} />
              {story.likesCount}
            </button>
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3.5 w-3.5" />
              {story.commentsCount}
            </span>
          </div>

          <Link
            to={`/community/${story.slug}`}
            className="inline-flex items-center gap-1 font-semibold text-[#123F32] hover:text-[#21865B]"
          >
            Read Story
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
};
