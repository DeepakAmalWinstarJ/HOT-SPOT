import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Compass, Plus, Upload, XCircle } from 'lucide-react';
import type { Category, Destination, RiskLevel } from '@shared/types';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { UserShell } from '@/pages/user/UserShell';
import { DestinationImage } from '@/components/ui/DestinationImage';

export const ContributionsPage: React.FC = () => {
  const { showToast } = useToast();

  const [contributions, setContributions] = useState<Destination[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(true);

  // Submission Form
  const [name, setName] = useState('');
  const [categorySlug, setCategorySlug] = useState('waterfalls');
  const [locality, setLocality] = useState('');
  const [district, setDistrict] = useState('Coimbatore');
  const [state, setState] = useState('Tamil Nadu');
  const [shortExcerpt, setShortExcerpt] = useState('');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState('10.9550');
  const [longitude, setLongitude] = useState('76.7220');
  const [heroImage, setHeroImage] = useState('/images/dest-kovai-kutralam.jpg');
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('medium');
  const [terrainDifficulty, setTerrainDifficulty] = useState('');
  const [mobileNetwork, setMobileNetwork] = useState('');
  const [wildlifePresence, setWildlifePresence] = useState('');
  const [roadConditions, setRoadConditions] = useState('');
  const [safetyNotes, setSafetyNotes] = useState('');
  const [bestSeason, setBestSeason] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dash, cats] = await Promise.all([api.getDashboard(), api.getCategories()]);
      setContributions(dash.myContributions);
      setCategories(cats.categories);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await api.uploadImage(file);
      setHeroImage(url);
      showToast('Destination photo uploaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
      showToast('Enter valid numeric GPS coordinates.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await api.submitDestination({
        name,
        categorySlug,
        locality,
        district,
        state,
        shortExcerpt,
        description,
        latitude: latNum,
        longitude: lngNum,
        heroImage,
        riskLevel,
        terrainDifficulty,
        mobileNetwork,
        wildlifePresence,
        roadConditions,
        safetyNotes,
        bestSeason,
      });
      showToast('Submitted! Your hidden spot is now in the pending verification queue.', 'success');
      setName('');
      setLocality('');
      setShortExcerpt('');
      setDescription('');
      setTerrainDifficulty('');
      setSafetyNotes('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (status: Destination['verificationStatus']) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE9DF] px-3 py-1 text-[11px] font-bold text-[#123F32]">
          <CheckCircle2 className="h-3.5 w-3.5" /> Approved &amp; Live
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-[11px] font-bold text-red-800">
          <XCircle className="h-3.5 w-3.5" /> Declined
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900">
        <Clock className="h-3.5 w-3.5" />
        {status === 'changes_requested' ? 'Changes Requested' : 'Pending Verification'}
      </span>
    );
  };

  return (
    <UserShell
      title="My Travel Contributions"
      subtitle="Suggest hidden spots for admin safety verification and track approval status."
      actions={
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#123F32] px-5 py-2.5 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Hide Submission Form' : 'Suggest a Hidden Spot'}
        </button>
      }
    >
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow space-y-4"
        >
          <div className="border-b border-[#123F32]/10 pb-3">
            <h2 className="font-display text-lg font-bold text-[#123F32]">
              Suggest a Hidden Destination
            </h2>
            <p className="text-xs text-[#75827A]">
              All community submissions enter a pending admin safety review queue — never published
              unverified.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Destination Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Siruvani Moss Pool"
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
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
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Village / Locality</label>
              <input
                type="text"
                required
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="Boluvampatti"
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">District</label>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">State</label>
              <input
                type="text"
                required
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Latitude</label>
              <input
                type="text"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Longitude</label>
              <input
                type="text"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Observed Risk Level</label>
              <select
                value={riskLevel}
                onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              >
                <option value="low">Low Risk</option>
                <option value="medium">Medium Risk</option>
                <option value="high">High Risk</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Short Summary (1–2 sentences)</label>
            <input
              type="text"
              required
              minLength={10}
              value={shortExcerpt}
              onChange={(e) => setShortExcerpt(e.target.value)}
              placeholder="Peaceful bamboo stream pool reached via 1.5 km shaded forest trail."
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Full Description</label>
            <textarea
              rows={3}
              required
              minLength={20}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the natural setting, access details, and what makes it worth protecting..."
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Terrain Difficulty</label>
              <input
                type="text"
                required
                value={terrainDifficulty}
                onChange={(e) => setTerrainDifficulty(e.target.value)}
                placeholder="Moderate boulder trail / gentle forest path"
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Best Season (Optional)</label>
              <input
                type="text"
                value={bestSeason}
                onChange={(e) => setBestSeason(e.target.value)}
                placeholder="September to February"
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Mobile Network</label>
              <input
                type="text"
                value={mobileNetwork}
                onChange={(e) => setMobileNetwork(e.target.value)}
                placeholder="No signal beyond checkpost"
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Wildlife Presence</label>
              <input
                type="text"
                value={wildlifePresence}
                onChange={(e) => setWildlifePresence(e.target.value)}
                placeholder="Elephant crossing dusk corridor"
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Road Conditions</label>
              <input
                type="text"
                value={roadConditions}
                onChange={(e) => setRoadConditions(e.target.value)}
                placeholder="Single-lane hill tarmac"
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 items-center">
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Safety Observation</label>
              <input
                type="text"
                value={safetyNotes}
                onChange={(e) => setSafetyNotes(e.target.value)}
                placeholder="Leave before 4:30 PM; wear grip footwear"
                className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#123F32]">Upload Photograph</label>
              <div className="mt-1 flex items-center gap-3">
                <img src={heroImage} alt="Spot preview" className="h-12 w-16 rounded-lg object-cover" />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#123F32]/20 px-3.5 py-2 text-xs font-semibold">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Upload Photo'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#21865B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#123F32] disabled:opacity-60"
            >
              {submitting ? 'Submitting for Verification...' : 'Submit Hidden Spot'}
            </button>
          </div>
        </form>
      )}

      {/* List of User's Contributions */}
      <div className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
        <h2 className="font-display text-lg font-bold text-[#123F32]">
          Your Submitted Locations ({contributions.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-sm text-[#75827A]">Loading submissions...</p>
        ) : contributions.length === 0 ? (
          <div className="mt-6 flex flex-col items-center py-8 text-center">
            <Compass className="h-8 w-8 text-[#21865B]" />
            <p className="mt-2 text-sm text-[#75827A]">
              You haven&apos;t submitted any hidden spots yet. Share a lesser-known cascade or trail above!
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {contributions.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#123F32]/10 bg-[#F7F5ED]/60 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3.5">
                  <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl">
                    <DestinationImage src={c.heroImage} alt={c.name} />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#123F32]">{c.name}</h3>
                    <p className="text-xs text-[#75827A]">
                      {c.locality}, {c.district}, {c.state} · {c.categoryName}
                    </p>
                    {c.adminFeedback && (
                      <p className="mt-1 text-xs font-medium text-[#103B54]">
                        Reviewer note: {c.adminFeedback}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {statusBadge(c.verificationStatus)}
                  {c.verificationStatus === 'approved' && (
                    <Link
                      to={`/destinations/${c.slug}`}
                      className="rounded-full border border-[#123F32]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#123F32]"
                    >
                      View Live
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </UserShell>
  );
};
