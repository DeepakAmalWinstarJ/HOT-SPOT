import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  CheckCheck,
  CloudOff,
  Edit3,
  ExternalLink,
  MapPin,
  Share2,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { OFFLINE_TRIPS_KEY, type OfflineTripSnapshot } from '@/pages/TripPlannerPage';
import type { NotificationItem, Review, TripPlan } from '@shared/types';
import { api, type DashboardPayload } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { UserShell } from '@/pages/user/UserShell';
import { EmptyState, Modal } from '@/components/ui/CommonUI';
import { RiskBadge } from '@/components/ui/RiskBadge';

const INTEREST_CHOICES = [
  'Waterfalls',
  'Mountains',
  'Viewpoints',
  'Lakes',
  'Forests',
  'Beaches',
  'Trekking',
  'Camping',
  'Historical Places',
  'Nature Trails',
];

export const MyProfilePage: React.FC = () => {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [location, setLocation] = useState(user?.location ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [interests, setInterests] = useState<string[]>(user?.interests ?? []);
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [counts, setCounts] = useState<DashboardPayload['counts'] | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void api.getDashboard().then((d) => setCounts(d.counts)).catch(() => null);
  }, []);

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await api.uploadImage(file);
      setAvatarUrl(url);
      showToast('Profile photo uploaded. Save profile to apply.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({
        fullName,
        location,
        bio,
        interests,
        avatarUrl: avatarUrl || null,
      });
      setUser(res.user);
      showToast('Explorer profile updated!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <UserShell title="My Explorer Profile" subtitle="Manage your public bio, home location, and terrain interests.">
      <div className="grid gap-6 md:grid-cols-3">
        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow text-center">
          <div className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#123F32] font-display text-2xl font-extrabold text-white">
            {avatarUrl ? (
              <img src={avatarUrl} alt={user?.fullName} className="h-full w-full object-cover" />
            ) : (
              user?.fullName
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
            )}
          </div>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#123F32]/20 px-3 py-1 text-xs font-semibold text-[#123F32] hover:bg-[#F7F5ED]">
            <Upload className="h-3.5 w-3.5" />
            Change Photo
            <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
          </label>

          <h2 className="mt-4 font-display text-xl font-bold text-[#123F32]">{user?.fullName}</h2>
          <p className="text-xs text-[#75827A]">@{user?.username}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#21865B]">
            <MapPin className="h-3.5 w-3.5" />
            {location || 'Location not set'}
          </p>

          {counts && (
            <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[#123F32]/10 pt-4 text-center">
              <div>
                <p className="font-display text-lg font-extrabold text-[#123F32]">{counts.savedDestinations}</p>
                <p className="text-[10px] text-[#75827A]">Saved</p>
              </div>
              <div>
                <p className="font-display text-lg font-extrabold text-[#123F32]">{counts.myReviews}</p>
                <p className="text-[10px] text-[#75827A]">Reviews</p>
              </div>
              <div>
                <p className="font-display text-lg font-extrabold text-[#123F32]">{counts.myContributions}</p>
                <p className="text-[10px] text-[#75827A]">Spots</p>
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSave}
          className="md:col-span-2 rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Home Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Explorer Biography</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Travel Interests</label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {INTEREST_CHOICES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleInterest(item)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    interests.includes(item)
                      ? 'bg-[#123F32] text-white'
                      : 'bg-[#F7F5ED] text-[#202A27] hover:bg-[#DCE9DF]'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#123F32] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#092C25]"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </UserShell>
  );
};

export const MyReviewsPage: React.FC = () => {
  const { showToast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Review | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const dash = await api.getDashboard();
      setReviews(dash.myReviews);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async (id: number) => {
    await api.deleteReview(id);
    setReviews((prev) => prev.filter((r) => r.id !== id));
    showToast('Review deleted.', 'info');
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await api.updateReview(editing.id, {
      rating: editing.rating,
      title: editing.title,
      comment: editing.comment,
    });
    setEditing(null);
    showToast('Review updated.', 'success');
    await load();
  };

  return (
    <UserShell title="My Reviews" subtitle="Your ratings and field insights shared across hidden destinations.">
      {loading ? (
        <p className="text-sm text-[#75827A]">Loading your reviews...</p>
      ) : reviews.length === 0 ? (
        <EmptyState
          title="No reviews written yet"
          description="Visit any hidden destination page and share practical trail notes to help fellow travellers."
          actionLabel="Browse Destinations"
          actionTo="/explore"
        />
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="rounded-2xl border border-[#123F32]/10 bg-white p-5 editorial-shadow"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  to={`/destinations/${rev.destinationSlug}`}
                  className="font-display text-lg font-bold text-[#123F32] hover:text-[#21865B]"
                >
                  {rev.destinationName}
                </Link>
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < rev.rating ? 'fill-[#F49A35] text-[#F49A35]' : 'text-[#75827A]/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <h3 className="mt-2 font-semibold text-sm text-[#202A27]">{rev.title}</h3>
              <p className="mt-1 text-sm text-[#75827A]">{rev.comment}</p>
              <div className="mt-4 flex items-center justify-between border-t border-[#123F32]/10 pt-3 text-xs">
                <span className="text-[#75827A]">
                  {new Date(rev.createdAt).toLocaleDateString()} · {rev.helpfulCount} helpful votes
                </span>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setEditing(rev)}
                    className="inline-flex items-center gap-1 font-semibold text-[#103B54]"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(rev.id)}
                    className="inline-flex items-center gap-1 font-semibold text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Review">
        {editing && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setEditing({ ...editing, rating: n })}
                >
                  <Star
                    className={`h-5 w-5 ${
                      n <= editing.rating ? 'fill-[#F49A35] text-[#F49A35]' : 'text-[#75827A]/35'
                    }`}
                  />
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              required
              value={editing.comment}
              onChange={(e) => setEditing({ ...editing, comment: e.target.value })}
              className="w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-full border border-[#123F32]/20 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white"
              >
                Update Review
              </button>
            </div>
          </form>
        )}
      </Modal>
    </UserShell>
  );
};

