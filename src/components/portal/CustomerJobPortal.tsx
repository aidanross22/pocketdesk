'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileSignature,
  MapPin,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  Truck,
  Camera,
  Phone,
  ArrowLeft,
  Check,
  Copy,
} from 'lucide-react';
import { PocketDeskLogo } from '@/components/ui/PocketDeskLogo';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { buildBookingUrl } from '@/lib/domains';
import { EstimateInvoice } from '@/types/pocketdesk';

interface CustomerJobPortalProps {
  token: string;
  initialTab?: string;
}

const JOB_STEPS: { key: string; label: string }[] = [
  { key: 'pending', label: 'Requested' },
  { key: 'confirmed', label: 'Scheduled' },
  { key: 'on_my_way', label: 'On My Way' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

export function CustomerJobPortal({ token, initialTab }: CustomerJobPortalProps) {
  const { db, pushToast } = usePocketDesk();
  const [selectedTierByEst, setSelectedTierByEst] = useState<Record<string, string>>({});
  const [signerNameByEst, setSignerNameByEst] = useState<Record<string, string>>({});
  const [approvingEstId, setApprovingEstId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'review'>(
    initialTab === 'review' ? 'review' : 'overview'
  );
  const [rating, setRating] = useState<number>(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackResult, setFeedbackResult] = useState<{
    privateShield: boolean;
    reviewLink?: string;
  } | null>(null);
  const [copiedReview, setCopiedReview] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const portal = useMemo(
    () => dataService.getPortalDataByToken(token),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, token]
  );

  if (!portal) {
    return (
      <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] flex items-center justify-center p-4 dot-grid-bg">
        <div className="w-full max-w-md rounded-3xl bg-[#11131D]/95 border border-white/15 p-7 text-center space-y-4">
          <div className="flex justify-center">
            <PocketDeskLogo size={32} />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-50">
            Job Portal Link Unavailable
          </h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            This portal link could not be matched to an active job or estimate on this browser yet. Please double-check the link from your SMS or contact the service team directly.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-violet-300 hover:text-violet-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Pocket Desk
          </Link>
        </div>
      </div>
    );
  }

  const { tenant, appointment, estimates, paymentLink, paymentLabel } = portal;
  const activeStepIdx = appointment
    ? Math.max(
        0,
        JOB_STEPS.findIndex((s) => s.key === appointment.status)
      )
    : 0;

  const canReschedule = (() => {
    if (!appointment) return true;
    const msUntilStart = new Date(appointment.startsAt).getTime() - nowMs;
    const minWindowMs = (tenant.rescheduleWindowHours ?? 24) * 60 * 60 * 1000;
    return msUntilStart >= minWindowMs || appointment.status === 'pending';
  })();

  const hasPhotos =
    (appointment?.beforePhotos?.length || 0) > 0 ||
    (appointment?.afterPhotos?.length || 0) > 0;

  function handleApproveEstimate(est: EstimateInvoice) {
    const signer = (signerNameByEst[est.id] || '').trim();
    if (!signer) {
      pushToast({
        tone: 'warning',
        title: 'Enter your full name to sign',
        description: 'Type your name in the signature box to approve this quote.',
      });
      return;
    }
    const defaultTierId =
      est.tiers?.find((t) => t.recommended)?.id || est.tiers?.[0]?.id;
    const chosenTierId = selectedTierByEst[est.id] || defaultTierId;
    setApprovingEstId(est.id);
    const res = dataService.approveEstimateViaPortal(
      token,
      est.id,
      chosenTierId,
      signer
    );
    setApprovingEstId(null);
    if (res.ok) {
      pushToast({
        title: 'Estimate Approved!',
        description: `Signed by ${signer}. ${tenant.name} has been notified.`,
      });
    } else {
      pushToast({
        tone: 'error',
        title: 'Could not approve estimate',
        description: res.error,
      });
    }
  }

  function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      pushToast({
        tone: 'warning',
        title: 'Select a star rating',
        description: 'Tap 1 to 5 stars so we know how your service went.',
      });
      return;
    }
    const res = dataService.submitPortalReviewFeedback(
      token,
      rating,
      feedbackText
    );
    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: 'Could not submit feedback',
        description: res.error,
      });
      return;
    }
    setFeedbackResult({
      privateShield: res.privateShield,
      reviewLink: res.reviewLink,
    });
    pushToast({
      title: res.privateShield
        ? 'Private Feedback Sent to Owner'
        : 'Thank you for the 5-star feedback!',
      description: res.privateShield
        ? 'Our manager received your message directly and will make it right.'
        : 'One quick tap below lets you share it on Google.',
    });
  }

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] py-8 px-4 dot-grid-bg print:bg-white print:text-slate-900">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Top Bar */}
        <div className="flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2.5">
            <PocketDeskLogo size={26} />
            <div>
              <p className="font-display font-bold text-sm text-slate-50 leading-tight">
                {tenant.name}
              </p>
              <p className="text-[11px] text-slate-400">
                Customer Job Portal · {tenant.city}
              </p>
            </div>
          </div>
          {tenant.phone && (
            <a
              href={`tel:${tenant.phone}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-slate-200"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              Call Crew
            </a>
          )}
        </div>

        {/* Navigation Pill */}
        <div className="flex gap-2 p-1 rounded-2xl bg-[#11131D] border border-white/10 w-fit print:hidden">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Job & Estimate
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('review')}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'review'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            Leave Feedback
          </button>
        </div>

        {/* ON MY WAY LIVE BANNER */}
        {appointment?.status === 'on_my_way' && (
          <div className="rounded-3xl bg-emerald-500/15 border border-emerald-400/40 p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-400/40">
                <span className="absolute inline-flex h-full w-full rounded-2xl bg-emerald-400/30 animate-ping" />
                <Truck className="w-5 h-5 text-emerald-300 relative" />
              </div>
              <div>
                <p className="text-[11px] font-mono-num uppercase tracking-wider text-emerald-300 font-semibold">
                  On My Way · Live Arrival
                </p>
                <p className="font-display text-lg font-bold text-slate-50">
                  {appointment.techName || 'Your Crew'} arrives in ~{appointment.etaMins || 15} mins
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-500/25 text-emerald-200 font-mono-num text-xs font-bold shrink-0">
              ETA {appointment.etaMins || 15}m
            </span>
          </div>
        )}

        {activeTab === 'overview' && (
          <>
            {/* Appointment Status Card */}
            {appointment && (
              <div className="rounded-3xl bg-[#11131D]/95 border border-white/10 p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono-num text-[11px] uppercase tracking-wider text-violet-300">
                      Live Job Status
                    </p>
                    <h1 className="font-display text-2xl font-bold text-slate-50 mt-0.5">
                      {appointment.serviceName}
                    </h1>
                    <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        {new Date(appointment.startsAt).toLocaleString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                      {appointment.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" />
                          {appointment.location}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-num text-xl font-bold text-emerald-400">
                      ${appointment.price.toLocaleString()}
                    </p>
                    {appointment.depositPaid ? (
                      <p className="text-[11px] text-emerald-300 font-mono-num">
                        ${appointment.depositPaid.toLocaleString()} deposit paid
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Progress Stepper */}
                <div className="grid grid-cols-5 gap-1.5 pt-2">
                  {JOB_STEPS.map((st, idx) => {
                    const done = idx <= activeStepIdx;
                    const current = idx === activeStepIdx;
                    return (
                      <div key={st.key} className="space-y-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            current
                              ? appointment.status === 'on_my_way'
                                ? 'bg-emerald-400'
                                : 'bg-violet-500'
                              : done
                              ? 'bg-emerald-500/70'
                              : 'bg-white/10'
                          }`}
                        />
                        <p
                          className={`text-[10px] font-medium truncate ${
                            current ? 'text-slate-100' : done ? 'text-emerald-300/90' : 'text-slate-500'
                          }`}
                        >
                          {st.label}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Reschedule Link */}
                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 print:hidden">
                  {canReschedule ? (
                    <a
                      href={buildBookingUrl(tenant.slug)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-violet-200"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Need a different time? Reschedule Online
                    </a>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      Inside {tenant.rescheduleWindowHours}h reschedule window — call {tenant.phone || tenant.name} for changes.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs text-slate-200 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Receipt
                  </button>
                </div>
              </div>
            )}

            {/* Estimates & Interactive Tiered Approval */}
            {estimates.map((est) => {
              const hasTiers = Boolean(est.tiers && est.tiers.length > 0);
              const selectedTierId =
                selectedTierByEst[est.id] ||
                est.selectedTierId ||
                est.tiers?.find((t) => t.recommended)?.id ||
                est.tiers?.[0]?.id;
              const isPaid = est.status === 'paid';
              const isApproved = est.status === 'approved' || isPaid;

              return (
                <div
                  key={est.id}
                  className="rounded-3xl bg-[#11131D]/95 border border-white/10 p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-mono-num text-[11px] uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                        <FileSignature className="w-3.5 h-3.5" />
                        {est.isDeposit ? 'Deposit Invoice' : hasTiers ? '3-Tier Proposal (Good / Better / Best)' : 'Sent Estimate'}
                      </p>
                      <h2 className="font-display text-lg font-bold text-slate-50 mt-0.5">
                        {est.serviceName}
                      </h2>
                      {est.photoQuoteSummary && (
                        <p className="text-xs text-slate-400 mt-1">
                          Photo Assessment: {est.photoQuoteSummary}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide border ${
                        isPaid
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : isApproved
                          ? 'bg-violet-500/15 border-violet-500/35 text-violet-300'
                          : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                      }`}
                    >
                      {isPaid ? 'Paid' : isApproved ? 'Approved' : 'Awaiting Approval'}
                    </span>
                  </div>

                  {/* Tier Picker */}
                  {hasTiers && est.tiers && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {est.tiers.map((tier) => {
                        const selected = selectedTierId === tier.id;
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            disabled={isApproved}
                            onClick={() =>
                              setSelectedTierByEst((prev) => ({
                                ...prev,
                                [est.id]: tier.id,
                              }))
                            }
                            className={`text-left rounded-2xl p-4 border transition-all cursor-pointer disabled:cursor-default ${
                              selected
                                ? 'bg-violet-600/20 border-violet-400 shadow-[0_0_24px_-8px_rgba(124,58,237,0.7)]'
                                : 'bg-white/[0.02] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-slate-100">
                                {tier.name}
                              </span>
                              {(tier.badge || tier.recommended) && (
                                <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                  {tier.badge || 'Popular'}
                                </span>
                              )}
                            </div>
                            <p className="font-mono-num text-xl font-bold text-emerald-400 mt-1.5">
                              ${tier.total.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                              {tier.description}
                            </p>
                            {tier.lineItems.length > 0 && (
                              <ul className="mt-2.5 space-y-1 border-t border-white/10 pt-2">
                                {tier.lineItems.map((li) => (
                                  <li
                                    key={li.id}
                                    className="text-[11px] text-slate-300 flex items-center gap-1"
                                  >
                                    <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                                    <span className="truncate">{li.description}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Single Line Items */}
                  {!hasTiers && est.lineItems && est.lineItems.length > 0 && (
                    <div className="rounded-2xl bg-white/[0.02] border border-white/10 divide-y divide-white/10">
                      {est.lineItems.map((li) => (
                        <div
                          key={li.id}
                          className="flex items-center justify-between px-4 py-2.5 text-xs"
                        >
                          <span className="text-slate-200">
                            {li.qty}× {li.description}
                          </span>
                          <span className="font-mono-num text-slate-300">
                            ${(li.qty * li.unitPrice).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* E-Sign Approval Box */}
                  {!isApproved && !est.isDeposit && (
                    <div className="rounded-2xl bg-[#07080D] border border-white/10 p-4 space-y-3 print:hidden">
                      <p className="text-xs font-medium text-slate-200">
                        Approve & E-Sign this Estimate
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          value={signerNameByEst[est.id] || ''}
                          onChange={(e) =>
                            setSignerNameByEst((prev) => ({
                              ...prev,
                              [est.id]: e.target.value,
                            }))
                          }
                          placeholder="Type your full name to sign"
                          className="flex-1 bg-[#11131D] border border-white/15 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                        />
                        <button
                          type="button"
                          disabled={approvingEstId === est.id}
                          onClick={() => handleApproveEstimate(est)}
                          className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {approvingEstId === est.id ? 'Approving...' : 'Approve & Sign'}
                        </button>
                      </div>
                    </div>
                  )}

                  {isApproved && est.approvedByName && (
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2 text-xs text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        Approved & signed by <strong>{est.approvedByName}</strong>
                        {est.amount ? ` · $${est.amount.toLocaleString()}` : ''}
                      </span>
                    </div>
                  )}

                  {/* Payment Link */}
                  {!isPaid && (est.paymentLink || paymentLink) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 print:hidden">
                      <div>
                        <p className="text-xs font-semibold text-slate-100">
                          {est.isDeposit ? 'Pay Booking Deposit to Lock In Slot' : 'Ready to Pay Invoice'}
                        </p>
                        <p className="font-mono-num text-sm text-emerald-400 font-bold">
                          ${est.amount.toLocaleString()}
                        </p>
                      </div>
                      <a
                        href={est.paymentLink || paymentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <CreditCard className="w-4 h-4" />
                        {paymentLabel || 'Pay Now'}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Before & After Photo Gallery */}
            {hasPhotos && appointment && (
              <div className="rounded-3xl bg-[#11131D]/95 border border-white/10 p-6 space-y-4">
                <p className="font-mono-num text-[11px] uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" />
                  Before & After Job Photos
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-300">Before</p>
                    <div className="grid grid-cols-2 gap-2">
                      {(appointment.beforePhotos || []).map((src, i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`b-${i}`}
                          src={src}
                          alt={`Before photo ${i + 1}`}
                          className="w-full h-32 object-cover rounded-xl border border-white/10"
                        />
                      ))}
                      {(appointment.beforePhotos || []).length === 0 && (
                        <div className="col-span-2 h-24 rounded-xl bg-white/[0.02] border border-dashed border-white/10 flex items-center justify-center text-[11px] text-slate-500">
                          No before photos uploaded
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-emerald-300">After</p>
                    <div className="grid grid-cols-2 gap-2">
                      {(appointment.afterPhotos || []).map((src, i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`a-${i}`}
                          src={src}
                          alt={`After photo ${i + 1}`}
                          className="w-full h-32 object-cover rounded-xl border border-emerald-500/20"
                        />
                      ))}
                      {(appointment.afterPhotos || []).length === 0 && (
                        <div className="col-span-2 h-24 rounded-xl bg-white/[0.02] border border-dashed border-white/10 flex items-center justify-center text-[11px] text-slate-500">
                          Crew will upload upon completion
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* REVIEW / PRIVATE FEEDBACK SHIELD TAB */}
        {activeTab === 'review' && (
          <div className="rounded-3xl bg-[#11131D]/95 border border-white/10 p-6 space-y-5">
            <div>
              <p className="font-mono-num text-[11px] uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Quick Job Feedback
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-50 mt-1">
                How did {tenant.name} do?
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Tap a star rating below — it takes less than 15 seconds.
              </p>
            </div>

            {feedbackResult ? (
              feedbackResult.privateShield ? (
                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
                    <ShieldAlert className="w-5 h-5" />
                    Thank you — sent privately to our owner
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    We appreciate the honest feedback. We routed this directly to the owner at {tenant.name} so they can follow up and make it right personally.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    Awesome! Mind sharing that on Google?
                  </div>
                  <p className="text-xs text-slate-300">
                    Your {rating}-star review helps local homeowners find {tenant.name}.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {feedbackText.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(feedbackText.trim());
                          setCopiedReview(true);
                          pushToast({ title: 'Review text copied' });
                          setTimeout(() => setCopiedReview(false), 1800);
                        }}
                        className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedReview ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedReview ? 'Copied!' : 'Copy My Comment'}
                      </button>
                    )}
                    {feedbackResult.reviewLink && (
                      <a
                        href={feedbackResult.reviewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        Post on Google Reviews
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              )
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div className="flex items-center justify-center gap-2 py-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-2 rounded-xl transition-transform hover:scale-110 cursor-pointer"
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={`w-9 h-9 transition-colors ${
                          star <= rating
                            ? rating <= 3
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-emerald-400 fill-emerald-400'
                            : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                {rating > 0 && rating <= 3 && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>
                      Tell us what missed the mark — this goes privately straight to the business owner so we can fix it fast.
                    </span>
                  </div>
                )}

                <textarea
                  rows={3}
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder={
                    rating > 0 && rating <= 3
                      ? 'How can we make this right for you?'
                      : 'Tell neighbors what stood out about the service...'
                  }
                  className="w-full bg-[#07080D] border border-white/15 rounded-2xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-none"
                />

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white cursor-pointer"
                >
                  {rating > 0 && rating <= 3
                    ? 'Send Private Message to Owner'
                    : 'Continue to Leave Review'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
