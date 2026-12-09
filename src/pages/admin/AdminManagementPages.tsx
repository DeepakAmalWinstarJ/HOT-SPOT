import React, { useEffect, useState } from 'react';
import { Activity, Search, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  AdminOverviewStats,
  Category,
  Review,
  SafetyObservationReport,
  User,
} from '@shared/types';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { AdminShell } from '@/pages/admin/AdminShell';
import { DestinationImage } from '@/components/ui/DestinationImage';

export const AdminUsersPage: React.FC = () => {
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [q, setQ] = useState('');

  const load = async () => {
    const res = await api.adminUsers();
    setUsers(res.users);
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleStatus = async (u: User) => {
    try {
      const next = u.status === 'active' ? 'suspended' : 'active';
      const res = await api.adminUpdateUser(u.id, { status: next });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? res.user : x)));
      showToast(`${u.fullName} is now ${next}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const changeRole = async (u: User, role: 'user' | 'admin') => {
    try {
      const res = await api.adminUpdateUser(u.id, { role });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? res.user : x)));
      showToast(`Updated role for ${u.fullName} to ${role}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Role change failed.', 'error');
    }
  };

  const filtered = users.filter((u) =>
    `${u.fullName} ${u.email} ${u.username}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <AdminShell title="User Management" subtitle="Search explorers, manage account status, and adjust permissions.">
      <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#75827A]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, username, or email..."
            className="w-full rounded-full border border-[#123F32]/15 bg-[#F7F5ED]/60 py-2 pl-9 pr-4 text-xs"
          />
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#123F32]/10 bg-[#F7F5ED] text-[11px] uppercase text-[#75827A]">
              <tr>
                <th className="px-4 py-3">Explorer</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#123F32]/10">
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#123F32]">{u.fullName}</p>
                    <p className="text-[11px] text-[#75827A]">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">{u.location}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Role for ${u.fullName}`}
                      value={u.role}
                      onChange={(e) => changeRole(u, e.target.value as 'user' | 'admin')}
                      className="rounded-lg border border-[#123F32]/15 bg-[#F7F5ED] px-2 py-1 text-xs font-semibold"
                    >
                      <option value="user">Explorer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        u.status === 'active'
                          ? 'bg-[#DCE9DF] text-[#123F32]'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className="rounded-full border border-[#123F32]/20 px-3 py-1 text-[11px] font-semibold text-[#123F32] hover:bg-[#F7F5ED]"
                    >
                      {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
};

