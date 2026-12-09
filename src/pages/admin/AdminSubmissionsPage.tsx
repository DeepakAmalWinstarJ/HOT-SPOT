import React, { useEffect, useState } from 'react';
import { Check, Clock, MapPin, MessageSquare, X } from 'lucide-react';
import type { Destination } from '@shared/types';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { AdminShell } from '@/pages/admin/AdminShell';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { DestinationImage } from '@/components/ui/DestinationImage';
import { EmptyState } from '@/components/ui/CommonUI';

export const AdminSubmissionsPage: React.FC = () => {
  const { showToast } = useToast();
  const [submissions, setSubmissions] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackMap, setFeedbackMap] = useState<Record<number, string>>({});

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.adminSubmissions();
      setSubmissions(res.submissions);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAction = async (
    id: number,
    action: 'approve' | 'under_review' | 'reject' | 'request_changes',
  ) => {
    const feedback = feedbackMap[id] ?? '';
    try {
      await api.adminVerifySubmission(id, action, feedback);
      showToast(
        action === 'approve'
          ? 'Submission approved and published!'
          : action === 'under_review'
            ? 'Submission marked Under Review.'
            : action === 'reject'
              ? 'Submission rejected and contributor notified.'
              : 'Requested changes from contributor.',
        'success',
      );
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  return (
    <AdminShell
      title="Destination Submission Verification"
      subtitle="Verify coordinates, terrain hazards, and photo accuracy before publishing explorer contributions."
    >
      {loading ? (
        <p className="text-sm text-[#75827A]">Loading submission queue...</p>
      ) : submissions.length === 0 ? (
        <EmptyState
          title="Verification queue is clear"
          description="All community hidden-spot submissions have been reviewed."
        />
      ) : (
        <div className="space-y-5">
          {submissions.map((sub) => (
            <article
              key={sub.id}
              className="rounded-3xl border border-[#123F32]/12 bg-white p-6 editorial-shadow"
            >
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <div className="h-48 w-full overflow-hidden rounded-2xl">
                    <DestinationImage src={sub.heroImage} alt={sub.name} className="h-full w-full object-cover" />
                  </div>
                  <p className="mt-2 text-[11px] font-mono text-[#75827A]">
                    GPS: {sub.latitude.toFixed(4)}, {sub.longitude.toFixed(4)}
                  </p>
                </div>

                <div className="lg:col-span-8 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold uppercase text-amber-900">
                        {sub.verificationStatus.replace('_', ' ')}
                      </span>
                      <span className="text-xs font-semibold text-[#21865B]">
                        {sub.categoryName}
                      </span>
                    </div>
                    <RiskBadge level={sub.riskLevel} />
                  </div>

                  <h2 className="font-display text-xl font-bold text-[#123F32]">{sub.name}</h2>
                  <p className="flex items-center gap-1.5 text-xs text-[#75827A]">
                    <MapPin className="h-3.5 w-3.5 text-[#21865B]" />
                    {sub.locality}, {sub.district}, {sub.state} · Submitted by{' '}
                    <strong>{sub.submittedByName || 'Explorer'}</strong> on{' '}
                    {new Date(sub.createdAt).toLocaleDateString()}
                  </p>

                  <p className="text-sm leading-relaxed text-[#202A27]/90">{sub.description}</p>

                  <div className="grid gap-2 rounded-2xl bg-[#F7F5ED] p-3 text-xs sm:grid-cols-3">
                    <div>
                      <span className="font-bold text-[#123F32]">Terrain:</span>{' '}
                      {sub.riskFactors.terrainDifficulty}
                    </div>
                    <div>
                      <span className="font-bold text-[#123F32]">Network:</span>{' '}
                      {sub.riskFactors.mobileNetwork}
                    </div>
                    <div>
                      <span className="font-bold text-[#123F32]">Road:</span>{' '}
                      {sub.riskFactors.roadConditions}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#123F32]">
                      Verification Feedback / Note for Contributor
                    </label>
                    <input
                      type="text"
                      value={feedbackMap[sub.id] ?? ''}
                      onChange={(e) =>
                        setFeedbackMap((prev) => ({ ...prev, [sub.id]: e.target.value }))
                      }
                      placeholder="Optional approval note or reason for requesting changes..."
                      className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3 py-2 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleAction(sub.id, 'approve')}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#21865B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#123F32]"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve &amp; Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(sub.id, 'under_review')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#103B54]/25 bg-[#103B54]/5 px-4 py-2 text-xs font-semibold text-[#103B54]"
                    >
                      <Clock className="h-3.5 w-3.5" /> Under Review
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(sub.id, 'request_changes')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Request Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(sub.id, 'reject')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </AdminShell>
  );
};