export const MyTripPlansPage: React.FC = () => {
  const { showToast } = useToast();
  const [trips, setTrips] = useState<TripPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineSnapshots, setOfflineSnapshots] = useState<OfflineTripSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_TRIPS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getTrips();
      setTrips(res.trips);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async (id: number) => {
    await api.deleteTrip(id);
    setTrips((prev) => prev.filter((t) => t.id !== id));
    showToast('Trip plan deleted.', 'info');
  };

  const handleSaveOffline = (trip: TripPlan) => {
    try {
      const snapshot: OfflineTripSnapshot = {
        localId: `trip-${trip.id}-${Date.now()}`,
        syncedAt: new Date().toISOString(),
        title: trip.title,
        startingLocation: trip.startingLocation,
        travelDate: trip.travelDate,
        travellersCount: trip.travellersCount,
        durationDays: trip.durationDays,
        travelMode: trip.travelMode || 'DRIVE',
        safetySummary: trip.safetySummary,
        estimatedTotalBudgetInr: 0,
        itinerary: trip.itinerary,
        checklist: [],
      };
      const next = [snapshot, ...offlineSnapshots.filter((x) => x.title !== trip.title)].slice(0, 12);
      localStorage.setItem(OFFLINE_TRIPS_KEY, JSON.stringify(next));
      setOfflineSnapshots(next);
      showToast('Offline trip snapshot stored locally for low-network travel.', 'success');
    } catch {
      showToast('Unable to save offline snapshot.', 'error');
    }
  };

  const handleRemoveOffline = (localId: string) => {
    const next = offlineSnapshots.filter((x) => x.localId !== localId);
    localStorage.setItem(OFFLINE_TRIPS_KEY, JSON.stringify(next));
    setOfflineSnapshots(next);
    showToast('Offline snapshot removed.', 'info');
  };

  const handleCopyShareLink = async (shareToken: string | null) => {
    if (!shareToken) {
      showToast('This trip does not have a public share token.', 'info');
      return;
    }
    const url = `${window.location.origin}/trips/shared/${shareToken}`;
    await navigator.clipboard.writeText(url);
    showToast('Read-only shareable link copied to clipboard!', 'success');
  };

  return (
    <UserShell
      title="My Trip Plans"
      subtitle="Saved weekend escapes, shareable itineraries, offline snapshots, and multi-stop circuits."
      actions={
        <div className="flex flex-wrap gap-2">
          <Link
            to="/road-trip"
            className="rounded-full border border-[#123F32]/20 bg-white px-4 py-2.5 text-xs font-semibold text-[#123F32] hover:bg-[#DCE9DF]"
          >
            Road Trip Mode
          </Link>
          <Link
            to="/planner"
            className="rounded-full bg-[#123F32] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Plan New Trip
          </Link>
        </div>
      }
    >
      {loading ? (
        <p className="text-sm text-[#75827A]">Loading saved itineraries...</p>
      ) : trips.length === 0 ? (
        <EmptyState
          title="No trip plans saved yet"
          description="Use the HotSpot Trip Planner to build a custom route within your preferred driving radius and save it here."
          actionLabel="Open Trip Planner"
          actionTo="/planner"
        />
      ) : (
        <div className="space-y-5">
          {trips.map((trip) => (
            <div
              key={trip.id}
              className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#123F32]/10 pb-4">
                <div>
                  <span className="rounded-full bg-[#DCE9DF] px-2.5 py-0.5 text-[10px] font-bold text-[#123F32]">
                    {trip.travelStyle} · {trip.durationDays}d · {trip.travelMode || 'DRIVE'}
                  </span>
                  <h2 className="mt-1.5 font-display text-xl font-bold text-[#123F32]">
                    {trip.title}
                  </h2>
                  <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#75827A]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-[#21865B]" /> {trip.travelDate}
                    </span>
                    <span>From {trip.startingLocation}</span>
                    <span className="font-semibold text-[#103B54]">
                      ~{trip.totalEstimatedDistanceKm} km total
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveOffline(trip)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#123F32]/20 px-3 py-1.5 text-xs font-semibold text-[#123F32] hover:bg-[#DCE9DF]"
                  >
                    <CloudOff className="h-3.5 w-3.5" /> Offline Snapshot
                  </button>
                  {trip.shareToken && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(trip.shareToken)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#21865B]/30 bg-[#DCE9DF]/50 px-3 py-1.5 text-xs font-semibold text-[#123F32] hover:bg-[#DCE9DF]"
                      >
                        <Share2 className="h-3.5 w-3.5" /> Copy Share Link
                      </button>
                      <Link
                        to={`/trips/shared/${trip.shareToken}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#123F32]/15 px-3 py-1.5 text-xs font-semibold text-[#103B54] hover:bg-[#F7F5ED]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Public View
                      </Link>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(trip.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {trip.itinerary.map((stop, idx) => (
                  <div key={idx} className="rounded-2xl bg-[#F7F5ED]/75 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#21865B]">{stop.timeLabel}</span>
                      {stop.riskLevel && <RiskBadge level={stop.riskLevel} />}
                    </div>
                    <p className="mt-1 font-display text-sm font-bold text-[#123F32]">
                      {stop.destinationSlug ? (
                        <Link to={`/destinations/${stop.destinationSlug}`} className="hover:underline">
                          {stop.title}
                        </Link>
                      ) : (
                        stop.title
                      )}
                    </p>
                    <p className="mt-1 text-xs text-[#75827A] line-clamp-2">{stop.notes}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {offlineSnapshots.length > 0 && (
        <div className="rounded-3xl border border-[#103B54]/15 bg-white p-6 editorial-shadow">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#123F32]/10 pb-3">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#123F32]">
              <CloudOff className="h-4 w-4 text-[#F49A35]" />
              Offline Trip Snapshots (Stored in This Browser)
            </h3>
            <span className="text-[11px] text-[#75827A]">
              Live Google Maps tiles require internet access; stop notes &amp; safety warnings work offline.
            </span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {offlineSnapshots.map((snap) => (
              <div key={snap.localId} className="rounded-2xl bg-[#F7F5ED] p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold text-[#123F32]">{snap.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#75827A]">
                      Synced: {new Date(snap.syncedAt).toLocaleString()} · {snap.itinerary.length} stops
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveOffline(snap.localId)}
                    className="rounded-lg border border-red-200 bg-white px-2 py-1 text-[10px] font-bold text-red-700"
                  >
                    Remove
                  </button>
                </div>
                <p className="mt-2 text-[#202A27]/85">{snap.safetySummary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </UserShell>
  );
};

export const NotificationsPage: React.FC = () => {
  const { refreshNotifications } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getNotifications();
      setItems(res.notifications);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const markAllRead = async () => {
    await api.markNotificationsRead();
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await refreshNotifications();
  };

  const markOneRead = async (id: number) => {
    await api.markNotificationsRead(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await refreshNotifications();
  };

  return (
    <UserShell
      title="Notifications"
      subtitle="Updates from your reviews, hidden-spot verifications, and community stories."
      actions={
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#123F32]/20 bg-white px-4 py-2 text-xs font-semibold text-[#123F32] hover:bg-[#DCE9DF]/40"
        >
          <CheckCheck className="h-4 w-4 text-[#21865B]" />
          Mark All as Read
        </button>
      }
    >
      {loading ? (
        <p className="text-sm text-[#75827A]">Loading notifications...</p>
      ) : items.length === 0 ? (
        <EmptyState
          title="All caught up"
          description="Notifications appear here when you submit a spot, publish a review, or receive replies on your travel stories."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.isRead && markOneRead(n.id)}
              className={`flex items-start justify-between gap-4 rounded-2xl border p-4 transition ${
                n.isRead
                  ? 'border-[#123F32]/10 bg-white'
                  : 'border-[#21865B]/35 bg-[#DCE9DF]/35'
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    n.isRead ? 'bg-[#F7F5ED] text-[#75827A]' : 'bg-[#21865B] text-white'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-[#123F32]">{n.title}</h3>
                    {!n.isRead && (
                      <span className="h-2 w-2 rounded-full bg-[#F49A35]" aria-label="Unread" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#202A27]/85">{n.message}</p>
                  <p className="mt-1 text-[11px] text-[#75827A]">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>

              {n.linkUrl && (
                <Link
                  to={n.linkUrl}
                  className="shrink-0 rounded-full border border-[#123F32]/15 bg-white px-3 py-1 text-xs font-semibold text-[#123F32] hover:bg-[#F7F5ED]"
                >
                  Open
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </UserShell>
  );
};

export const AccountSettingsPage: React.FC = () => {
  const { user, setUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  const [notifyReviews, setNotifyReviews] = useState(Boolean(user?.notifyReviews));
  const [notifySubmissions, setNotifySubmissions] = useState(Boolean(user?.notifySubmissions));
  const [notifyCommunity, setNotifyCommunity] = useState(Boolean(user?.notifyCommunity));
  const [notifyTrips, setNotifyTrips] = useState(Boolean(user?.notifyTrips));
  const [profilePublic, setProfilePublic] = useState(Boolean(user?.profilePublic));
  const [showSavedPublicly, setShowSavedPublicly] = useState(Boolean(user?.showSavedPublicly));

  const savePreferences = async () => {
    const res = await api.updateProfile({
      notifyReviews,
      notifySubmissions,
      notifyCommunity,
      notifyTrips,
      profilePublic,
      showSavedPublicly,
    });
    setUser(res.user);
    showToast('Preferences saved.', 'success');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      showToast(res.message, 'success');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update password.', 'error');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.deleteAccount(deletePassword);
      await logout();
      showToast('Account removed.', 'info');
      navigate('/');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete account.', 'error');
    }
  };

  return (
    <UserShell title="Account Settings" subtitle="Manage security, notifications, and privacy controls.">
      <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow space-y-5">
        <h2 className="font-display text-lg font-bold text-[#123F32]">Notification &amp; Privacy Preferences</h2>
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          {[
            { label: 'Review status updates', val: notifyReviews, set: setNotifyReviews },
            { label: 'Destination submission alerts', val: notifySubmissions, set: setNotifySubmissions },
            { label: 'Community story comments', val: notifyCommunity, set: setNotifyCommunity },
            { label: 'Saved trip updates', val: notifyTrips, set: setNotifyTrips },
            { label: 'Public explorer profile', val: profilePublic, set: setProfilePublic },
            { label: 'Show saved wishlist publicly', val: showSavedPublicly, set: setShowSavedPublicly },
          ].map((pref) => (
            <label
              key={pref.label}
              className="flex items-center justify-between rounded-xl border border-[#123F32]/10 bg-[#F7F5ED]/60 px-4 py-3 cursor-pointer"
            >
              <span className="text-xs font-semibold text-[#123F32]">{pref.label}</span>
              <input
                type="checkbox"
                checked={pref.val}
                onChange={(e) => pref.set(e.target.checked)}
                className="h-4 w-4 rounded text-[#21865B]"
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={savePreferences}
          className="rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white"
        >
          Save Preferences
        </button>
      </div>

      <form
        onSubmit={handleChangePassword}
        className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow space-y-4"
      >
        <h2 className="font-display text-lg font-bold text-[#123F32]">Change Password</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="rounded-xl border border-[#123F32]/20 px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (8+ chars)"
            className="rounded-xl border border-[#123F32]/20 px-3.5 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-full bg-[#21865B] px-5 py-2 text-xs font-semibold text-white"
        >
          Update Password
        </button>
      </form>

      <div className="rounded-3xl border border-red-200 bg-red-50/50 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-red-900">Session &amp; Account</h2>
            <p className="text-xs text-red-800">Signed in as {user?.email}</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="rounded-full border border-[#123F32] bg-white px-5 py-2 text-xs font-semibold text-[#123F32]"
          >
            Sign Out
          </button>
        </div>

        <form onSubmit={handleDeleteAccount} className="flex flex-wrap items-center gap-2 pt-3 border-t border-red-200">
          <input
            type="password"
            required
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Confirm password to permanently delete account"
            className="flex-1 min-w-[220px] rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-full bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
          >
            Delete Account
          </button>
        </form>
      </div>
    </UserShell>
  );
};
