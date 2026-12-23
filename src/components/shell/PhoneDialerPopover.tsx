'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  Delete,
  ExternalLink,
  MessageSquare,
  Mic,
  MicOff,
  Pause,
  Phone,
  PhoneCall,
  PhoneOff,
  Play,
  Users,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { Tenant } from '@/types/pocketdesk';

export interface DialerInitialTarget {
  phone?: string;
  contactName?: string;
  conversationId?: string;
}

interface PhoneDialerPopoverProps {
  tenant: Tenant;
  open: boolean;
  initialTarget?: DialerInitialTarget | null;
  onClose: () => void;
  onLoggedToChat?: (conversationId?: string) => void;
}

const KEYPAD_KEYS = [
  { digit: '1', sub: '' },
  { digit: '2', sub: 'ABC' },
  { digit: '3', sub: 'DEF' },
  { digit: '4', sub: 'GHI' },
  { digit: '5', sub: 'JKL' },
  { digit: '6', sub: 'MNO' },
  { digit: '7', sub: 'PQRS' },
  { digit: '8', sub: 'TUV' },
  { digit: '9', sub: 'WXYZ' },
  { digit: '*', sub: '' },
  { digit: '0', sub: '+' },
  { digit: '#', sub: '' },
];

function normalizeDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function PhoneDialerPopover({
  tenant,
  open,
  initialTarget,
  onClose,
  onLoggedToChat,
}: PhoneDialerPopoverProps) {
  const { db, pushToast } = usePocketDesk();
  const [tab, setTab] = useState<'keypad' | 'recent' | 'contacts'>('keypad');
  const [targetOverride, setTargetOverride] = useState<{
    key: string;
    number: string;
  } | null>(null);
  const initialKey = `${initialTarget?.phone || ''}|${initialTarget?.conversationId || ''}`;
  const dialNumber =
    targetOverride && targetOverride.key === initialKey
      ? targetOverride.number
      : initialTarget?.phone || '';

  const setDialNumber = (nextVal: string) => {
    setTargetOverride({ key: initialKey, number: nextVal });
  };

  const [inCall, setInCall] = useState(false);
  const [muted, setMuted] = useState(false);
  const [onHold, setOnHold] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callNotes, setCallNotes] = useState('');

  useEffect(() => {
    if (!inCall || onHold) return;
    const id = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [inCall, onHold]);

  const integration = useMemo(
    () => dataService.getWorkspaceIntegration(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workspaceIntegrations, tenant.id]
  );

  const conversations = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.conversations, tenant.id]
  );

  const callLogs = useMemo(
    () => dataService.getCallLogs(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.callLogs, tenant.id]
  );

  const matchedContact = useMemo(() => {
    const clean = normalizeDigits(dialNumber);
    if (clean.length < 4) {
      if (initialTarget?.conversationId) {
        return conversations.find((c) => c.id === initialTarget.conversationId);
      }
      return undefined;
    }
    return conversations.find((c) =>
      normalizeDigits(c.contactPhone).includes(clean)
    );
  }, [conversations, dialNumber, initialTarget]);

  const isGoogleVoiceMode =
    integration.telephony.mode === 'google_voice_bridge';

  const cleanTel = dialNumber.replace(/[^+\d]/g, '');
  const formattedTimer = `${String(Math.floor(callSeconds / 60)).padStart(
    2,
    '0'
  )}:${String(callSeconds % 60).padStart(2, '0')}`;

  function startCallTimer() {
    if (!dialNumber.trim()) return;
    setCallSeconds(0);
    setMuted(false);
    setOnHold(false);
    setInCall(true);
  }

  function handleLogCallAndReset(outcome: 'connected' | 'handoff' = 'connected') {
    const contactName =
      matchedContact?.contactName ||
      initialTarget?.contactName ||
      dialNumber ||
      'Contact';

    const log = dataService.logCall(tenant.id, {
      conversationId: matchedContact?.id || initialTarget?.conversationId,
      contactName,
      direction: 'outbound',
      fromNumber:
        integration.telephony.googleVoiceNumber || tenant.phone,
      toNumber: dialNumber || matchedContact?.contactPhone || '',
      durationSecs: callSeconds,
      outcome,
      notes: callNotes.trim() || 'Placed outbound call via Pocket Desk Dialer.',
      provider: isGoogleVoiceMode ? 'google_voice' : 'twilio',
    });

    setInCall(false);
    setCallSeconds(0);
    setCallNotes('');
    pushToast({
      title: `Call logged for ${contactName}`,
      description: log.conversationId
        ? 'Timeline card added to 3-Pane Chat.'
        : 'Saved to Recent Calls history.',
    });
    if (log.conversationId) {
      onLoggedToChat?.(log.conversationId);
      onClose();
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="fixed right-4 top-16 z-[90] w-[calc(100vw-2rem)] max-w-[348px] rounded-2xl hq-glass-popover overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between bg-[#090B10]/85">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                <Phone className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-xs font-semibold tracking-[-0.02em] text-slate-100">
                  Phone Dialer
                </p>
                <p className="font-mono-num text-[10px] text-slate-500">
                  {isGoogleVoiceMode
                    ? `Google Voice · ${integration.telephony.googleVoiceNumber || tenant.phone}`
                    : `VoIP Line · ${integration.telephony.dedicatedNumber || tenant.phone}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Phone Dialer"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tabs */}
          {!inCall && (
            <div className="grid grid-cols-3 gap-1 p-1.5 bg-[#090B10]/70 border-b border-white/[0.06]">
              {(
                [
                  { id: 'keypad', label: 'Keypad', icon: Phone },
                  { id: 'recent', label: 'Recent', icon: Clock },
                  { id: 'contacts', label: 'Contacts', icon: Users },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`relative py-1.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      active
                        ? 'text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="dialer-active-tab"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-[#161B22] border border-sky-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      />
                    )}
                    <Icon
                      className={`w-3 h-3 relative z-10 ${
                        active ? 'text-[#38BDF8]' : 'text-slate-500'
                      }`}
                    />
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* ACTIVE CALL VIEW */}
          {inCall ? (
            <div className="p-4 space-y-4">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-4 text-center space-y-1">
                <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                  {onHold ? 'On Hold' : 'Call Active'}
                </span>
                <p className="text-sm font-semibold text-slate-100 mt-1">
                  {matchedContact?.contactName ||
                    initialTarget?.contactName ||
                    dialNumber}
                </p>
                <p className="font-mono-num text-xs text-slate-400">
                  {dialNumber}
                </p>
                <p className="font-mono-num text-2xl font-bold text-emerald-400 pt-1">
                  {formattedTimer}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className={`py-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                    muted
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                      : 'bg-[#161B22] border-white/[0.08] text-slate-200 hover:border-white/[0.15]'
                  }`}
                >
                  {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {muted ? 'Muted' : 'Mute'}
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={() => setOnHold((h) => !h)}
                  className={`py-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                    onHold
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                      : 'bg-[#161B22] border-white/[0.08] text-slate-200 hover:border-white/[0.15]'
                  }`}
                >
                  {onHold ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  {onHold ? 'Resume' : 'Hold'}
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={() => handleLogCallAndReset('connected')}
                  className="py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex flex-col items-center gap-1 cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  End Call
                </motion.button>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Live Call Notes
                </label>
                <textarea
                  rows={3}
                  value={callNotes}
                  onChange={(e) => setCallNotes(e.target.value)}
                  placeholder="Jot down vehicle/property details, quote agreed, or next steps..."
                  className="w-full os-input text-xs resize-none"
                />
              </div>

              <button
                type="button"
                onClick={() => handleLogCallAndReset('connected')}
                className="w-full py-2.5 rounded-xl os-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Log Call to Chat Thread
              </button>
            </div>
          ) : tab === 'keypad' ? (
            <div className="p-4 space-y-3.5">
              {/* Hardware Digital Readout */}
              <div className="space-y-1">
                <div className="flex items-center gap-2 bg-[#06070A] border border-white/[0.08] focus-within:border-sky-400/60 focus-within:ring-2 focus-within:ring-sky-500/15 rounded-xl px-3.5 py-2.5 transition-all">
                  <input
                    type="tel"
                    value={dialNumber}
                    onChange={(e) => setDialNumber(e.target.value)}
                    placeholder="+1 (403) 555-0192"
                    className="flex-1 bg-transparent font-mono-num text-lg font-semibold tracking-tight text-slate-50 placeholder:text-slate-600 focus:outline-none text-center"
                  />
                  {dialNumber && (
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      type="button"
                      onClick={() => setDialNumber(dialNumber.slice(0, -1))}
                      aria-label="Backspace digit"
                      className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                    >
                      <Delete className="w-4 h-4" />
                    </motion.button>
                  )}
                </div>
                {matchedContact && (
                  <p className="text-[11px] text-emerald-400 text-center px-1">
                    Matched: <strong>{matchedContact.contactName}</strong> ·{' '}
                    {matchedContact.requestedService}
                  </p>
                )}
              </div>

              {/* Tactile Circular Hardware Keypad */}
              <div className="grid grid-cols-3 gap-y-2.5 gap-x-2 py-0.5">
                {KEYPAD_KEYS.map((k) => (
                  <motion.button
                    key={k.digit}
                    whileTap={{ scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                    type="button"
                    onClick={() => setDialNumber(`${dialNumber}${k.digit}`)}
                    className="w-14 h-14 mx-auto rounded-full bg-[#161B22] hover:bg-[#1E2633] border border-white/[0.08] hover:border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] flex flex-col items-center justify-center cursor-pointer transition-colors"
                  >
                    <span className="font-mono-num text-base font-semibold text-slate-50 leading-none">
                      {k.digit}
                    </span>
                    {k.sub && (
                      <span className="text-[8px] font-mono-num tracking-widest text-slate-500 mt-0.5">
                        {k.sub}
                      </span>
                    )}
                  </motion.button>
                ))}
              </div>

              {/* Call Controls */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  disabled={!dialNumber.trim()}
                  onClick={startCallTimer}
                  className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  Start Call
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  disabled={!dialNumber.trim()}
                  onClick={() => handleLogCallAndReset('handoff')}
                  className="py-2.5 rounded-xl pd-btn-secondary disabled:opacity-40 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Quick Log
                </motion.button>
              </div>

              {/* Google Voice & Native Handoff Buttons */}
              <div className="pt-2.5 border-t border-white/[0.06] space-y-1.5">
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-500">
                  {isGoogleVoiceMode
                    ? 'Google Voice & Device Handoff'
                    : 'Device Call / Text Links'}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {isGoogleVoiceMode ? (
                    <>
                      <a
                        href="https://voice.google.com/u/0/calls"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (dialNumber.trim()) handleLogCallAndReset('handoff');
                        }}
                        className="px-2.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[11px] font-medium text-sky-200 inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Call in Google Voice
                      </a>
                      <a
                        href="https://voice.google.com/u/0/messages"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <MessageSquare className="w-3 h-3" />
                        Text in Google Voice
                      </a>
                    </>
                  ) : (
                    <>
                      <a
                        href={cleanTel ? `tel:${cleanTel}` : '#'}
                        className="px-2.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        Device Call (`tel:`)
                      </a>
                      <a
                        href={cleanTel ? `sms:${cleanTel}` : '#'}
                        className="px-2.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3" />
                        Device SMS (`sms:`)
                      </a>
                    </>
                  )}
                </div>
                {isGoogleVoiceMode && cleanTel && (
                  <div className="flex gap-1.5">
                    <a
                      href={`tel:${cleanTel}`}
                      className="flex-1 text-center py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] text-[10px] text-slate-400"
                    >
                      Native tel: {cleanTel}
                    </a>
                    <a
                      href={`sms:${cleanTel}`}
                      className="flex-1 text-center py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] text-[10px] text-slate-400"
                    >
                      Native sms: {cleanTel}
                    </a>
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'recent' ? (
            <div className="max-h-[340px] overflow-y-auto divide-y divide-white/10">
              {callLogs.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  No call logs yet for {tenant.name}.
                </p>
              ) : (
                callLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 hover:bg-white/[0.03] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 truncate">
                        {log.contactName}
                      </p>
                      <p className="font-mono-num text-[10px] text-slate-400">
                        {log.direction === 'outbound' ? log.toNumber : log.fromNumber} ·{' '}
                        <span
                          className={
                            log.outcome === 'missed'
                              ? 'text-red-400'
                              : 'text-emerald-400'
                          }
                        >
                          {log.outcome}
                        </span>
                      </p>
                      {log.notes && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {log.notes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDialNumber(
                          log.direction === 'outbound' ? log.toNumber : log.fromNumber
                        );
                        setTab('keypad');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-medium text-emerald-300 cursor-pointer shrink-0"
                    >
                      Dial
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="max-h-[340px] overflow-y-auto divide-y divide-white/10">
              {conversations.map((c) => (
                <div
                  key={c.id}
                  className="p-3 hover:bg-white/[0.03] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-100 truncate">
                      {c.contactName}
                    </p>
                    <p className="font-mono-num text-[10px] text-slate-400">
                      {c.contactPhone} · {c.requestedService}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDialNumber(c.contactPhone);
                      setTab('keypad');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/35 text-[11px] font-medium text-sky-200 cursor-pointer shrink-0"
                  >
                    Call
                  </button>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
