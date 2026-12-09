import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  CheckSquare,
  Compass,
  FileText,
  Globe2,
  MapPin,
  MessageSquare,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { AdminOverviewStats } from '@shared/types';
import { api } from '@/lib/api';
import { AdminShell } from '@/pages/admin/AdminShell';
import { LoadingScreen } from '@/components/layout/ProtectedRoute';

export const AdminDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void api
      .adminOverview()
      .then((r) => setStats(r.overview))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !stats) {
    return (
      <AdminShell title="Admin Overview" subtitle="Loading platform telemetry...">
        <LoadingScreen message="Loading platform analytics..." />
      </AdminShell>
    );
  }

  const cards = [
    { label: 'Total Explorers', value: stats.totalUsers, icon: Users, to: '/admin/users' },
    { label: 'Verified Spots', value: stats.verifiedDestinations, icon: MapPin, to: '/admin/destinations' },
    {
      label: 'Pending Verification',
      value: stats.pendingSubmissions,
      icon: CheckSquare,
      to: '/admin/submissions',
      highlight: stats.pendingSubmissions > 0,
    },
    {
      label: 'Open Safety Reports',
      value: stats.openSafetyReports,
      icon: ShieldAlert,
      to: '/admin/reviews',
      highlight: stats.openSafetyReports > 0,
    },
    { label: 'Total Reviews', value: stats.totalReviews, icon: MessageSquare, to: '/admin/reviews' },
    { label: 'Travel Stories', value: stats.totalStories, icon: FileText, to: '/community' },
  ];

  const maxCat = Math.max(1, ...stats.categoryDistribution.map((c) => c.count));

  return (
    <AdminShell
      title="HotSpot 2.0 Control Center"
      subtitle="Live SQLite metrics across India coverage, submissions, safety observations, and Google Maps telemetry."
      actions={
        <Link
          to="/admin/submissions"
          className="rounded-full bg-[#F49A35] px-5 py-2 text-xs font-semibold text-white hover:bg-[#e18824]"
        >
          Review Queue ({stats.pendingSubmissions})
        </Link>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className={`rounded-2xl border p-4 editorial-shadow transition hover:-translate-y-0.5 ${
                c.highlight
                  ? 'border-[#F49A35] bg-[#FFF9ED]'
                  : 'border-[#123F32]/10 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon className={`h-5 w-5 ${c.highlight ? 'text-[#F49A35]' : 'text-[#21865B]'}`} />
                <span className="font-display text-2xl font-extrabold text-[#123F32]">
                  {c.value}
                </span>
              </div>
              <p className="mt-2 text-xs font-semibold text-[#75827A]">{c.label}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
          <h2 className="font-display text-base font-bold text-[#123F32]">
            Destinations by Category ({stats.communityContributions} community-contributed)
          </h2>
          <div className="mt-4 space-y-2.5">
            {stats.categoryDistribution.map((cat) => (
              <div key={cat.slug} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#202A27]">{cat.name}</span>
                  <span className="font-bold text-[#123F32]">{cat.count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#F7F5ED]">
                  <div
                    className="h-full rounded-full bg-[#21865B]"
                    style={{ width: `${(cat.count / maxCat) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#123F32]">
              <Globe2 className="h-4 w-4 text-[#21865B]" /> India State Distribution
            </h2>
            <div className="mt-3 space-y-2">
              {stats.stateDistribution.map((s) => (
                <div
                  key={s.state}
                  className="flex items-center justify-between rounded-xl bg-[#F7F5ED]/75 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-[#123F32]">{s.state}</span>
                  <span className="font-bold text-[#21865B]">{s.count} spots</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#123F32]">
              <Activity className="h-4 w-4 text-[#103B54]" /> Recent Activity
            </h2>
            <div className="mt-4 space-y-3">
              {stats.recentActivity.map((act) => (
                <div key={act.id} className="flex items-start gap-2.5 rounded-xl bg-[#F7F5ED]/75 p-3 text-xs">
                  <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#21865B]" />
                  <div>
                    <p className="font-medium text-[#202A27]">{act.summary}</p>
                    <p className="text-[11px] text-[#75827A]">
                      {new Date(act.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
};
