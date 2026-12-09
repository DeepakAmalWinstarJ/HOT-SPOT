import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, Edit3, Plus, Search, ShieldCheck, Trash2, Upload } from 'lucide-react';
import type {
  Category,
  Destination,
  GooglePlaceLiveResult,
  RiskLevel,
  VerificationStatus,
} from '@shared/types';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { AdminShell } from '@/pages/admin/AdminShell';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { DestinationImage } from '@/components/ui/DestinationImage';
import { SourceBadge } from '@/components/ui/SourceBadge';
import { Modal } from '@/components/ui/CommonUI';

type InspectPlaceResult = GooglePlaceLiveResult & {
  possibleDuplicate: { id: number; name: string; slug: string } | null;
};

export const AdminDestinationsPage: React.FC = () => {
  const { showToast } = useToast();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Destination | null>(null);

  // Google Places Inspector
  const [inspectQuery, setInspectQuery] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [inspectResults, setInspectResults] = useState<InspectPlaceResult[]>([]);
  const [inspectConfigured, setInspectConfigured] = useState<boolean | null>(null);

  const [form, setForm] = useState({
    name: '',
    categorySlug: 'waterfalls',
    locality: '',
    cityOrTaluk: '',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    shortExcerpt: '',
    description: '',
    latitude: '11.0168',
    longitude: '76.9558',
    googlePlaceId: '',
    heroImage: '/images/dest-kovai-kutralam.jpg',
    riskLevel: 'medium' as RiskLevel,
    bestSeason: '',
    entryFee: '',
    openingHours: '',
    isFeatured: false,
    isArchived: false,
    verificationStatus: 'approved' as VerificationStatus,
  });

  const load = async () => {
    setLoading(true);
    try {
      const [dRes, cRes] = await Promise.all([api.adminDestinations(), api.getCategories()]);
      setDestinations(dRes.destinations);
      setCategories(cRes.categories);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      categorySlug: 'waterfalls',
      locality: '',
      cityOrTaluk: '',
      district: 'Coimbatore',
      state: 'Tamil Nadu',
      shortExcerpt: '',
      description: '',
      latitude: '11.0168',
      longitude: '76.9558',
      googlePlaceId: '',
      heroImage: '/images/dest-kovai-kutralam.jpg',
      riskLevel: 'medium',
      bestSeason: '',
      entryFee: '',
      openingHours: '',
      isFeatured: false,
      isArchived: false,
      verificationStatus: 'approved',
    });
    setModalOpen(true);
  };

  const openEdit = (d: Destination) => {
    setEditing(d);
    setForm({
      name: d.name,
      categorySlug: d.categorySlug,
      locality: d.locality,
      cityOrTaluk: d.cityOrTaluk ?? '',
      district: d.district,
      state: d.state,
      shortExcerpt: d.shortExcerpt,
      description: d.description,
      latitude: String(d.latitude),
      longitude: String(d.longitude),
      googlePlaceId: d.googlePlaceId ?? '',
      heroImage: d.heroImage ?? '',
      riskLevel: d.riskLevel,
      bestSeason: d.bestSeason ?? '',
      entryFee: d.entryFee ?? '',
      openingHours: d.openingHours ?? '',
      isFeatured: d.isFeatured,
      isArchived: d.isArchived,
      verificationStatus: d.verificationStatus,
    });
    setModalOpen(true);
  };

  const handleInspectGooglePlaces = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectQuery.trim()) return;
    setInspecting(true);
    try {
      const res = await api.adminInspectPlaces(inspectQuery.trim());
      setInspectConfigured(res.configured);
      setInspectResults(res.places);
      if (!res.configured) {
        showToast('GOOGLE_MAPS_SERVER_KEY is not configured in server .env.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Google Places lookup failed.', 'error');
    } finally {
      setInspecting(false);
    }
  };

  const handlePrefillFromGooglePlace = (place: InspectPlaceResult) => {
    setEditing(null);
    setForm({
      name: place.name,
      categorySlug: 'viewpoints',
      locality: place.formattedAddress.split(',')[0] || '',
      cityOrTaluk: place.formattedAddress.split(',')[1]?.trim() || '',
      district: 'Coimbatore',
      state: 'Tamil Nadu',
      shortExcerpt: `Verified coordinate point near ${place.formattedAddress}`,
      description: `Editorial guide pending admin notes. Linked with Google Place ID ${place.placeId}.`,
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      googlePlaceId: place.placeId,
      heroImage: '',
      riskLevel: 'medium',
      bestSeason: '',
      entryFee: '',
      openingHours: '',
      isFeatured: false,
      isArchived: false,
      verificationStatus: 'pending',
    });
    setModalOpen(true);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const url = await api.uploadImage(f);
      setForm((p) => ({ ...p, heroImage: url }));
      showToast('Photo uploaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      googlePlaceId: form.googlePlaceId.trim() || null,
      heroImage: form.heroImage.trim() || null,
      entryFee: form.entryFee || null,
      openingHours: form.openingHours || null,
      bestSeason: form.bestSeason || null,
    };

    try {
      if (editing) {
        await api.adminUpdateDestination(editing.id, payload);
        showToast('Destination updated.', 'success');
      } else {
        await api.adminCreateDestination(payload);
        showToast('Destination added.', 'success');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const handleToggleArchive = async (d: Destination) => {
    await api.adminUpdateDestination(d.id, { isArchived: !d.isArchived });
    showToast(d.isArchived ? `Restored "${d.name}".` : `Archived "${d.name}".`, 'info');
    await load();
  };

  const handleDelete = async (id: number, name: string) => {
    await api.adminDeleteDestination(id);
    setDestinations((prev) => prev.filter((d) => d.id !== id));
    showToast(`Deleted "${name}".`, 'info');
  };

  return (
    <AdminShell
      title="Destination & Media Management"
      subtitle="Inspect Google Places duplicates, manage verification/archive states, audit photo attributions, and maintain India coordinates."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#123F32] px-5 py-2.5 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          Add Destination
        </button>
      }
    >
      {/* Google Places Inspector */}
      <div className="rounded-3xl border border-[#123F32]/10 bg-white p-5 editorial-shadow">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#123F32]">
              <ShieldCheck className="h-4 w-4 text-[#21865B]" />
              Google Places Duplicate &amp; Place ID Inspector
            </h2>
            <p className="text-[11px] text-[#75827A]">
              Search Google Places API (New) to check duplicates or link a verified `google_place_id`.
            </p>
          </div>
          <form onSubmit={handleInspectGooglePlaces} className="flex gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#75827A]" />
              <input
                type="text"
                value={inspectQuery}
                onChange={(e) => setInspectQuery(e.target.value)}
                placeholder="Search place in India..."
                className="rounded-full border border-[#123F32]/15 bg-[#F7F5ED] pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={inspecting}
              className="rounded-full bg-[#103B54] px-4 py-1.5 text-xs font-bold text-white"
            >
              {inspecting ? 'Checking...' : 'Inspect'}
            </button>
          </form>
        </div>

        {inspectConfigured === false && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Configure `GOOGLE_MAPS_SERVER_KEY` in `.env` to inspect live Google Places records here.
          </p>
        )}

        {inspectResults.length > 0 && (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {inspectResults.slice(0, 4).map((p) => (
              <div
                key={p.placeId}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#123F32]/10 bg-[#F7F5ED]/60 p-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#123F32]">{p.name}</p>
                  <p className="truncate text-[11px] text-[#75827A]">{p.formattedAddress}</p>
                  {p.possibleDuplicate && (
                    <p className="mt-0.5 text-[11px] font-bold text-amber-800">
                      Possible duplicate: {p.possibleDuplicate.name}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handlePrefillFromGooglePlace(p)}
                  className="shrink-0 rounded-full bg-[#21865B] px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  Pre-fill
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Destinations Table */}
      <div className="overflow-hidden rounded-3xl border border-[#123F32]/10 bg-white editorial-shadow">
        {loading ? (
          <p className="p-6 text-sm text-[#75827A]">Loading destinations...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#123F32]/10 bg-[#F7F5ED] text-[11px] uppercase tracking-wider text-[#75827A]">
                <tr>
                  <th className="px-4 py-3">Destination &amp; Media</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#123F32]/8">
                {destinations.map((d) => (
                  <tr key={d.id} className={d.isArchived ? 'bg-gray-50 opacity-70' : 'hover:bg-[#F7F5ED]/40'}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-14 shrink-0 overflow-hidden rounded-lg">
                          <DestinationImage src={d.heroImage} alt={d.name} />
                        </div>
                        <div>
                          <Link
                            to={`/destinations/${d.slug}`}
                            className="font-bold text-[#123F32] hover:underline"
                          >
                            {d.name}
                          </Link>
                          <p className="text-[11px] text-[#75827A]">
                            {d.categoryName} · {d.mediaMetadata?.[0]?.license || (d.heroImage ? 'No license tag' : 'No image')}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#202A27]">
                      {d.district}, {d.state}
                    </td>
                    <td className="px-4 py-3">
                      <SourceBadge sourceType={d.sourceType} />
                    </td>
                    <td className="px-4 py-3">
                      <RiskBadge level={d.riskLevel} />
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          d.isArchived
                            ? 'bg-gray-200 text-gray-800'
                            : d.verificationStatus === 'approved'
                              ? 'bg-[#DCE9DF] text-[#123F32]'
                              : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {d.isArchived ? 'Archived' : d.verificationStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(d)}
                          title="Edit"
                          className="rounded-lg border border-[#123F32]/15 p-1.5 text-[#123F32] hover:bg-[#DCE9DF]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleArchive(d)}
                          title={d.isArchived ? 'Unarchive' : 'Archive'}
                          className="rounded-lg border border-amber-300 p-1.5 text-amber-800 hover:bg-amber-50"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(d.id, d.name)}
                          title="Delete"
                          className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create Destination'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="font-semibold text-[#123F32]">Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-[#123F32]">Category</label>
              <select
                value={form.categorySlug}
                onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Locality"
              value={form.locality}
              onChange={(e) => setForm({ ...form, locality: e.target.value })}
              className="rounded-xl border border-[#123F32]/20 px-3 py-2"
            />
            <input
              type="text"
              placeholder="City / Taluk"
              value={form.cityOrTaluk}
              onChange={(e) => setForm({ ...form, cityOrTaluk: e.target.value })}
              className="rounded-xl border border-[#123F32]/20 px-3 py-2"
            />
            <input
              type="text"
              required
              placeholder="District"
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="rounded-xl border border-[#123F32]/20 px-3 py-2"
            />
            <input
              type="text"
              required
              placeholder="State"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="rounded-xl border border-[#123F32]/20 px-3 py-2"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Latitude"
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })}
              className="rounded-xl border border-[#123F32]/20 px-3 py-2 font-mono"
            />
            <input
              type="text"
              required
              placeholder="Longitude"
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })}
              className="rounded-xl border border-[#123F32]/20 px-3 py-2 font-mono"
            />
            <select
              value={form.riskLevel}
              onChange={(e) => setForm({ ...form, riskLevel: e.target.value as RiskLevel })}
              className="rounded-xl border border-[#123F32]/20 px-3 py-2"
            >
              <option value="low">Low Risk</option>
              <option value="medium">Medium Risk</option>
              <option value="high">High Risk</option>
            </select>
            <select
              value={form.verificationStatus}
              onChange={(e) =>
                setForm({ ...form, verificationStatus: e.target.value as VerificationStatus })
              }
              className="rounded-xl border border-[#123F32]/20 px-3 py-2"
            >
              <option value="approved">Approved</option>
              <option value="under_review">Under Review</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <input
            type="text"
            placeholder="Linked Google Place ID (optional)"
            value={form.googlePlaceId}
            onChange={(e) => setForm({ ...form, googlePlaceId: e.target.value })}
            className="w-full rounded-xl border border-[#123F32]/20 px-3 py-2 font-mono"
          />

          <input
            type="text"
            required
            placeholder="Short excerpt"
            value={form.shortExcerpt}
            onChange={(e) => setForm({ ...form, shortExcerpt: e.target.value })}
            className="w-full rounded-xl border border-[#123F32]/20 px-3 py-2"
          />

          <textarea
            rows={3}
            required
            placeholder="Full editorial description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-xl border border-[#123F32]/20 px-3 py-2"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-12 w-16 overflow-hidden rounded-lg">
                <DestinationImage src={form.heroImage || null} alt="Preview" />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#123F32]/20 px-3 py-1.5 font-semibold">
                <Upload className="h-3.5 w-3.5" />
                Upload Image
                <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
              </label>
              {form.heroImage && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, heroImage: '' }))}
                  className="text-[11px] font-semibold text-red-700 hover:underline"
                >
                  Clear Photo
                </button>
              )}
            </div>
            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-2 font-semibold text-[#123F32]">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                />
                Featured
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#123F32]">
                <input
                  type="checkbox"
                  checked={form.isArchived}
                  onChange={(e) => setForm({ ...form, isArchived: e.target.checked })}
                />
                Archived
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-full border border-[#123F32]/20 px-4 py-2 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#123F32] px-5 py-2 font-semibold text-white"
            >
              {editing ? 'Update Destination' : 'Create Destination'}
            </button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
};
