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
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { Tenant, WorkspaceView } from '@/types/pocketdesk';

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

  async function handleDraftReply(reviewId: string) {
    const rev = reviews.find((r) => r.id === reviewId);
    if (!rev) return;
    setDraftingId(reviewId);
    const reply = await geminiService.draftReviewReply(tenant, rev);
    setDrafts((prev) => ({ ...prev, [reviewId]: reply }));
    setDraftingId(null);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Booked/Completed Jobs + 1-Tap Review Blast */}
      <div className="lg:col-span-6 rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-50">
              Booked & Completed Jobs
            </h2>
            <p className="text-xs text-slate-400">
              1-tap 5-Star Review ask sends your Google review link over SMS.
            </p>
          </div>
          <span className="font-mono-num text-xs px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
            {tenant.stats.fiveStarReviewsCount} Reviews
          </span>
        </div>

        <div className="space-y-2.5">
          {appointments.map((apt) => (
            <div
              key={apt.id}
              className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-semibold text-slate-100">
                  {apt.customerName} · {apt.serviceName}
                </p>
                <p className="font-mono-num text-[11px] text-slate-400 mt-0.5">
                  ${apt.price} ·{' '}
                  {new Date(apt.startsAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  dataService.incrementFiveStarReview(tenant.id);
                  pushToast({
                    title: `1-Tap Review Ask sent to ${apt.customerName}`,
                    description: '5-Star Reviews count updated.',
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-violet-600/80 hover:bg-violet-500 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                Request 5-Star Review
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Right: AI Review Reply Panel */}
      <div className="lg:col-span-6 rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            Google Reviews & AI Review Reply
          </h2>
          <p className="text-xs text-slate-400">
            Auto-draft authentic owner replies to boost local Google Maps ranking.
          </p>
        </div>

        <div className="space-y-3">
          {reviews.map((rev) => {
            const draftText = drafts[rev.id] ?? rev.aiReplyDraft ?? '';
            return (
              <div
                key={rev.id}
                className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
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
      </div>
    </div>
  );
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
  const [amount, setAmount] = useState('290');
  const [serviceName, setServiceName] = useState(
    tenant.services[0]?.name || 'Signature Package'
  );

  function handleSendEstimate(e: React.FormEvent) {
    e.preventDefault();
    const targetConv = convs.find((c) => c.id === convId) ?? convs[0];
    if (!targetConv) return;
    dataService.createAndSendEstimate(tenant.id, {
      conversationId: targetConv.id,
      customerName: targetConv.contactName,
      serviceName,
      amount: Math.max(10, Number(amount) || 290),
    });
    pushToast({
      title: `Sent $${amount} Text-to-Pay Estimate`,
      description: `Dropped into ${targetConv.contactName}'s chat.`,
    });
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-400" />
            Quote-to-Cash & Text-to-Pay
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Send 1-tap mobile estimates and collect deposits right inside SMS threads.
          </p>
        </div>

        <form onSubmit={handleSendEstimate} className="flex flex-wrap gap-2">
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
          <input
            type="text"
            value={serviceName}
            onChange={(e) => setServiceName(e.target.value)}
            className="bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
          />
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-24 bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
          >
            Send Text-to-Pay
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {estimates.map((est) => (
          <div
            key={est.id}
            className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-[10px] font-mono-num uppercase px-2.5 py-0.5 rounded-full border ${
                  est.status === 'paid'
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : est.status === 'approved'
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                    : 'bg-violet-500/15 border-violet-500/35 text-violet-300'
                }`}
              >
                {est.status}
              </span>
              <span className="font-mono-num text-lg font-bold text-emerald-400">
                ${est.amount}
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-100">
                {est.customerName}
              </p>
              <p className="text-xs text-slate-400">{est.serviceName}</p>
            </div>
            <div className="flex gap-2 pt-2 border-t border-white/10">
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
                  Simulate Paid
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('inbox', est.conversationId)}
                className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-slate-200 cursor-pointer"
              >
                View Chat
              </button>
            </div>
          </div>
        ))}
      </div>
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
  const [callerPrompt, setCallerPrompt] = useState(
    'Hi, do you guys do mobile ceramic coating on a 2024 F-150 this Friday?'
  );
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
            AI Voice Receptionist Simulator
          </h2>
          <p className="text-xs text-slate-400">
            Test how natural voice answering qualifies a live caller before texting them a booking link.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-3">
          <label className="block text-xs text-slate-300">
            Simulated Caller Question
          </label>
          <textarea
            rows={3}
            value={callerPrompt}
            onChange={(e) => setCallerPrompt(e.target.value)}
            className="w-full bg-[#07080D] border border-white/15 rounded-xl p-3 text-xs text-slate-100 resize-none"
          />
          <button
            type="button"
            onClick={() => {
              setTranscript(
                `"Thanks for calling ${tenant.name}! Our crew is out on a job right now, so I can get you quoted right here. For ${tenant.services[0]?.name || 'our signature service'}, pricing runs ${tenant.services[0]?.priceRange || '$240–$340'}. I just texted a 10-second booking link to your phone—want me to hold Friday at 10 AM?"`
              );
              pushToast({ title: 'AI Voice Receptionist call simulated' });
            }}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
          >
            Run Voice Call Simulation
          </button>
        </div>

        <div className="rounded-xl bg-[#07080D]/90 border border-white/10 p-4">
          <p className="text-[11px] font-mono-num uppercase text-violet-300 mb-2">
            Voice Response Transcript
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            {transcript ||
              'Click "Run Voice Call Simulation" to preview natural voice handling.'}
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
            dataService.addMaintenanceClubMember(tenant.id, {
              customerName: name.trim(),
              planName: plan,
              monthlyPrice: Number(price) || 129,
              nextVisitDate: 'Jan 12, 2027',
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
