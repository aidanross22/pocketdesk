'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { DollarSign, X, Mail, Copy, Check, Sparkles } from 'lucide-react';
import { Tenant } from '@/types/pocketdesk';
import { dataService } from '@/services/dataService';

interface ValueReportModalProps {
  open: boolean;
  onClose: () => void;
  tenant: Tenant;
  roiMultiple: string;
  valueProof: string;
  valueProofLoading: boolean;
  onToast: (toast: { title: string; description?: string }) => void;
}

export function ValueReportModal({
  open,
  onClose,
  tenant,
  roiMultiple,
  valueProof,
  valueProofLoading,
  onToast,
}: ValueReportModalProps) {
  const [copiedReport, setCopiedReport] = useState(false);
  const [copiedSms, setCopiedSms] = useState(false);
  const [digestPeriod, setDigestPeriod] = useState<'monthly' | 'weekly'>('monthly');

  const gmailIntegration = dataService.getWorkspaceIntegration(tenant.id).gmail;
  const periodLabel = digestPeriod === 'weekly' ? 'Weekly' : 'Monthly';
  const smsDigestText = `${tenant.name} ${periodLabel} ROI Digest: ${tenant.stats.missedCallsCaught} missed calls rescued, ${tenant.stats.bookedJobsCount} booked jobs, $${tenant.stats.monthlyGainedRevenue.toLocaleString()} tracked revenue (${roiMultiple}x ROI vs plan).`;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-xl rounded-3xl bg-[#11131D]/90 backdrop-blur-2xl border border-white/[0.12] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_28px_80px_-20px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-400" />
                <h3 className="font-display text-lg font-bold text-white">
                  {periodLabel} Client ROI Digest
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex p-0.5 rounded-lg bg-[#07080C] border border-white/10 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setDigestPeriod('weekly')}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      digestPeriod === 'weekly'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Weekly
                  </button>
                  <button
                    type="button"
                    onClick={() => setDigestPeriod('monthly')}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      digestPeriod === 'monthly'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Monthly
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close value report"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#07080C]/90 border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <p className="text-xs text-slate-400">Business</p>
                  <p className="font-display font-bold text-slate-100">
                    {tenant.name}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 font-mono-num text-xs font-bold text-emerald-300">
                  {roiMultiple}x Net ROI
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="font-mono-num text-lg font-bold text-emerald-400">
                    ${tenant.stats.monthlyGainedRevenue.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-slate-400">Tracked Revenue</p>
                </div>
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="font-mono-num text-lg font-bold text-slate-100">
                    {tenant.stats.missedCallsCaught}
                  </p>
                  <p className="text-[10px] text-slate-400">Calls Rescued</p>
                </div>
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="font-mono-num text-lg font-bold text-slate-100">
                    {tenant.stats.bookedJobsCount}
                  </p>
                  <p className="text-[10px] text-slate-400">Booked Jobs</p>
                </div>
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="font-mono-num text-lg font-bold text-sky-300">
                    {tenant.stats.avgResponseSeconds}s
                  </p>
                  <p className="text-[10px] text-slate-400">Avg. Reply</p>
                </div>
              </div>

              <div className="rounded-xl bg-sky-500/[0.07] border border-sky-400/25 p-3">
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-sky-300 mb-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  Value Delivered Summary
                </p>
                {valueProofLoading ? (
                  <div className="h-10 rounded-lg skeleton-shimmer" />
                ) : (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {valueProof || 'Track missed calls and booked jobs to generate your ROI proof summary.'}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(smsDigestText);
                  setCopiedSms(true);
                  onToast({ title: `${periodLabel} SMS Digest copied` });
                  window.setTimeout(() => setCopiedSms(false), 1800);
                }}
                className="px-4 py-2 rounded-xl pd-btn-secondary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedSms ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedSms ? 'Copied SMS!' : 'Copy SMS Digest'}
              </button>
              {gmailIntegration.connected && (
                <button
                  type="button"
                  onClick={async () => {
                    const bodyText = `${tenant.name} — ${periodLabel} ROI Digest\nTracked Revenue: $${tenant.stats.monthlyGainedRevenue.toLocaleString()} (${roiMultiple}x ROI)\nMissed Calls Rescued: ${tenant.stats.missedCallsCaught}\nBooked Jobs: ${tenant.stats.bookedJobsCount}\nAvg Response: ${tenant.stats.avgResponseSeconds}s\n\n${valueProof}`;
                    await fetch('/api/integrations/gmail/send', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        tenantId: tenant.id,
                        to:
                          tenant.email ||
                          gmailIntegration.connectedEmail ||
                          'owner@business.com',
                        fromEmail:
                          gmailIntegration.connectedEmail ||
                          'support@getpocketdesk.ca',
                        fromName: gmailIntegration.fromName || tenant.name,
                        subject: `${tenant.name} — ${periodLabel} Pocket Desk ROI Digest ($${tenant.stats.monthlyGainedRevenue.toLocaleString()})`,
                        bodyText,
                      }),
                    });
                    onToast({ title: `${periodLabel} Digest Sent via Gmail` });
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  Send Digest via Gmail
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const text = `${tenant.name} — Pocket Desk ${periodLabel} ROI Digest\nTracked Revenue: $${tenant.stats.monthlyGainedRevenue.toLocaleString()} (${roiMultiple}x ROI)\nMissed Calls Rescued: ${tenant.stats.missedCallsCaught}\nBooked Jobs: ${tenant.stats.bookedJobsCount}\nAvg Response: ${tenant.stats.avgResponseSeconds}s\n\n${valueProof}`;
                  navigator.clipboard?.writeText(text);
                  setCopiedReport(true);
                  onToast({ title: 'Value Report copied to clipboard' });
                  window.setTimeout(() => setCopiedReport(false), 1800);
                }}
                className="px-4 py-2 rounded-xl os-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedReport ? (
                  <Check className="w-4 h-4 text-emerald-300" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                {copiedReport ? 'Copied!' : 'Copy Full Report'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
