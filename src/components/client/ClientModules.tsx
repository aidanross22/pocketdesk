'use client';

import React, { useMemo, useState } from 'react';
import {
  Zap,
  FileText,
  Star,
  Sparkles,
  CreditCard,
  Users,
  Truck,
  PhoneCall,
  Repeat,
  CheckCircle2,
  Send,
  Plus,
  Mail,
  Camera,
  Copy,
  Check,
  ExternalLink,
  Globe,
  Share2,
  ImagePlus,
  ShieldAlert,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { buildPortalUrl } from '@/lib/domains';
import { compressImageFile } from '@/lib/imageCompress';
import {
  Appointment,
  EstimateTier,
  PhotoQuoteResult,
  Tenant,
  WorkspaceView,
} from '@/types/pocketdesk';

export function SimpleAutomationsView({ tenant }: { tenant: Tenant }) {
  const { pushToast } = usePocketDesk();

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5">
        <h2 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
          <Zap className="w-5 h-5 text-violet-400" />
          Simple Automations
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Zero confusing workflow builders. Flip any rescue rule ON or OFF in one tap.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tenant.automations.map((auto) => (
          <div
            key={auto.id}
            className={`rounded-2xl p-5 border transition-colors flex flex-col justify-between gap-4 ${
              auto.enabled
                ? 'bg-[#11131D]/95 border-emerald-500/30'
                : 'bg-[#11131D]/60 border-white/10 opacity-75'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono-num text-[11px] px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-violet-300">
                  {auto.timingLabel}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = dataService.toggleAutomation(tenant.id, auto.id);
                    pushToast({
                      title: `${auto.title}: ${next ? 'ON' : 'OFF'}`,
                      action: {
                        label: 'Undo',
                        onClick: () =>
                          dataService.toggleAutomation(tenant.id, auto.id),
                      },
                    });
                  }}
                  aria-label={`Toggle ${auto.title}`}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    auto.enabled
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {auto.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <h3 className="font-display text-base font-bold text-slate-100 mt-3">
                {auto.title}
              </h3>
              <p className="text-xs text-slate-400 mt-1">{auto.description}</p>
            </div>
            <p className="font-mono-num text-[11px] text-slate-400 pt-2 border-t border-white/10">
              Fired {auto.triggeredCount} times this month
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QuickQuoteWidgetView({
  tenant,
  onNavigate,
}: {
  tenant: Tenant;
  onNavigate: (view: WorkspaceView, targetId?: string) => void;
}) {
  const { pushToast } = usePocketDesk();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedSvc, setSelectedSvc] = useState(tenant.services[0]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submittedConvId, setSubmittedConvId] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    const conv = dataService.submitQuickQuote(tenant.id, {
      customerName: name.trim(),
      customerPhone: phone.trim(),
      serviceName: selectedSvc.name,
      estimatedValue: selectedSvc.defaultPrice,
      notes: notes.trim() || 'Requested fast quote via Quick Quote Widget.',
      aiConfirmationText: `Hey ${
        name.trim().split(' ')[0]
      }! Got your Quick Quote request for ${selectedSvc.name} (${
        selectedSvc.priceRange
      }) at ${tenant.name}. Want to lock in a slot? ${
        tenant.customValues.booking_url
      }`,
    });
    setSubmittedConvId(conv.id);
    setStep(3);
    pushToast({
      title: 'Quick Quote dropped into Inbox!',
      description: 'Instant AI confirmation text sent.',
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
          <FileText className="w-5 h-5 text-violet-400" />
          Quick Quote Form & Web Chat Preview
        </h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Test your customer-facing 3-step Quick Quote widget. Any submission drops directly into your 3-Pane Inbox as a New Job Request and fires an instant AI SMS confirmation.
        </p>
        <div className="rounded-xl bg-[#07080D]/80 border border-white/10 p-3.5 text-xs text-slate-300 space-y-1.5">
          <p className="font-semibold text-violet-300">Included Services:</p>
          {tenant.services.map((s) => (
            <div key={s.id} className="flex justify-between">
              <span>{s.name}</span>
              <span className="font-mono-num text-emerald-400">
                {s.priceRange}
              </span>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('landing_page')}
          className="w-full py-2.5 px-3 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-400/35 text-xs font-semibold text-violet-100 cursor-pointer"
        >
          No Website Yet? Open Full Service Website Builder →
        </button>
      </div>

      <div className="lg:col-span-7 rounded-3xl bg-[#11131D]/95 border border-violet-500/30 p-6 shadow-[0_20px_60px_-20px_rgba(124,58,237,0.35)]">
        <p className="text-[11px] font-mono-num uppercase tracking-wider text-violet-300 mb-1">
          Live Widget Preview · {tenant.name}
        </p>
        <h3 className="font-display text-xl font-bold text-slate-50 mb-4">
          Get a 30-Second Estimate
        </h3>

        {step === 1 && (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">Step 1: What do you need help with?</p>
            {tenant.services.map((svc) => (
              <button
                key={svc.id}
                type="button"
                onClick={() => {
                  setSelectedSvc(svc);
                  setStep(2);
                }}
                className="w-full text-left rounded-xl bg-white/[0.04] hover:bg-violet-600/20 border border-white/10 hover:border-violet-400/50 p-3.5 flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="text-sm font-medium text-slate-100">
                  {svc.name}
                </span>
                <span className="font-mono-num text-xs text-emerald-400 font-semibold">
                  {svc.priceRange}
                </span>
              </button>
            ))}
          </div>
        )}

        {step === 2 && (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>
                Selected: <strong>{selectedSvc.name}</strong> ({selectedSvc.priceRange})
              </span>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-violet-300 hover:underline cursor-pointer"
              >
                Change
              </button>
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
            />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Mobile number for text quote"
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
            />
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Vehicle model, sq ft, or issue details..."
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 resize-none"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white cursor-pointer"
            >
              Send My Instant Estimate
            </button>
          </form>
        )}

        {step === 3 && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-5 text-center space-y-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-100">
              Submitted! Dropped into your 3-Pane Inbox with AI SMS confirmation.
            </p>
            <div className="flex justify-center gap-2">
              {submittedConvId && (
                <button
                  type="button"
                  onClick={() => onNavigate('inbox', submittedConvId)}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                >
                  Open in Inbox →
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setName('');
                  setPhone('');
                  setNotes('');
                }}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs text-slate-200 cursor-pointer"
              >
                Test Another
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function JobsAndReviewsView({ tenant }: { tenant: Tenant }) {
  const { db, pushToast } = usePocketDesk();
  const appointments = useMemo(
    () => dataService.getAppointments(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const reviews = useMemo(
    () => dataService.getGoogleReviews(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [etaByApt, setEtaByApt] = useState<Record<string, number>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [creatingPostId, setCreatingPostId] = useState<string | null>(null);

  async function handleDraftReply(reviewId: string) {
    const rev = reviews.find((r) => r.id === reviewId);
    if (!rev) return;
    setDraftingId(reviewId);
    const reply = await geminiService.draftReviewReply(tenant, rev);
    setDrafts((prev) => ({ ...prev, [reviewId]: reply }));
    setDraftingId(null);
  }

  async function handlePhotoUpload(
    apt: Appointment,
    slot: 'before' | 'after',
    file: File | undefined
  ) {
    if (!file) return;
    try {
      const { dataUrl } = await compressImageFile(file, { maxWidth: 800, maxBytes: 120_000 });
      const prevBefore = apt.beforePhotos || [];
      const prevAfter = apt.afterPhotos || [];
      if (slot === 'before') {
        dataService.updateJobPhotos(apt.id, { beforePhotos: [...prevBefore, dataUrl].slice(-4) });
      } else {
        dataService.updateJobPhotos(apt.id, { afterPhotos: [...prevAfter, dataUrl].slice(-4) });
      }
      pushToast({
        title: `${slot === 'before' ? 'Before' : 'After'} photo saved`,
        description: 'Synced to Customer Job Portal gallery.',
      });
    } catch {
      pushToast({
        tone: 'error',
        title: 'Could not upload photo',
        description: 'Please pick a valid JPG, PNG, or WebP image.',
      });
    }
  }

  async function handleTurnIntoSocialPost(opts: {
    id: string;
    topic: string;
    mediaUrl?: string;
    mediaLabel?: string;
  }) {
    setCreatingPostId(opts.id);
    try {
      const draft = await geminiService.generateSocialPost({
        topic: opts.topic,
        platforms: ['instagram', 'facebook'],
        tone: 'Before & After Proof',
        goal: 'Book more local jobs',
        brandName: tenant.name,
        city: tenant.city,
        isHQ: false,
      });
      dataService.createSocialPost(tenant.id, {
        title: draft.title,
        caption: draft.caption,
        hashtags: draft.hashtags,
        platforms: ['instagram', 'facebook'],
        status: 'draft',
        ctaLabel: draft.ctaLabel,
        ctaUrl: tenant.customValues.booking_url,
        mediaUrl: opts.mediaUrl,
        mediaType: opts.mediaUrl ? 'image' : 'text',
        mediaLabel: opts.mediaLabel,
        aiTopic: opts.topic,
      });
      pushToast({
        title: 'Social Post Draft Created!',
        description: 'Saved inside Marketing → Social Media Manager with caption & photo ready.',
      });
    } finally {
      setCreatingPostId(null);
    }
  }

  function handleSendOnMyWay(apt: Appointment) {
    const eta = etaByApt[apt.id] ?? 15;
    const token = apt.portalToken || dataService.ensureAppointmentPortalToken(apt.id);
    const portalUrl = token ? buildPortalUrl(token) : undefined;
    dataService.setJobOnMyWay(tenant.id, apt.id, eta, undefined, portalUrl);
    pushToast({
      title: `On My Way sent (ETA ${eta}m)`,
      description: `${apt.customerName}'s live Job Portal banner is now pulsing Emerald.`,
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Booked/Completed Jobs + On My Way + Photos + Review Shield */}
      <div className="lg:col-span-7 rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-50">
              Booked Jobs & Field Execution
            </h2>
            <p className="text-xs text-slate-400">
              Tap On My Way, upload Before/After photos, or send your Private Feedback Shield link.
            </p>
          </div>
          <span className="font-mono-num text-xs px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 shrink-0">
            {tenant.stats.fiveStarReviewsCount} 5-Star Reviews
          </span>
        </div>

        {appointments.length === 0 ? (
          <div className="rounded-xl bg-white/[0.02] border border-dashed border-white/15 p-8 text-center space-y-2">
            <Truck className="w-6 h-6 text-slate-500 mx-auto" />
            <p className="text-sm font-semibold text-slate-200">
              No booked jobs yet
            </p>
            <p className="text-xs text-slate-400">
              Jobs booked on your calendar or /book/{tenant.slug} will appear here for On My Way alerts, photo capture, and 5-Star Review asks.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {appointments.map((apt) => {
              const eta = etaByApt[apt.id] ?? 15;
              const portalToken = apt.portalToken;
              const hasProofPhoto =
                (apt.afterPhotos?.length || 0) > 0 || (apt.beforePhotos?.length || 0) > 0;
              const reviewPortalUrl = portalToken
                ? `${buildPortalUrl(portalToken)}?tab=review`
                : '';

              return (
                <div
                  key={apt.id}
                  className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold text-slate-100">
                          {apt.customerName} · {apt.serviceName}
                        </p>
                        {apt.status === 'on_my_way' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-mono-num text-emerald-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            On My Way · {apt.etaMins || eta}m
                          </span>
                        )}
                      </div>
                      <p className="font-mono-num text-[11px] text-slate-400 mt-0.5">
                        ${apt.price.toLocaleString()} ·{' '}
                        {new Date(apt.startsAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}{' '}
                        · {apt.status.replace('_', ' ')}
                      </p>
                    </div>

                    {portalToken && (
                      <a
                        href={buildPortalUrl(portalToken)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-violet-300 hover:text-violet-200"
                      >
                        Portal
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {/* On My Way Control */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={eta}
                      onChange={(e) =>
                        setEtaByApt((prev) => ({
                          ...prev,
                          [apt.id]: Number(e.target.value),
                        }))
                      }
                      aria-label={`ETA for ${apt.customerName}`}
                      className="bg-[#07080D] border border-white/15 rounded-xl px-2 py-1.5 font-mono-num text-[11px] text-slate-200"
                    >
                      <option value={10}>10m</option>
                      <option value={15}>15m</option>
                      <option value={20}>20m</option>
                      <option value={30}>30m</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleSendOnMyWay(apt)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/35 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      On My Way
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const tok =
                          apt.portalToken ||
                          dataService.ensureAppointmentPortalToken(apt.id);
                        if (tok) {
                          const url = `${buildPortalUrl(tok)}?tab=review`;
                          navigator.clipboard?.writeText(url);
                          setCopiedKey(`rev-${apt.id}`);
                          setTimeout(() => setCopiedKey(null), 1600);
                        }
                        pushToast({
                          title: `Review Shield link ready for ${apt.customerName}`,
                          description:
                            '4–5★ routes to Google Reviews; 1–3★ alerts your inbox privately.',
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-violet-600/80 hover:bg-violet-500 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === `rev-${apt.id}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      )}
                      {reviewPortalUrl ? 'Copy Review Shield Link' : 'Request 5-Star Review'}
                    </button>

                    {apt.reviewFeedback?.privateShield && (
                      <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
                        <ShieldAlert className="w-3 h-3" />
                        Private {apt.reviewFeedback.rating}★ Alert Sent
                      </span>
                    )}
                  </div>

                  {/* Before / After Photo Capture */}
                  <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-200 cursor-pointer">
                        <Camera className="w-3 h-3 text-slate-400" />
                        Before ({apt.beforePhotos?.length || 0})
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            void handlePhotoUpload(apt, 'before', e.target.files?.[0])
                          }
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-emerald-200 cursor-pointer">
                        <Camera className="w-3 h-3 text-emerald-400" />
                        After ({apt.afterPhotos?.length || 0})
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            void handlePhotoUpload(apt, 'after', e.target.files?.[0])
                          }
                        />
                      </label>
                    </div>

                    {(hasProofPhoto || apt.status === 'completed') && (
                      <button
                        type="button"
                        disabled={creatingPostId === apt.id}
                        onClick={() =>
                          void handleTurnIntoSocialPost({
                            id: apt.id,
                            topic: `Before & After ${apt.serviceName} transformation in ${tenant.city}`,
                            mediaUrl: apt.afterPhotos?.[0] || apt.beforePhotos?.[0],
                            mediaLabel: `${apt.serviceName} — ${apt.customerName}`,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 border border-violet-400/35 text-[11px] font-medium text-violet-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Share2 className="w-3 h-3" />
                        {creatingPostId === apt.id ? 'Creating...' : 'Turn into Social Post'}
                      </button>
                    )}
                  </div>

                  {hasProofPhoto && (
                    <div className="flex flex-wrap gap-2">
                      {(apt.beforePhotos || []).map((src, i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`b-${i}`}
                          src={src}
                          alt="Before"
                          className="w-14 h-14 object-cover rounded-lg border border-white/15"
                        />
                      ))}
                      {(apt.afterPhotos || []).map((src, i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`a-${i}`}
                          src={src}
                          alt="After"
                          className="w-14 h-14 object-cover rounded-lg border border-emerald-400/40"
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: AI Review Reply Panel + Publish to Website + Proof-to-Social */}
      <div className="lg:col-span-5 rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            5-Star Reviews & AI Reply
          </h2>
          <p className="text-xs text-slate-400">
            Draft owner replies, push top reviews straight to /site/{tenant.slug}, or turn proof into social posts.
          </p>
        </div>

        {reviews.length === 0 ? (
          <div className="rounded-xl bg-white/[0.02] border border-dashed border-white/15 p-8 text-center space-y-2">
            <Star className="w-6 h-6 text-slate-500 mx-auto" />
            <p className="text-sm font-semibold text-slate-200">
              No reviews captured yet
            </p>
            <p className="text-xs text-slate-400">
              Send a Review Shield link from any booked job — 4–5★ feedback appears here ready to reply and publish.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((rev) => {
              const draftText = drafts[rev.id] ?? rev.aiReplyDraft ?? '';
              return (
                <div
                  key={rev.id}
                  className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-100">
                        {rev.authorName}
                      </span>
                      <div className="flex text-amber-400">
                        {[...Array(rev.rating)].map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-amber-400" />
                        ))}
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-500">{rev.date}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    “{rev.comment}”
                  </p>

                  {/* Website Publish & Social Proof Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(rev.publishedToSite)}
                        onChange={(e) => {
                          dataService.toggleReviewPublishToSite(rev.id, e.target.checked);
                          pushToast({
                            title: e.target.checked
                              ? `Published to /site/${tenant.slug}`
                              : 'Removed from website showcase',
                          });
                        }}
                        className="accent-emerald-500"
                      />
                      <Globe className="w-3 h-3 text-emerald-400" />
                      <span>Publish to Website</span>
                    </label>
                    <button
                      type="button"
                      disabled={creatingPostId === rev.id}
                      onClick={() =>
                        void handleTurnIntoSocialPost({
                          id: rev.id,
                          topic: `${rev.rating}-star customer review from ${rev.authorName}: "${rev.comment.slice(0, 80)}"`,
                        })
                      }
                      className="text-[11px] text-violet-300 hover:text-violet-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Share2 className="w-3 h-3" />
                      Turn into Social Post
                    </button>
                  </div>

                  {rev.replied && !drafts[rev.id] ? (
                    <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 p-2.5 text-[11px] text-emerald-200">
                      <strong>Published Reply:</strong> {rev.aiReplyDraft}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {draftText && (
                        <textarea
                          rows={2}
                          value={draftText}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [rev.id]: e.target.value,
                            }))
                          }
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100 resize-none"
                        />
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleDraftReply(rev.id)}
                          disabled={draftingId === rev.id}
                          className="px-3 py-1.5 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/40 text-xs font-medium text-violet-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          {draftingId === rev.id ? 'Drafting...' : 'AI Draft Reply'}
                        </button>
                        {draftText && (
                          <button
                            type="button"
                            onClick={() => {
                              dataService.saveReviewReply(rev.id, draftText);
                              pushToast({ title: 'Google Review reply published' });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Publish Reply
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function buildDefaultTiers(basePrice: number, serviceName: string): EstimateTier[] {
  const safeBase = Math.max(50, Math.round(basePrice || 240));
  const better = Math.round(safeBase * 1.35);
  const best = Math.round(safeBase * 1.8);
  return [
    {
      id: 'tier-good',
      name: 'Good',
      description: `Core ${serviceName} essentials done right.`,
      total: safeBase,
      lineItems: [
        { id: 'li-g1', description: serviceName, qty: 1, unitPrice: safeBase },
      ],
    },
    {
      id: 'tier-better',
      name: 'Better',
      badge: 'Most Popular',
      recommended: true,
      description: 'Added protection, deep finish & priority scheduling.',
      total: better,
      lineItems: [
        { id: 'li-b1', description: serviceName, qty: 1, unitPrice: safeBase },
        { id: 'li-b2', description: 'Extended Protection Upgrade', qty: 1, unitPrice: better - safeBase },
      ],
    },
    {
      id: 'tier-best',
      name: 'Best',
      badge: 'VIP',
      description: 'Full restoration package + warranty & priority slot.',
      total: best,
      lineItems: [
        { id: 'li-v1', description: serviceName, qty: 1, unitPrice: safeBase },
        { id: 'li-v2', description: 'Full Protection & VIP Follow-Up', qty: 1, unitPrice: best - safeBase },
      ],
    },
  ];
}

export function QuoteToCashView({
  tenant,
  onNavigate,
}: {
  tenant: Tenant;
  onNavigate: (view: WorkspaceView, targetId?: string) => void;
}) {
  const { db, pushToast } = usePocketDesk();
  const estimates = useMemo(
    () => dataService.getEstimates(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const convs = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const [convId, setConvId] = useState(convs[0]?.id || '');
  const [customerNameManual, setCustomerNameManual] = useState('');
  const [mode, setMode] = useState<'single' | 'tiered'>('single');
  const [amount, setAmount] = useState(String(tenant.services[0]?.defaultPrice || 290));
  const [serviceName, setServiceName] = useState(
    tenant.services[0]?.name || 'Signature Package'
  );
  const [tiers, setTiers] = useState<EstimateTier[]>(() =>
    buildDefaultTiers(tenant.services[0]?.defaultPrice || 290, tenant.services[0]?.name || 'Signature Package')
  );
  const [photoQuoting, setPhotoQuoting] = useState(false);
  const [photoQuote, setPhotoQuote] = useState<PhotoQuoteResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handlePhotoQuoteUpload(file: File | undefined) {
    if (!file) return;
    setPhotoQuoting(true);
    try {
      const { dataUrl, mimeType } = await compressImageFile(file, { maxWidth: 900, maxBytes: 180_000 });
      const quote = await geminiService.generatePhotoQuote({
        imageBase64: dataUrl,
        mimeType,
        notes: serviceName,
        tenant,
      });
      setPhotoQuote(quote);
      pushToast({
        title: `Photo Ballpark Ready ($${quote.lowEstimate}–$${quote.highEstimate})`,
        description: quote.isFallback
          ? 'Generated using service catalog pricing (add GEMINI_API_KEY for live vision).'
          : 'Analyzed live with Gemini vision.',
      });
    } catch {
      pushToast({
        tone: 'error',
        title: 'Photo analysis failed',
        description: 'Please upload a JPG, PNG, or WebP photo.',
      });
    } finally {
      setPhotoQuoting(false);
    }
  }

  function handleSendEstimate(e: React.FormEvent) {
    e.preventDefault();
    const targetConv = convs.find((c) => c.id === convId) ?? convs[0];
    const resolvedName = targetConv?.contactName || customerNameManual.trim();
    if (!resolvedName) {
      pushToast({
        tone: 'warning',
        title: 'Add a customer name or select a chat thread',
      });
      return;
    }

    const activeAmount =
      mode === 'tiered'
        ? tiers.find((t) => t.recommended)?.total || tiers[0]?.total || 290
        : Math.max(10, Number(amount) || 290);

    const created = dataService.createAndSendEstimate(tenant.id, {
      conversationId: targetConv?.id || '',
      customerName: resolvedName,
      serviceName,
      amount: activeAmount,
      tiers: mode === 'tiered' ? tiers : undefined,
      photoQuoteSummary: photoQuote?.detectedScope,
    });
    pushToast({
      title:
        mode === 'tiered'
          ? `Sent 3-Tier Proposal to ${resolvedName}`
          : `Sent $${activeAmount} Text-to-Pay Estimate`,
      description: created.portalToken
        ? 'Portal link ready to copy & text.'
        : 'Added to Sent Estimates.',
    });
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-400" />
              Sent Estimates & Text-to-Pay
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Build Single Quotes or Good / Better / Best proposals, run Photo-to-Quote AI, and send zero-login portal links.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Single vs 3-Tier Toggle */}
            <div className="flex p-1 rounded-xl bg-[#07080D] border border-white/10 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode('single')}
                className={`px-3 py-1 rounded-lg cursor-pointer ${
                  mode === 'single' ? 'bg-violet-600 text-white' : 'text-slate-400'
                }`}
              >
                Single Quote
              </button>
              <button
                type="button"
                onClick={() => {
                  setTiers(buildDefaultTiers(Number(amount) || 290, serviceName));
                  setMode('tiered');
                }}
                className={`px-3 py-1 rounded-lg cursor-pointer ${
                  mode === 'tiered' ? 'bg-violet-600 text-white' : 'text-slate-400'
                }`}
              >
                3-Tier Proposal
              </button>
            </div>

            <label className="px-3 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-400/35 text-xs font-semibold text-violet-200 inline-flex items-center gap-1.5 cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5" />
              {photoQuoting ? 'Analyzing Photo...' : 'Photo-to-Quote AI'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={photoQuoting}
                onChange={(e) => void handlePhotoQuoteUpload(e.target.files?.[0])}
              />
            </label>
          </div>
        </div>

        {/* Photo-to-Quote AI Result Panel */}
        {photoQuote && (
          <div className="rounded-2xl bg-violet-600/10 border border-violet-400/30 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-violet-200 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-violet-300" />
                Photo Assessment: {photoQuote.detectedScope}
              </p>
              <span className="font-mono-num text-sm font-bold text-emerald-400">
                ${photoQuote.lowEstimate} – ${photoQuote.highEstimate} (Suggested: {photoQuote.suggestedTier})
              </span>
            </div>
            <p className="text-xs text-slate-300">
              <strong>Draft SMS:</strong> {photoQuote.draftSms}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const mid = Math.round((photoQuote.lowEstimate + photoQuote.highEstimate) / 2);
                  setAmount(String(mid));
                  setTiers(buildDefaultTiers(photoQuote.lowEstimate, serviceName));
                  setMode('tiered');
                  pushToast({ title: 'Applied photo ballpark to 3-Tier Proposal' });
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Apply to 3-Tier Builder
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(photoQuote.draftSms);
                  pushToast({ title: 'Draft SMS copied' });
                }}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs text-slate-100 cursor-pointer"
              >
                Copy Draft SMS
              </button>
              <button
                type="button"
                onClick={() => setPhotoQuote(null)}
                className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSendEstimate} className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {convs.length > 0 ? (
              <select
                value={convId}
                onChange={(e) => setConvId(e.target.value)}
                className="bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
              >
                {convs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contactName}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={customerNameManual}
                onChange={(e) => setCustomerNameManual(e.target.value)}
                placeholder="Customer name"
                className="bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
              />
            )}
            <input
              type="text"
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              placeholder="Service name"
              className="flex-1 min-w-[180px] bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
            {mode === 'single' && (
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-28 bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100"
              />
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
            >
              {mode === 'tiered' ? 'Send 3-Tier Proposal' : 'Send Text-to-Pay'}
            </button>
          </div>

          {mode === 'tiered' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {tiers.map((tier, idx) => (
                <div
                  key={tier.id}
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    tier.recommended
                      ? 'bg-violet-600/10 border-violet-400/40'
                      : 'bg-[#07080D]/80 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100">
                      {tier.name}
                    </span>
                    <input
                      type="number"
                      min={10}
                      value={tier.total}
                      onChange={(e) => {
                        const val = Math.max(10, Number(e.target.value) || 0);
                        setTiers((prev) =>
                          prev.map((t, i) =>
                            i === idx
                              ? {
                                  ...t,
                                  total: val,
                                  lineItems: t.lineItems.map((li, liIdx) =>
                                    liIdx === 0 ? { ...li, unitPrice: val } : li
                                  ),
                                }
                              : t
                          )
                        );
                      }}
                      className="w-24 bg-[#11131D] border border-white/15 rounded-lg px-2 py-1 font-mono-num text-xs text-emerald-400 text-right"
                    />
                  </div>
                  <input
                    type="text"
                    value={tier.description}
                    onChange={(e) =>
                      setTiers((prev) =>
                        prev.map((t, i) =>
                          i === idx ? { ...t, description: e.target.value } : t
                        )
                      )
                    }
                    className="w-full bg-[#11131D] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300"
                  />
                </div>
              ))}
            </div>
          )}
        </form>
      </div>

      {estimates.length === 0 ? (
        <div className="rounded-2xl bg-[#11131D]/70 border border-dashed border-white/15 p-10 text-center space-y-2">
          <FileText className="w-7 h-7 text-slate-500 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">
            No Sent Estimates yet
          </p>
          <p className="text-xs text-slate-400">
            Use the builder above (or upload a customer photo for Photo-to-Quote AI) to send your first interactive quote or deposit invoice.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {estimates.map((est) => {
            const portalUrl = est.portalToken ? buildPortalUrl(est.portalToken) : '';
            return (
              <div
                key={est.id}
                className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-[10px] font-mono-num uppercase px-2.5 py-0.5 rounded-full border ${
                        est.status === 'paid'
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : est.status === 'approved'
                          ? 'bg-violet-500/15 border-violet-500/35 text-violet-300'
                          : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                      }`}
                    >
                      {est.status}
                    </span>
                    {est.isDeposit && (
                      <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
                        {est.depositPct || 20}% Deposit
                      </span>
                    )}
                    {est.tiers && est.tiers.length > 0 && (
                      <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-violet-500/10 border border-violet-500/25 text-violet-200">
                        3-Tier
                      </span>
                    )}
                  </div>
                  <span className="font-mono-num text-lg font-bold text-emerald-400">
                    ${est.amount.toLocaleString()}
                  </span>
                </div>

                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    {est.customerName}
                  </p>
                  <p className="text-xs text-slate-400">{est.serviceName}</p>
                  {est.approvedByName && (
                    <p className="text-[11px] text-emerald-300 mt-1">
                      Signed by {est.approvedByName}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                  {est.status !== 'paid' && (
                    <button
                      type="button"
                      onClick={() => {
                        dataService.markEstimatePaid(tenant.id, est.id);
                        pushToast({
                          title: `+$${est.amount} Payment Received!`,
                          description: 'Added to Gained Revenue.',
                        });
                      }}
                      className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Mark Paid
                    </button>
                  )}
                  {portalUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(portalUrl);
                        setCopiedId(est.id);
                        pushToast({ title: 'Customer Job Portal link copied' });
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="px-3 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-400/35 text-xs text-violet-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === est.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Portal
                    </button>
                  )}
                  {dataService.getWorkspaceIntegration(tenant.id).gmail.connected && (
                    <button
                      type="button"
                      onClick={async () => {
                        const gmail = dataService.getWorkspaceIntegration(tenant.id).gmail;
                        const bodyText = `Hi ${est.customerName},\n\nHere is your estimate from ${tenant.name} for ${est.serviceName}: $${est.amount}.${portalUrl ? `\n\nReview & approve online: ${portalUrl}` : ''}\n\n${gmail.signature}`;
                        await fetch('/api/integrations/gmail/send', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            tenantId: tenant.id,
                            to: `${est.customerName.toLowerCase().replace(/\s+/g, '.')}@example.com`,
                            fromEmail: gmail.connectedEmail || `${tenant.slug}@gmail.com`,
                            fromName: gmail.fromName || tenant.name,
                            subject: `Estimate: ${est.serviceName} ($${est.amount}) — ${tenant.name}`,
                            bodyText,
                          }),
                        });
                        if (est.conversationId) {
                          dataService.sendEmailMessage(tenant.id, est.conversationId, {
                            subject: `Estimate: ${est.serviceName} ($${est.amount})`,
                            body: bodyText,
                            fromEmail: gmail.connectedEmail || `${tenant.slug}@gmail.com`,
                            deliveryStatus: 'Sent via Gmail',
                          });
                        }
                        pushToast({
                          title: `Estimate emailed via Gmail to ${est.customerName}`,
                        });
                      }}
                      className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Gmail
                    </button>
                  )}
                  {est.conversationId && (
                    <button
                      type="button"
                      onClick={() => onNavigate('inbox', est.conversationId)}
                      className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-slate-200 cursor-pointer"
                    >
                      View Chat
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DatabaseReactivationView({ tenant }: { tenant: Tenant }) {
  const { db, pushToast } = usePocketDesk();
  const contacts = useMemo(
    () => dataService.getReactivationContacts(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const [seasonTopic, setSeasonTopic] = useState('Winter Salt & Protection Reset');
  const [blastSms, setBlastSms] = useState('');
  const [generating, setGenerating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  const projectedRoi = useMemo(
    () =>
      contacts
        .filter((c) => c.status === 'idle')
        .reduce((sum, c) => sum + Math.round(c.estimatedValue * 0.35), 0),
    [contacts]
  );

  async function handleGenerateBlast() {
    setGenerating(true);
    const sms = await geminiService.generateReactivationBlast(tenant, seasonTopic);
    setBlastSms(sms);
    setGenerating(false);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#11131D]/90 border border-amber-500/30 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
            Lab Expansion Module
          </span>
          <h2 className="font-display text-lg font-bold text-slate-50 mt-1 flex items-center gap-2">
            <Users className="w-5 h-5 text-violet-400" />
            Database Reactivation Engine
          </h2>
          <p className="text-xs text-slate-400">
            Turn past customers who have not booked in 6+ months into instant repeat jobs.
          </p>
        </div>

        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-2.5 text-right">
          <p className="text-[10px] font-mono-num uppercase text-emerald-300">
            Projected Win-Back ROI
          </p>
          <p className="font-mono-num text-xl font-bold text-emerald-400">
            +${projectedRoi.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">
            AI Seasonal Win-Back SMS
          </h3>
          <input
            type="text"
            value={seasonTopic}
            onChange={(e) => setSeasonTopic(e.target.value)}
            className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="button"
            onClick={handleGenerateBlast}
            disabled={generating}
            className="w-full py-2 rounded-xl bg-violet-600/30 hover:bg-violet-600/50 border border-violet-400/40 text-xs font-semibold text-violet-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {generating ? 'Drafting Offer...' : 'Generate AI Win-Back Offer'}
          </button>
          {blastSms && (
            <textarea
              rows={3}
              value={blastSms}
              onChange={(e) => setBlastSms(e.target.value)}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl p-3 text-xs text-slate-100 resize-none"
            />
          )}
          <button
            type="button"
            onClick={() => {
              const count = dataService.runReactivationBlast(tenant.id);
              pushToast({
                title: `Win-Back Blast Sent (${count} contacts)`,
                description: 'Watch replies arrive in Inbox.',
              });
            }}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Launch Win-Back Blast
          </button>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">
              Dormant Past Customers ({contacts.length})
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newName.trim()) return;
                dataService.addReactivationContact(tenant.id, {
                  name: newName.trim(),
                  phone: newPhone.trim() || '+1 (403) 555-0190',
                  lastService: tenant.services[0]?.name || 'Previous Service',
                  monthsAgo: 8,
                  estimatedValue: tenant.services[0]?.defaultPrice || 280,
                });
                setNewName('');
                setNewPhone('');
                pushToast({ title: 'Past customer imported' });
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Import name..."
                className="w-32 bg-[#07080D] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          <div className="space-y-2">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="rounded-xl bg-white/[0.03] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-100">{c.name}</p>
                  <p className="text-[11px] text-slate-400">
                    {c.lastService} · {c.monthsAgo} months ago ·{' '}
                    <span className="font-mono-num text-emerald-400">
                      ${c.estimatedValue}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${
                      c.status === 'rebooked'
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : c.status === 'messaged'
                        ? 'bg-violet-500/15 border-violet-500/35 text-violet-300'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {c.status}
                  </span>
                  {c.status !== 'rebooked' && (
                    <button
                      type="button"
                      onClick={() => {
                        dataService.markReactivationRebooked(tenant.id, c.id);
                        pushToast({
                          title: `${c.name} rebooked (+$${c.estimatedValue})`,
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-medium text-emerald-300 cursor-pointer"
                    >
                      Mark Rebooked
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CrewDispatchView({ tenant }: { tenant: Tenant }) {
  const { db, pushToast } = usePocketDesk();
  const crew = useMemo(
    () => dataService.getCrewMembers(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#11131D]/90 border border-amber-500/30 p-5">
        <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
          Lab Expansion Module
        </span>
        <h2 className="font-display text-lg font-bold text-slate-50 mt-1 flex items-center gap-2">
          <Truck className="w-5 h-5 text-violet-400" />
          Multi-Crew Dispatch Board
        </h2>
        <p className="text-xs text-slate-400">
          Click any crew rig to cycle status (Available → En Route → On Job).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {crew.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[11px] text-slate-400">
                {m.vehicle}
              </span>
              <span
                className={`text-[10px] font-mono-num uppercase px-2.5 py-0.5 rounded-full border ${
                  m.status === 'available'
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : m.status === 'en_route'
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                    : 'bg-violet-500/15 border-violet-500/35 text-violet-300'
                }`}
              >
                {m.status.replace('_', ' ')}
              </span>
            </div>
            <div>
              <p className="font-display text-base font-bold text-slate-100">
                {m.name}
              </p>
              <p className="text-xs text-slate-400">{m.role}</p>
            </div>
            <div className="rounded-xl bg-[#07080D]/80 border border-white/10 p-3 text-xs">
              <p className="text-slate-200">{m.assignedJob}</p>
              <p className="font-mono-num text-[11px] text-emerald-400 mt-1">
                {m.eta}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                dataService.cycleCrewStatus(m.id);
                pushToast({ title: `Updated ${m.name} dispatch status` });
              }}
              className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-slate-100 cursor-pointer"
            >
              Cycle Status
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function VoiceReceptionistView({ tenant }: { tenant: Tenant }) {
  const { pushToast } = usePocketDesk();
  const [callerPrompt, setCallerPrompt] = useState('');
  const [transcript, setTranscript] = useState<string | null>(null);

  return (
    <div className="rounded-2xl bg-[#11131D]/90 border border-amber-500/30 p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
            Lab Expansion Module
          </span>
          <h2 className="font-display text-lg font-bold text-slate-50 mt-1 flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-violet-400" />
            AI Voice Receptionist Script Preview
          </h2>
          <p className="text-xs text-slate-400">
            Preview how natural voice answering qualifies a live caller before texting them a booking link.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-3">
          <label className="block text-xs text-slate-300">
            Caller Question Prompt
          </label>
          <textarea
            rows={3}
            value={callerPrompt}
            onChange={(e) => setCallerPrompt(e.target.value)}
            placeholder={`Ask a question a caller might ask ${tenant.name}...`}
            className="w-full bg-[#07080D] border border-white/15 rounded-xl p-3 text-xs text-slate-100 resize-none"
          />
          <button
            type="button"
            onClick={() => {
              setTranscript(
                `"Thanks for calling ${tenant.name}! Our crew is out on a job right now, so I can get you quoted right here. ${
                  tenant.services[0]
                    ? `For ${tenant.services[0].name}, pricing runs ${tenant.services[0].priceRange}.`
                    : ''
                } I just texted a booking link to your phone — want me to check our next open window?"`
              );
              pushToast({ title: 'AI Voice response preview updated' });
            }}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
          >
            Preview Voice Response
          </button>
        </div>

        <div className="rounded-xl bg-[#07080D]/90 border border-white/10 p-4">
          <p className="text-[11px] font-mono-num uppercase text-violet-300 mb-2">
            Voice Response Preview
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            {transcript ||
              'Enter a caller question and click "Preview Voice Response" to review your configured script.'}
          </p>
        </div>
      </div>
    </div>
  );
}

export function MaintenanceClubsView({ tenant }: { tenant: Tenant }) {
  const { db, pushToast } = usePocketDesk();
  const members = useMemo(
    () => dataService.getMaintenanceClubs(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const [name, setName] = useState('');
  const [plan, setPlan] = useState('Monthly Maintenance Club');
  const [price, setPrice] = useState('129');

  const mrr = members.reduce((sum, m) => sum + m.monthlyPrice, 0);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#11131D]/90 border border-amber-500/30 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
            Lab Expansion Module
          </span>
          <h2 className="font-display text-lg font-bold text-slate-50 mt-1 flex items-center gap-2">
            <Repeat className="w-5 h-5 text-emerald-400" />
            Recurring Maintenance Clubs
          </h2>
        </div>
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-2 text-right">
          <p className="text-[10px] font-mono-num uppercase text-emerald-300">
            Club Recurring Revenue
          </p>
          <p className="font-mono-num text-xl font-bold text-emerald-400">
            ${mrr}/mo
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            const nextDate = new Date(
              Date.now() + 30 * 24 * 60 * 60 * 1000
            ).toLocaleDateString([], {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            dataService.addMaintenanceClubMember(tenant.id, {
              customerName: name.trim(),
              planName: plan,
              monthlyPrice: Number(price) || 129,
              nextVisitDate: nextDate,
            });
            setName('');
            pushToast({ title: 'Added member to Maintenance Club' });
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Customer name..."
            className="bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
          />
          <input
            type="text"
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            className="bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
          />
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-24 bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            + Add Member
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {members.map((m) => (
            <div
              key={m.id}
              className="rounded-xl bg-white/[0.03] border border-white/10 p-4 flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-semibold text-slate-100">
                  {m.customerName}
                </p>
                <p className="text-xs text-slate-400">
                  {m.planName} · Next visit {m.nextVisitDate}
                </p>
              </div>
              <span className="font-mono-num text-sm font-bold text-emerald-400">
                ${m.monthlyPrice}/mo
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
