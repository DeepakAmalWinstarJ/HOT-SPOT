import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { useLocationContext } from '@/context/LocationContext';
import type { GooglePlaceLiveResult } from '@shared/types';

interface GooglePlacesSearchProps {
  onSelectPlace?: (place: GooglePlaceLiveResult) => void;
  onTextSearch?: (query: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * Debounced Google Places Autocomplete + Text Search bar.
 * Minimizes API calls via 350ms debouncing and clean fallback to HotSpot search.
 */
export const GooglePlacesSearch: React.FC<GooglePlacesSearchProps> = ({
  onSelectPlace,
  onTextSearch,
  placeholder = 'Search places, waterfalls, restaurants, hospitals via Google Places...',
  className = '',
}) => {
  const { location } = useLocationContext();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<
    Array<{ placeId: string; text: string; secondaryText: string }>
  >([]);
  const [placesConfigured, setPlacesConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.autocompletePlaces(q, location.lat, location.lng);
        setPlacesConfigured(res.configured);
        setSuggestions(res.suggestions);
        if (res.suggestions.length > 0) setOpen(true);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [query, location.lat, location.lng]);

  const handlePickSuggestion = async (placeId: string, label: string) => {
    setQuery(label);
    setOpen(false);
    try {
      const res = await api.getPlaceDetails(placeId);
      if (res.place) {
        onSelectPlace?.(res.place);
      } else {
        onTextSearch?.(label);
      }
    } catch {
      onTextSearch?.(label);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    if (query.trim()) onTextSearch?.(query.trim());
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <form onSubmit={handleSubmit} className="relative">
        <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#75827A]" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length >= 2) setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full rounded-full border border-[#123F32]/18 bg-white py-2.5 pl-10 pr-24 text-xs font-medium text-[#202A27] focus:border-[#21865B] focus:outline-none"
        />
        <div className="absolute right-1.5 top-1.5 flex items-center gap-1.5">
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#21865B]" />}
          <button
            type="submit"
            className="rounded-full bg-[#123F32] px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-[#092C25]"
          >
            Search
          </button>
        </div>
      </form>

      {open && (suggestions.length > 0 || placesConfigured === false) && (
        <div className="absolute left-0 right-0 z-50 mt-2 rounded-2xl border border-[#123F32]/15 bg-white p-2 shadow-xl">
          {placesConfigured === false ? (
            <p className="px-3 py-2 text-[11px] text-[#75827A]">
              Live Google Places autocomplete activates once{' '}
              <code className="font-mono font-semibold text-[#123F32]">GOOGLE_MAPS_SERVER_KEY</code>{' '}
              is configured. Press Search to search HotSpot&apos;s curated database directly.
            </p>
          ) : (
            suggestions.map((s) => (
              <button
                key={s.placeId}
                type="button"
                onClick={() => handlePickSuggestion(s.placeId, s.text)}
                className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-[#F7F5ED]"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4285F4]" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#123F32]">{s.text}</p>
                  {s.secondaryText && (
                    <p className="truncate text-[11px] text-[#75827A]">{s.secondaryText}</p>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};
