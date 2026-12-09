import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Compass, Heart, MapPin, MessageSquare, Plus } from 'lucide-react';
import { api, type DashboardPayload } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { UserShell } from '@/pages/user/UserShell';
import { DestinationCard } from '@/components/cards/DestinationCard';
import { LoadingScreen } from '@/components/layout/ProtectedRoute';

export const UserDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void api
      .getDashboard()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <UserShell title="Welcome back, explorer." subtitle="Loading your personalised travel hub...">
        <LoadingScreen message="Gathering saved places and trail picks..." />
      </UserShell>
    );
  }

  const statCards = [
    { label: 'Saved Destinations', count: data.counts.savedDestinations, icon: Heart, to: '/saved' },
    { label: 'My Reviews', count: data.counts.myReviews, icon: MessageSquare, to: '/my-reviews' },
    { label: 'My Contributions', count: data.counts.myContributions, icon: Compass, to: '/contributions' },
    { label: 'My Planned Trips', count: data.counts.myTripPlans, icon: Calendar, to: '/my-trips' },
  ];

  return (
    <UserShell
      title={`Welcome back, explorer.`}
      subtitle={`Signed in as ${user?.fullName} · Hub: ${user?.location || 'Coimbatore, Tamil Nadu'}`}
      actions={
        <Link
          to="/contributions"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#123F32] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#092C25]"
        >
          <Plus className="h-3.5 w-3.5" />
          Suggest a Destination
        </Link>
      }
    >
      {/* Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="rounded-2xl border border-[#123F32]/10 bg-white p-5 editorial-shadow transition hover:-translate-y-0.5 hover:border-[#21865B]/40"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCE9DF] text-[#123F32]">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-display text-3xl font-extrabold text-[#123F32]">
                  {c.count}
                </span>
              </div>
              <p className="mt-3 text-xs font-semibold text-[#75827A]">{c.label}</p>
            </Link>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Explore Nearby', to: '/explore?sort=nearest', icon: MapPin, color: 'bg-[#123F32] text-white' },
          { label: 'Plan a Trip', to: '/planner', icon: Calendar, color: 'bg-[#21865B] text-white' },
          { label: 'View Saved Places', to: '/saved', icon: Heart, color: 'bg-white text-[#123F32] border border-[#123F32]/20' },
          { label: 'Suggest a Destination', to: '/contributions', icon: Compass, color: 'bg-[#F49A35] text-white' },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link
              key={q.label}
              to={q.to}
              className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold transition hover:opacity-95 ${q.color}`}
            >
              <Icon className="h-4 w-4" />
              {q.label}
            </Link>
          );
        })}
      </div>

      {/* Personalized Recommendations */}
      <section className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#123F32]">
              Recommended for Your Interests
            </h2>
            <p className="text-xs text-[#75827A]">
              Curated around {user?.interests.length ? user.interests.join(', ') : 'waterfalls & viewpoints'}
            </p>
          </div>
          <Link to="/explore" className="text-xs font-semibold text-[#21865B] hover:underline">
            Explore All →
          </Link>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {data.recommendations.map((d) => (
            <DestinationCard key={d.id} destination={d} />
          ))}
        </div>
      </section>

      {/* Recently Viewed Destinations */}
      {data.recentlyViewed.length > 0 && (
        <section className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
          <h2 className="font-display text-lg font-bold text-[#123F32]">Recently Viewed Spots</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            {data.recentlyViewed.map((d) => (
              <DestinationCard key={d.id} destination={d} />
            ))}
          </div>
        </section>
      )}
    </UserShell>
  );
};
