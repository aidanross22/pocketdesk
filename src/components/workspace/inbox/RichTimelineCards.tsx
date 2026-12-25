'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Bot,
  CalendarCheck2,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Languages,
  ListTodo,
  Lock,
  Mail,
  MessageSquareReply,
  Pause,
  Pencil,
  PhoneCall,
  PhoneMissed,
  Pin,
  Play,
  ShieldAlert,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
  Video,
  XCircle,
} from 'lucide-react';
import { buildPortalUrl } from '@/lib/domains';
import {
  Conversation,
  EstimateInvoice,
  Message,
  MessageDeliveryState,
} from '@/types/pocketdesk';

function formatSecs(secs?: number): string {
  const safe = Math.max(0, Math.round(secs || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseDurationFromBody(body: string): number {
  const match = body.match(/(\d+)\s*s\b/i);
  if (match) return Number(match[1]);
  const mMatch = body.match(/(\d+)\s*m(?:in)?\b/i);
  if (mMatch) return Number(mMatch[1]) * 60;
  return 0;
}

const WAVEFORM_BARS = [
  28, 52, 40, 74, 88, 60, 35, 68, 92, 54, 42, 78, 65, 38, 84, 58, 46, 70, 50,
  30, 62, 76, 48, 34,
];

function DeliveryTick({
  state,
}: {
  state?: MessageDeliveryState;
}) {
  if (!state || state === 'sent') {
    return (
      <span className="inline-flex items-center gap-0.5 text-zinc-500" title="Sent">
        <Check className="w-3 h-3" />
      </span>
    );
  }
  if (state === 'queued') {
    return (
      <span
        className="inline-flex items-center gap-0.5 text-amber-300/90"
        title="Queued / Scheduled"
      >
        <Clock className="w-3 h-3" />
      </span>
    );
  }
  if (state === 'delivered') {
    return (
      <span
        className="inline-flex items-center gap-0.5 text-zinc-400"
        title="Delivered"
      >
        <CheckCheck className="w-3 h-3" />
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-0.5 text-emerald-400"
      title="Read"
    >
      <CheckCheck className="w-3 h-3" />
    </span>
  );
}

interface SystemCardProps {
  message: Message;
  conversation: Conversation;
  estimates: EstimateInvoice[];
  formatTimestamp: (iso: string) => string;
  onCopy: (text: string, toastTitle: string) => void;
  onAddCallNote: (msg: Message) => void;
  onFollowUpSms: (msg: Message) => void;
  onOpenJobPrep: () => void;
  onResendPortal: (est: EstimateInvoice) => void;
}

export function RichSystemEventCard({
  message: m,
  conversation,
  estimates,
  formatTimestamp,
  onCopy,
  onAddCallNote,
  onFollowUpSms,
  onOpenJobPrep,
  onResendPortal,
}: SystemCardProps) {
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isCall =
    m.systemType === 'call_logged' ||
    m.systemType === 'missed_call' ||
    m.systemType === 'google_voice_synced';
  const isMissed =
    m.systemType === 'missed_call' || m.systemType === 'spam_blocked';
  const isPayment =
    m.systemType === 'payment_link_sent' || m.systemType === 'estimate_approved';
  const isBooking =
    m.systemType === 'appointment_confirmed' ||
    m.systemType === 'job_booked' ||
    m.systemType === 'on_my_way';

  const durationSecs = useMemo(
    () => m.durationSecs ?? parseDurationFromBody(m.body),
    [m.durationSecs, m.body]
  );

  const linkedEstimate = useMemo(() => {
    if (!isPayment) return undefined;
    if (m.estimateId) {
      return estimates.find((e) => e.id === m.estimateId);
    }
    return estimates.find(
      (e) =>
        e.conversationId === conversation.id &&
        m.body.includes(e.amount.toLocaleString())
    );
  }, [isPayment, m.estimateId, m.body, estimates, conversation.id]);

  // Call & Voicemail Card (Quo / OpenPhone Style)
  if (isCall) {
    const aiTakeaways = m.actionItems?.length
      ? m.actionItems
      : isMissed
      ? [
          `Send missed-call text-back confirming ${conversation.requestedService}`,
          `Confirm preferred window for ${conversation.contactName}`,
        ]
      : [
          `Follow up with SMS summary & booking link`,
          `Est. value logged at $${conversation.estimatedValue.toLocaleString()}`,
        ];

    const summaryText =
      m.transcriptSummary ||
      (isMissed
        ? 'No voicemail transcript captured yet. Auto-text rescue is ready for 1-click follow-up.'
        : 'Call logged to timeline. Connect recording webhook or add manual notes below for full AI recap.');

    return (
      <div
        className={`mx-auto w-full max-w-2xl rounded-2xl border p-3.5 text-xs space-y-2.5 ${
          isMissed
            ? 'bg-red-500/[0.06] border-red-500/25 text-red-100'
            : 'bg-[#0E1117] border-white/[0.08] text-slate-100'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                isMissed
                  ? 'bg-red-500/12 border-red-400/25 text-red-400'
                  : 'bg-sky-500/12 border-sky-400/25 text-[#38BDF8]'
              }`}
            >
              {isMissed ? (
                <PhoneMissed className="w-4 h-4" />
              ) : (
                <PhoneCall className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-[12px] text-slate-50 leading-snug">
                {m.body}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] font-mono-num text-slate-400 tabular-nums">
                {durationSecs > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#161B22] border border-white/[0.08] text-slate-200">
                    {formatSecs(durationSecs)}
                  </span>
                )}
                <span>{formatTimestamp(m.timestamp)}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTranscriptOpen((v) => !v)}
            className="px-2.5 py-1 rounded-lg pd-btn-secondary text-[10px] font-medium text-sky-300 inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <FileText className="w-3 h-3 text-[#38BDF8]" />
            AI Recap
            {transcriptOpen ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
        </div>

        {/* Sleek Dark-Glass Audio Media Bar + Scrubber */}
        <div className="rounded-xl bg-[#06070A] border border-white/[0.07] px-3 py-2.5 flex items-center gap-3">
          {m.recordingUrl ? (
            <audio
              ref={audioRef}
              src={m.recordingUrl}
              onEnded={() => setPlaying(false)}
              className="hidden"
            />
          ) : null}
          <button
            type="button"
            onClick={() => {
              if (m.recordingUrl && audioRef.current) {
                if (playing) {
                  audioRef.current.pause();
                  setPlaying(false);
                } else {
                  void audioRef.current.play();
                  setPlaying(true);
                }
              } else {
                setPlaying((v) => !v);
              }
            }}
            aria-label={playing ? 'Pause call audio' : 'Play call audio'}
            className="w-8 h-8 rounded-full bg-gradient-to-br from-[#38BDF8] to-[#2563EB] text-white flex items-center justify-center shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(56,189,248,0.6)] hover:brightness-110 transition-all"
          >
            {playing ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 ml-0.5" />
            )}
          </button>

          <div className="flex-1 space-y-1.5 min-w-0">
            <div className="flex items-center gap-[3px] h-5 overflow-hidden">
              {WAVEFORM_BARS.map((height, idx) => (
                <span
                  key={idx}
                  style={{ height: `${height}%` }}
                  className={`flex-1 max-w-[4px] rounded-full transition-colors ${
                    playing && idx < 11
                      ? 'bg-[#38BDF8]'
                      : m.recordingUrl
                      ? 'bg-sky-400/40'
                      : 'bg-white/[0.14]'
                  }`}
                />
              ))}
            </div>
            <div className="h-[2px] w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#2563EB] transition-all duration-500 ${
                  playing ? 'w-1/2' : 'w-0'
                }`}
              />
            </div>
          </div>

          <span className="font-mono-num text-[10px] text-slate-400 tabular-nums shrink-0">
            {m.recordingUrl ? formatSecs(durationSecs || 15) : 'No Audio'}
          </span>
        </div>

        {/* Expandable AI Call Transcript & Key Takeaways */}
        {transcriptOpen && (
          <div className="rounded-xl bg-[#090B10] border border-sky-400/20 p-3 space-y-2 text-[11px]">
            <p className="pd-eyebrow text-[#38BDF8]">AI Call Transcript &amp; Takeaways</p>
            <p className="text-slate-200 leading-relaxed">{summaryText}</p>
            <ul className="space-y-1 text-slate-300">
              {aiTakeaways.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <Sparkles className="w-3 h-3 text-[#38BDF8] mt-0.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => onAddCallNote(m)}
            className="px-2.5 py-1 rounded-lg pd-btn-secondary text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Lock className="w-3 h-3 text-amber-400" />
            Add Call Note
          </button>
          <button
            type="button"
            onClick={() => onFollowUpSms(m)}
            className="px-2.5 py-1 rounded-lg bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/30 text-[11px] font-medium text-sky-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <MessageSquareReply className="w-3 h-3 text-[#38BDF8]" />
            Follow-Up SMS
          </button>
        </div>
      </div>
    );
  }

  // Inline Interactive Estimate / Payment Card
  if (isPayment) {
    const amt = linkedEstimate?.amount ?? conversation.estimatedValue;
    const statusLabel = linkedEstimate
      ? linkedEstimate.status === 'paid'
        ? 'Paid'
        : linkedEstimate.status === 'approved'
        ? 'Approved'
        : linkedEstimate.status === 'sent'
        ? 'Sent'
        : 'Draft'
      : m.systemType === 'estimate_approved'
      ? 'Approved'
      : 'Sent';
    const portalUrl = linkedEstimate?.portalToken
      ? buildPortalUrl(linkedEstimate.portalToken)
      : '';
    const statusTone =
      statusLabel === 'Paid' || statusLabel === 'Approved'
        ? 'bg-emerald-500/20 border-emerald-400/35 text-emerald-200'
        : 'bg-amber-500/15 border-amber-400/35 text-amber-200';

    return (
      <div className="mx-auto w-full max-w-2xl rounded-2xl bg-[#121521]/90 border border-amber-400/25 p-3.5 text-xs space-y-2.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_10px_28px_-14px_rgba(0,0,0,0.65)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-zinc-100 truncate">
                {linkedEstimate?.serviceName || conversation.requestedService}
              </p>
              <p className="text-[10px] font-mono-num text-zinc-400 tabular-nums">
                {formatTimestamp(m.timestamp)}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="font-mono-num text-sm font-bold text-emerald-300 tabular-nums">
              ${amt.toLocaleString()}
            </p>
            <span
              className={`inline-block mt-0.5 px-2 py-0.5 rounded-full border text-[9px] font-mono-num uppercase font-semibold ${statusTone}`}
            >
              {statusLabel}
            </span>
          </div>
        </div>
        <p className="text-[11px] text-zinc-300">{m.body}</p>
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.07]">
          {portalUrl && (
            <button
              type="button"
              onClick={() => onCopy(portalUrl, 'Customer Portal link copied')}
              className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              Copy Portal Link
            </button>
          )}
          {linkedEstimate && (
            <button
              type="button"
              onClick={() => onResendPortal(linkedEstimate)}
              className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-[11px] text-sky-100 inline-flex items-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              Resend Link
            </button>
          )}
        </div>
      </div>
    );
  }

  // Booking / On My Way / General System Card
  return (
    <div
      className={`mx-auto w-full max-w-2xl rounded-2xl px-4 py-2.5 border text-xs space-y-2 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] ${
        m.systemType === 'spam_blocked'
          ? 'bg-red-500/10 border-red-500/30 text-red-200'
          : isBooking
          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
          : 'bg-amber-500/10 border-amber-500/30 text-amber-100'
      }`}
    >
      <div className="flex items-center gap-2">
        {m.systemType === 'on_my_way' ? (
          <Truck className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
        ) : m.systemType === 'spam_blocked' ? (
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-red-300" />
        ) : isBooking ? (
          <CalendarCheck2 className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="flex-1 leading-snug">{m.body}</span>
        <span className="font-mono-num text-[10px] opacity-70 shrink-0 tabular-nums">
          {formatTimestamp(m.timestamp)}
        </span>
      </div>

      {(m.meetLink || m.systemType === 'appointment_confirmed') && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-emerald-500/20">
          {m.meetLink && (
            <>
              <a
                href={m.meetLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px] inline-flex items-center gap-1"
              >
                <Video className="w-3 h-3" />
                Join Google Meet
              </a>
              <button
                type="button"
                onClick={() => onCopy(m.meetLink!, 'Google Meet link copied')}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] text-slate-100 inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                Copy Meet Link
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onOpenJobPrep}
            className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-[11px] text-zinc-100 inline-flex items-center gap-1 cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" />
            Open Job Prep
          </button>
        </div>
      )}
    </div>
  );
}

interface MessageBubbleProps {
  message: Message;
  quotedMessage?: Message;
  conversation: Conversation;
  isHQ: boolean;
  translating: boolean;
  photoQuoting: boolean;
  formatTimestamp: (iso: string) => string;
  onReplyQuote: (msg: Message) => void;
  onTranslate: (msg: Message) => void;
  onCreateTaskFromMsg: (msg: Message) => void;
  onCopy: (text: string, label: string) => void;
  onPhotoQuote: (msg: Message) => void;
  onTogglePin?: (msg: Message) => void;
  onEditMessage?: (msg: Message, nextBody: string) => void;
  onDeleteMessage?: (msg: Message) => void;
  onCancelScheduled?: (msg: Message) => void;
}

function renderBodyWithMentions(body: string, isNote: boolean) {
  if (!isNote || !body.includes('@')) return body;
  const parts = body.split(/(@[A-Za-z0-9._-]+(?:\s+[A-Za-z0-9._-]+)?)/g);
  return parts.map((part, idx) =>
    part.startsWith('@') ? (
      <span
        key={idx}
        className="px-1 py-0.5 rounded bg-amber-400/25 text-amber-100 font-semibold"
      >
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export function RichMessageBubble({
  message: m,
  quotedMessage,
  conversation,
  isHQ,
  translating,
  photoQuoting,
  formatTimestamp,
  onReplyQuote,
  onTranslate,
  onCreateTaskFromMsg,
  onCopy,
  onPhotoQuote,
  onTogglePin,
  onEditMessage,
  onDeleteMessage,
  onCancelScheduled,
}: MessageBubbleProps) {
  const isInbound = m.sender === 'inbound';
  const isAI = m.sender === 'ai';
  const isEmail = m.channel === 'Email';
  const isNote = m.channel === 'Internal Note';
  const initials = (conversation.contactName || 'PD').slice(0, 2).toUpperCase();
  const [editing, setEditing] = useState(false);
  const [draftBody, setDraftBody] = useState(m.body);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canEdit = Boolean(onEditMessage) && !isInbound && (!isEmail || Boolean(m.scheduledFor));

  return (
    <div
      id={`msg-${m.id}`}
      className={`group flex items-end gap-2.5 ${
        isInbound ? 'justify-start' : 'justify-end'
      }`}
    >
      {isInbound && (
        <div className="w-7 h-7 rounded-full bg-sky-500/20 border border-sky-400/35 flex items-center justify-center text-[10px] font-bold text-sky-100 shrink-0 mb-4">
          {initials}
        </div>
      )}

      <div
        className={`max-w-[80%] flex flex-col ${
          isInbound ? 'items-start' : 'items-end'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 mb-1 px-1">
          <span className="text-[11px] font-medium text-zinc-400 inline-flex items-center gap-1">
            {isAI && <Sparkles className="w-3 h-3 text-sky-400" />}
            {isEmail && <Mail className="w-3 h-3 text-sky-300" />}
            {isNote && <Lock className="w-3 h-3 text-amber-300" />}
            {isNote
              ? 'Internal Note'
              : isEmail
              ? `Email · ${m.deliveryStatus || 'Sent via Gmail'}`
              : isInbound
              ? conversation.contactName
              : isAI
              ? 'Pocket Desk AI'
              : isHQ
              ? 'Founder'
              : 'Owner'}
          </span>
          {m.pinned && (
            <span className="px-1.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-[9px] font-mono-num uppercase text-sky-200 inline-flex items-center gap-1">
              <Pin className="w-2.5 h-2.5" />
              Pinned
            </span>
          )}
          {m.scheduledFor && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-[9px] font-mono-num text-amber-200 inline-flex items-center gap-1">
              <Clock className="w-2.5 h-2.5" />
              Scheduled {formatTimestamp(m.scheduledFor)}
              {onCancelScheduled && (
                <button
                  type="button"
                  onClick={() => onCancelScheduled(m)}
                  title="Cancel scheduled send"
                  className="ml-0.5 text-amber-200 hover:text-red-300 cursor-pointer inline-flex items-center"
                >
                  <XCircle className="w-3 h-3" />
                </button>
              )}
            </span>
          )}
        </div>

        <div className="relative">
          {/* Hover Action Bar */}
          {!editing && (
            <div
              onMouseLeave={() => setConfirmDelete(false)}
              className={`opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute -top-7 z-10 flex items-center gap-0.5 rounded-lg bg-[#161B22] border border-white/[0.1] px-1 py-0.5 shadow-xl ${
                isInbound ? 'left-0' : 'right-0'
              }`}
            >
              <button
                type="button"
                onClick={() => onReplyQuote(m)}
                title="Reply / Quote"
                className="p-1 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-white cursor-pointer"
              >
                <MessageSquareReply className="w-3 h-3" />
              </button>
              {onTogglePin && (
                <button
                  type="button"
                  onClick={() => onTogglePin(m)}
                  title={m.pinned ? 'Unpin message' : 'Pin message'}
                  className={`p-1 rounded hover:bg-white/[0.08] cursor-pointer ${
                    m.pinned
                      ? 'text-sky-300'
                      : 'text-zinc-300 hover:text-sky-200'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                </button>
              )}
              {!isNote && (
                <button
                  type="button"
                  disabled={translating}
                  onClick={() => onTranslate(m)}
                  title="Translate"
                  className="p-1 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-sky-200 cursor-pointer disabled:opacity-50"
                >
                  <Languages className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onCreateTaskFromMsg(m)}
                title="Create Task from Message"
                className="p-1 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-emerald-200 cursor-pointer"
              >
                <ListTodo className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onCopy(m.body, 'Message copied')}
                title="Copy message"
                className="p-1 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-white cursor-pointer"
              >
                <Copy className="w-3 h-3" />
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftBody(m.body);
                    setEditing(true);
                  }}
                  title="Edit message"
                  className="p-1 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-amber-200 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
              {m.scheduledFor && onCancelScheduled && (
                <button
                  type="button"
                  onClick={() => onCancelScheduled(m)}
                  title="Cancel scheduled send"
                  className="p-1 rounded hover:bg-amber-500/20 text-amber-300 hover:text-amber-100 cursor-pointer"
                >
                  <XCircle className="w-3 h-3" />
                </button>
              )}
              {onDeleteMessage && (
                <button
                  type="button"
                  onClick={() => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                      return;
                    }
                    setConfirmDelete(false);
                    onDeleteMessage(m);
                  }}
                  title={confirmDelete ? 'Click again to confirm delete' : 'Delete message'}
                  className={`px-1 py-1 rounded text-[9.5px] font-semibold inline-flex items-center gap-0.5 cursor-pointer ${
                    confirmDelete
                      ? 'bg-red-500/30 text-red-100'
                      : 'hover:bg-red-500/20 text-zinc-300 hover:text-red-300'
                  }`}
                >
                  <Trash2 className="w-3 h-3" />
                  {confirmDelete && <span>Del?</span>}
                </button>
              )}
            </div>
          )}

          <div
            className={`rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed border shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] ${
              m.pinned ? 'ring-1 ring-sky-400/50' : ''
            } ${
              isNote
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-100'
                : isEmail
                ? 'bg-sky-600/20 border-sky-400/35 text-slate-50'
                : isInbound
                ? 'bg-[#0E1117] border-white/[0.08] text-slate-100'
                : isAI
                ? 'bg-gradient-to-b from-sky-500/85 to-blue-600/90 border-sky-400/40 text-white'
                : 'bg-emerald-600/20 border-emerald-400/35 text-slate-50'
            }`}
          >
            {quotedMessage && (
              <div className="mb-2 pl-2.5 py-1 border-l-2 border-sky-400/60 bg-black/20 rounded-r text-[11px] text-zinc-300 line-clamp-2">
                {quotedMessage.body}
              </div>
            )}

            {isEmail && m.subject && (
              <div className="mb-1.5 pb-1.5 border-b border-white/15">
                <p className="text-xs font-bold text-white">
                  Subject: {m.subject}
                </p>
                {m.emailFrom && (
                  <p className="text-[10px] text-slate-300">
                    From: {m.emailFrom}
                  </p>
                )}
                {m.emailTo && (
                  <p className="text-[10px] text-sky-200 font-mono-num">
                    To: {m.emailTo}
                  </p>
                )}
              </div>
            )}

            {m.imageUrl && (
              <div className="mb-2 space-y-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={m.imageUrl}
                  alt="Attachment"
                  className="max-h-52 rounded-xl border border-white/15 object-cover"
                />
                {isInbound && (
                  <button
                    type="button"
                    disabled={photoQuoting}
                    onClick={() => onPhotoQuote(m)}
                    className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[11px] font-medium text-sky-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3 text-sky-400" />
                    {photoQuoting ? 'Analyzing...' : 'Run Photo-to-Quote AI'}
                  </button>
                )}
              </div>
            )}

            {editing ? (
              <div className="space-y-2 min-w-[220px]">
                <textarea
                  rows={3}
                  autoFocus
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setEditing(false);
                      setDraftBody(m.body);
                    } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      if (draftBody.trim() && onEditMessage) {
                        onEditMessage(m, draftBody.trim());
                      }
                      setEditing(false);
                    }
                  }}
                  className="w-full rounded-lg bg-[#090B10]/90 border border-white/20 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400 resize-none"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setDraftBody(m.body);
                    }}
                    className="px-2 py-1 rounded bg-white/10 text-[10.5px] text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!draftBody.trim()}
                    onClick={() => {
                      if (draftBody.trim() && onEditMessage) {
                        onEditMessage(m, draftBody.trim());
                      }
                      setEditing(false);
                    }}
                    className="px-2.5 py-1 rounded bg-sky-500 text-slate-950 font-bold text-[10.5px] cursor-pointer disabled:opacity-40"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <p className="whitespace-pre-wrap">
                {renderBodyWithMentions(m.body, isNote)}
              </p>
            )}

            {m.translatedText && (
              <div className="mt-2 pt-2 border-t border-white/15 text-[11px] text-sky-100/90">
                <span className="font-mono-num text-[9px] uppercase tracking-wider text-sky-300 block mb-0.5">
                  Translated ({m.originalLanguage || 'Auto'})
                </span>
                {m.translatedText}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 mt-1 px-1">
          <span className="font-mono-num text-[10px] text-zinc-500 tabular-nums">
            {formatTimestamp(m.timestamp)}
            {m.editedAt ? ' · edited' : ''}
          </span>
          {!isInbound && !isNote && <DeliveryTick state={m.deliveryState} />}
        </div>
      </div>

      {!isInbound && (
        <div
          className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 mb-4 ${
            isAI
              ? 'bg-sky-500/15 border-sky-400/35 text-sky-300'
              : isNote
              ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
              : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
          }`}
        >
          {isAI ? (
            <Bot className="w-3.5 h-3.5" />
          ) : isNote ? (
            <Lock className="w-3 h-3" />
          ) : (
            <UserCheck className="w-3.5 h-3.5" />
          )}
        </div>
      )}
    </div>
  );
}