export const AdminReviewsPage: React.FC = () => {
  const { showToast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [safetyReports, setSafetyReports] = useState<SafetyObservationReport[]>([]);
  const [noteMap, setNoteMap] = useState<Record<number, string>>({});

  const load = async () => {
    const [rRes, sRes] = await Promise.all([api.adminReviews(), api.adminSafetyReports()]);
    setReviews(rRes.reviews);
    setSafetyReports(sRes.reports);
  };

  useEffect(() => {
    void load();
  }, []);

  const moderate = async (id: number, status: 'published' | 'hidden') => {
    await api.adminModerateReview(id, status);
    showToast(`Review marked ${status}.`, 'success');
    await load();
  };

  const resolveReport = async (id: number, status: 'reviewed' | 'resolved') => {
    await api.adminResolveSafetyReport(id, status, noteMap[id] || '');
    showToast(`Safety report marked ${status}.`, 'success');
    await load();
  };

  return (
    <AdminShell
      title="Safety Reports & Review Moderation"
      subtitle="Investigate hazard alerts, road closures, suggested corrections, and flagged community reviews."
    >
      {/* Safety Observation Reports Queue */}
      <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#123F32]">
          <ShieldAlert className="h-4 w-4 text-[#F49A35]" />
          Safety Observation &amp; Correction Reports ({safetyReports.length})
        </h2>
        {safetyReports.length === 0 ? (
          <p className="mt-2 text-xs text-[#75827A]">No safety observation reports recorded yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {safetyReports.map((rep) => (
              <div
                key={rep.id}
                className={`rounded-2xl border p-4 text-xs ${
                  rep.status === 'open'
                    ? 'border-[#F49A35]/40 bg-[#FFF9ED]'
                    : 'border-[#123F32]/10 bg-[#F7F5ED]/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#123F32]">{rep.destinationName}</span>
                    <span className="mx-2 text-[#75827A]">
                      {rep.reportType.replace('_', ' ')} · by {rep.reporterName}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        rep.status === 'resolved'
                          ? 'bg-[#DCE9DF] text-[#123F32]'
                          : rep.status === 'reviewed'
                            ? 'bg-blue-100 text-blue-900'
                            : 'bg-amber-200 text-amber-950'
                      }`}
                    >
                      {rep.status}
                    </span>
                  </div>
                  {rep.status !== 'resolved' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Admin note..."
                        value={noteMap[rep.id] ?? ''}
                        onChange={(e) =>
                          setNoteMap((prev) => ({ ...prev, [rep.id]: e.target.value }))
                        }
                        className="rounded-lg border border-[#123F32]/20 bg-white px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => resolveReport(rep.id, 'reviewed')}
                        className="rounded-full border border-[#103B54]/25 bg-white px-3 py-1 font-semibold text-[#103B54]"
                      >
                        Mark Reviewed
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveReport(rep.id, 'resolved')}
                        className="rounded-full bg-[#21865B] px-3 py-1 font-semibold text-white"
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
                <p className="mt-2 text-[#202A27]">{rep.details}</p>
                {rep.adminNote && (
                  <p className="mt-1 text-[11px] font-semibold text-[#103B54]">
                    Admin note: {rep.adminNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Community Reviews */}
      <div className="space-y-3">
        {reviews.map((r) => (
          <div
            key={r.id}
            className={`rounded-2xl border p-5 editorial-shadow ${
              r.status === 'reported'
                ? 'border-red-300 bg-red-50/50'
                : 'border-[#123F32]/10 bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-[#123F32]">{r.destinationName}</span>
                <span className="mx-2 text-xs text-[#75827A]">by {r.userName}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    r.status === 'reported'
                      ? 'bg-red-100 text-red-800'
                      : r.status === 'hidden'
                        ? 'bg-gray-200 text-gray-800'
                        : 'bg-[#DCE9DF] text-[#123F32]'
                  }`}
                >
                  {r.status}
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => moderate(r.id, 'published')}
                  className="rounded-full bg-[#21865B] px-3.5 py-1 text-xs font-semibold text-white"
                >
                  Approve / Publish
                </button>
                <button
                  type="button"
                  onClick={() => moderate(r.id, 'hidden')}
                  className="rounded-full border border-red-300 bg-white px-3.5 py-1 text-xs font-semibold text-red-700"
                >
                  Hide Review
                </button>
              </div>
            </div>
            <h3 className="mt-2 font-bold text-sm text-[#123F32]">{r.title}</h3>
            <p className="mt-1 text-xs text-[#202A27]/85">{r.comment}</p>
            {r.reportReason && (
              <p className="mt-2 text-xs font-semibold text-red-800">
                Report reason: {r.reportReason}
              </p>
            )}
          </div>
        ))}
      </div>
    </AdminShell>
  );
};

export const AdminCategoriesPage: React.FC = () => {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const load = async () => {
    const res = await api.getCategories();
    setCategories(res.categories);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminCreateCategory({ name, description });
      setName('');
      setDescription('');
      showToast('Category added.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add category.', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.adminDeleteCategory(id);
      showToast('Category deleted.', 'info');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Category in use.', 'error');
    }
  };

  return (
    <AdminShell title="Category Management" subtitle="Organize landscape categories used across search and discovery.">
      <form
        onSubmit={handleCreate}
        className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow grid gap-3 sm:grid-cols-12 items-end"
      >
        <div className="sm:col-span-4">
          <label className="text-xs font-semibold text-[#123F32]">New Category Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Caves & Canyons"
            className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-xs"
          />
        </div>
        <div className="sm:col-span-6">
          <label className="text-xs font-semibold text-[#123F32]">Description</label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short editorial description..."
            className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-xs"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full rounded-full bg-[#123F32] py-2.5 text-xs font-semibold text-white"
          >
            Add
          </button>
        </div>
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        {categories.map((c) => (
          <div
            key={c.id}
            className="flex items-center justify-between gap-4 rounded-2xl border border-[#123F32]/10 bg-white p-4 editorial-shadow"
          >
            <div className="flex items-center gap-3">
              <div className="h-12 w-16 shrink-0 overflow-hidden rounded-xl">
                <DestinationImage src={c.coverImage} alt={c.name} />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#123F32]">{c.name}</h3>
                <p className="text-[11px] text-[#75827A]">
                  {c.destinationCount ?? 0} spots · {c.slug}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleDelete(c.id)}
              aria-label={`Delete ${c.name}`}
              className="rounded-lg border border-red-200 p-2 text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AdminShell>
  );
};

export const AdminAnalyticsPage: React.FC = () => {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);

  useEffect(() => {
    void api.adminOverview().then((r) => setStats(r.overview)).catch(() => null);
  }, []);

  if (!stats) {
    return (
      <AdminShell title="Reports & Analytics" subtitle="Loading analytics...">
        <p className="text-sm text-[#75827A]">Aggregating database statistics...</p>
      </AdminShell>
    );
  }

  const maxDist = Math.max(1, ...stats.districtDistribution.map((d) => d.count));
  const maxCat = Math.max(1, ...stats.categoryDistribution.map((c) => c.count));

  return (
    <AdminShell
      title="Reports & Analytics"
      subtitle="Distribution charts derived strictly from live SQLite records."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
          <h2 className="font-display text-base font-bold text-[#123F32]">
            Destination Density by District
          </h2>
          <div className="mt-4 space-y-3">
            {stats.districtDistribution.map((d) => (
              <div key={`${d.state}-${d.district}`} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[#202A27]">
                    {d.district}, {d.state}
                  </span>
                  <span className="font-bold text-[#103B54]">{d.count}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#F7F5ED]">
                  <div
                    className="h-full rounded-full bg-[#103B54]"
                    style={{ width: `${(d.count / maxDist) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
          <h2 className="font-display text-base font-bold text-[#123F32]">
            Category Breakdown
          </h2>
          <div className="mt-4 space-y-3">
            {stats.categoryDistribution.map((c) => (
              <div key={c.slug} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[#202A27]">{c.name}</span>
                  <span className="font-bold text-[#21865B]">{c.count}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#F7F5ED]">
                  <div
                    className="h-full rounded-full bg-[#21865B]"
                    style={{ width: `${(c.count / maxCat) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
          <h2 className="font-display text-base font-bold text-[#123F32]">
            India Coverage by State
          </h2>
          <div className="mt-4 space-y-2.5">
            {stats.stateDistribution.map((s) => (
              <div key={s.state} className="flex items-center justify-between rounded-xl bg-[#F7F5ED]/75 px-3.5 py-2 text-xs">
                <span className="font-semibold text-[#123F32]">{s.state}</span>
                <span className="font-bold text-[#21865B]">{s.count} destinations</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#123F32]">
            <Activity className="h-4 w-4 text-[#103B54]" /> Google Maps / API Usage Telemetry
          </h2>
          {stats.apiUsageSummary.length === 0 ? (
            <p className="mt-3 text-xs text-[#75827A]">
              No live Google Places / Routes API calls logged yet.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {stats.apiUsageSummary.map((row) => (
                <div
                  key={row.service}
                  className="flex items-center justify-between rounded-xl bg-[#F7F5ED]/75 px-3.5 py-2 text-xs"
                >
                  <span className="font-bold text-[#123F32]">{row.service}</span>
                  <span className="text-[#75827A]">
                    {row.totalCalls} calls · {row.errorCalls} err · {row.avgLatencyMs} ms avg
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow grid gap-4 sm:grid-cols-4 text-center">
        <div>
          <ShieldCheck className="mx-auto h-6 w-6 text-[#21865B]" />
          <p className="mt-2 font-display text-2xl font-extrabold text-[#123F32]">{stats.activeUsers}</p>
          <p className="text-xs text-[#75827A]">Active Accounts</p>
        </div>
        <div>
          <p className="mt-8 font-display text-2xl font-extrabold text-[#123F32]">{stats.verifiedDestinations}</p>
          <p className="text-xs text-[#75827A]">Verified Spots</p>
        </div>
        <div>
          <p className="mt-8 font-display text-2xl font-extrabold text-[#F49A35]">{stats.openSafetyReports}</p>
          <p className="text-xs text-[#75827A]">Open Safety Reports</p>
        </div>
        <div>
          <p className="mt-8 font-display text-2xl font-extrabold text-[#123F32]">{stats.totalStories}</p>
          <p className="text-xs text-[#75827A]">Community Stories</p>
        </div>
      </div>
    </AdminShell>
  );
};
