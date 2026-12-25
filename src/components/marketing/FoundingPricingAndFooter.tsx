'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Globe,
  Mail,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { PocketDeskLogo, PocketDeskWordmark } from '@/components/ui/PocketDeskLogo';
import { dataService } from '@/services/dataService';
import { MarketingSiteOverrides } from '@/types/pocketdesk';
import { FAQ_ITEMS } from './marketingData';
import { MagneticButton } from './MagneticButton';
import { useMarketingScrollTo } from './SmoothScrollProvider';
import { trackEvent } from '@/components/telemetry/TelemetryBeacon';

interface FoundingPricingAndFooterProps {
  billingCycle: 'monthly' | 'annual';
  onBillingCycleChange: (cycle: 'monthly' | 'annual') => void;
  includeWebsiteAddon: boolean;
  onToggleWebsiteAddon: () => void;
  publicSupportEmail: string;
  routingEmail: string;
  supportOpen: boolean;
  onSetSupportOpen: (open: boolean) => void;
  onOpenCommand: () => void;
  onToast: (msg: { title: string; description?: string }) => void;
  overrides?: MarketingSiteOverrides;
}

export function FoundingPricingAndFooter({
  billingCycle,
  onBillingCycleChange,
  includeWebsiteAddon,
  onToggleWebsiteAddon,
  publicSupportEmail,
  routingEmail,
  supportOpen,
  onSetSupportOpen,
  onOpenCommand,
  onToast,
  overrides,
}: FoundingPricingAndFooterProps) {
  const scrollTo = useMarketingScrollTo();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [supportName, setSupportName] = useState('');
  const [supportSenderEmail, setSupportSenderEmail] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSent, setSupportSent] = useState(false);

  const starterBase = overrides?.starterPriceMonthly ?? 199;
  const growthBase = overrides?.growthPriceMonthly ?? 449;
  const addonBase = overrides?.landingAddonPriceMonthly ?? 99;
  const soloPrice = billingCycle === 'annual' ? Math.round(starterBase * 0.8) : starterBase;
  const crewPrice = billingCycle === 'annual' ? Math.round(growthBase * 0.8) : growthBase;
  const addonPrice = billingCycle === 'annual' ? Math.round(addonBase * 0.8) : addonBase;

  return (
    <>
      <section
        id="pricing"
        className="relative scroll-mt-24 py-20 sm:py-28 px-4 sm:px-6 max-w-6xl mx-auto border-t border-white/[0.06]"
      >
        <div className="text-center max-w-2xl mx-auto">
          <span className="mkt-mono text-[11px] uppercase tracking-[0.16em] text-[#00E5FF]">
            {'// Founding Member Matrix · CAD'}
          </span>
          <h2 className="mt-3 mkt-display text-3xl sm:text-5xl font-bold tracking-[-0.04em] mkt-metallic-text leading-[1.06]">
            Lock in your rate before general release.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-400">
            One rescued job pays for the entire month. Zero long-term contracts.
          </p>

          {/* Spring Billing Toggle */}
          <div className="mt-7 inline-flex items-center p-1 rounded-full bg-[#0A0B10] border border-white/[0.09]">
            {[
              { id: 'monthly' as const, label: 'Monthly' },
              { id: 'annual' as const, label: 'Founding Lock-In (Save 20%)' },
            ].map((opt) => {
              const active = billingCycle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onBillingCycleChange(opt.id)}
                  className={`relative px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    active ? 'text-[#030305]' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="founding-billing-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#00E5FF]"
                    />
                  )}
                  <span className="relative z-10 font-semibold">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Website & Custom Forms Add-On Toggle */}
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={onToggleWebsiteAddon}
              className={`px-4 py-2 rounded-full border text-xs font-medium inline-flex items-center gap-2 transition cursor-pointer ${
                includeWebsiteAddon
                  ? 'bg-[#10B981]/12 border-[#10B981]/45 text-[#10B981]'
                  : 'bg-[#0A0B10] border-white/[0.09] text-slate-300 hover:border-white/20'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-[#10B981]" />
              <span>
                Add Website, Forms &amp; Surveys (+${addonPrice} CAD/mo)
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[9.5px] mkt-mono uppercase ${
                  includeWebsiteAddon
                    ? 'bg-[#10B981] text-[#030305] font-bold'
                    : 'bg-white/[0.08] text-slate-400'
                }`}
              >
                {includeWebsiteAddon ? 'ON' : 'OPT'}
              </span>
            </button>
          </div>
        </div>

        {/* High-Contrast Hardware-Spec Pricing Cards */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {/* Card 1: Solo Operator */}
          <div className="rounded-2xl bg-[#0A0B10] border border-white/[0.09] p-7 sm:p-8 flex flex-col justify-between gap-7">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="mkt-mono text-[11px] uppercase tracking-widest text-slate-400">
                  Solo Operator · Core
                </span>
                <span className="mkt-mono text-[10px] px-2 py-0.5 rounded bg-white/[0.05] text-slate-400">
                  1 NUMBER
                </span>
              </div>

              <div>
                <div className="flex items-baseline gap-2">
                  <span className="mkt-mono text-4xl sm:text-5xl font-bold text-white tabular-nums">
                    ${soloPrice + (includeWebsiteAddon ? addonPrice : 0)}
                  </span>
                  <span className="mkt-mono text-xs text-slate-500">CAD / mo</span>
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  Keep your truck number and stop losing calls while on tools.
                </p>
              </div>

              <ul className="space-y-2.5 text-sm text-slate-300 pt-2 border-t border-white/[0.06]">
                {[
                  '4-second missed-call text-back & spam guard',
                  'Unified SMS, Email & Voice Inbox',
                  '2-way Google Calendar sync & travel buffers',
                  'Automated 5-star review routing',
                  'Zero-login customer booking & deposit links',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-xs sm:text-[13px]">
                    <Check className="w-4 h-4 text-[#00E5FF] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/book/pocket-desk"
              prefetch={false}
              className="w-full py-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-center text-xs sm:text-sm font-semibold text-white transition-colors"
            >
              Book 10-Min Setup Call
            </Link>
          </div>

          {/* Card 2: Flagship Founding Full OS with Animated Rotating Conic Beam */}
          <div className="mkt-conic-beam rounded-2xl bg-[#0A0C14] border border-white/[0.12] p-7 sm:p-8 flex flex-col justify-between gap-7">
            <div className="relative z-10 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="mkt-mono text-[11px] uppercase tracking-widest text-[#00E5FF]">
                  Growing Crew · Full OS
                </span>
                <span className="mkt-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#00E5FF]/12 border border-[#00E5FF]/40 text-[#00E5FF] inline-flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  Limited Founding Slots
                </span>
              </div>

              <div>
                <div className="flex items-baseline gap-2">
                  <span className="mkt-mono text-4xl sm:text-5xl font-bold text-white tabular-nums">
                    ${crewPrice + (includeWebsiteAddon ? addonPrice : 0)}
                  </span>
                  <span className="mkt-mono text-xs text-[#10B981]">
                    CAD / mo · Locked Rate
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-2">
                  Full AI Executive Assistant, Photo-to-Quote, Truck Mode, and multi-crew dispatch.
                </p>
              </div>

              <ul className="space-y-2.5 text-sm text-slate-200 pt-2 border-t border-white/[0.08]">
                {[
                  'Everything in Solo Operator, unlimited bookings',
                  'AI Photo-to-Quote Good / Better / Best estimates',
                  'AI Executive Assistant & Away Mode briefings',
                  'Truck Mode voice dictation & 1-tap ETA SMS',
                  'Rainout Radar weather rescheduler & dispatch',
                  'Custom Forms, Surveys & Customer Job Portal',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-xs sm:text-[13px]">
                    <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative z-10 space-y-2.5">
              <MagneticButton
                href="/book/pocket-desk"
                prefetch={false}
                onClick={() =>
                  trackEvent('cta_founding_click', {
                    placement: 'pricing_flagship',
                    billing_cycle: billingCycle,
                  })
                }
                radius={80}
                strength={0.22}
                className="mkt-primary-cta w-full py-3.5 px-4 rounded-xl text-center text-sm font-semibold text-white inline-flex items-center justify-center gap-2"
              >
                {overrides?.closingCtaLabel || 'Claim Founding Access'}
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>
              <p className="mkt-mono text-[10px] text-center text-slate-500">
                15-MIN ONBOARDING · MONTH-TO-MONTH · CALGARY TEAM
              </p>
            </div>
          </div>
        </div>

        {/* Crisp FAQ Accordion */}
        <div className="mt-20 max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <span className="mkt-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
              Quick Answers
            </span>
            <h3 className="mt-2 mkt-display text-2xl sm:text-3xl font-bold text-white">
              Common Questions
            </h3>
          </div>
          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className={`rounded-xl border transition-colors ${
                    isOpen
                      ? 'bg-[#0C0F18] border-[#00E5FF]/35'
                      : 'bg-[#0A0B10] border-white/[0.07] hover:border-white/[0.14]'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-slate-100">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-[#00E5FF]' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden"
                      >
                        <p className="px-5 pb-4 text-xs sm:text-sm text-slate-400 leading-relaxed">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Minimalist Architectural Footer with Giant Watermark */}
      <footer className="relative border-t border-white/[0.07] bg-[#030305] pt-16 pb-10 px-4 sm:px-6 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[-10%] flex justify-center overflow-hidden"
        >
          <span className="mkt-display mkt-watermark-text font-extrabold whitespace-nowrap">
            POCKET DESK
          </span>
        </div>

        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-12 border-b border-white/[0.06] text-xs text-slate-400">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-white">
                <PocketDeskLogo size={24} />
                <PocketDeskWordmark className="text-sm" />
              </div>
              <p className="leading-relaxed text-slate-400">
                {overrides?.closingHeadline ||
                  'AI-native operating system built for local trades and field crews.'}
              </p>
              <span className="inline-flex items-center gap-1.5 mkt-mono text-[10px] uppercase text-[#10B981]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                All Systems Operational
              </span>
            </div>

            <div className="space-y-2.5">
              <p className="mkt-mono text-[10px] uppercase tracking-widest text-slate-500">
                Platform
              </p>
              <ul className="space-y-2">
                <li>
                  <button type="button" onClick={() => scrollTo('#engine')} className="hover:text-[#00E5FF] cursor-pointer">
                    Bento Engine
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollTo('#sandbox')} className="hover:text-[#00E5FF] cursor-pointer">
                    Live Sandbox
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollTo('#circuit')} className="hover:text-[#00E5FF] cursor-pointer">
                    Field-to-Bank Circuit
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenCommand} className="hover:text-[#00E5FF] cursor-pointer">
                    Command Menu (⌘K)
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="mkt-mono text-[10px] uppercase tracking-widest text-slate-500">
                Contact
              </p>
              <ul className="space-y-2">
                <li>
                  <Link href="/book/pocket-desk" prefetch={false} className="hover:text-[#00E5FF]">
                    Book a 10-Min Walkthrough
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setSupportSent(false);
                      onSetSupportOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-[#00E5FF] cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#00E5FF]" />
                    {publicSupportEmail}
                  </button>
                </li>
                <li className="text-slate-500">Calgary, AB · Canada &amp; US</li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="mkt-mono text-[10px] uppercase tracking-widest text-slate-500">
                Compliance
              </p>
              <ul className="space-y-2">
                <li>
                  <Link href="/privacy" prefetch={false} className="hover:text-[#00E5FF]">
                    Privacy Policy &amp; SMS Opt-In
                  </Link>
                </li>
                <li>
                  <Link href="/terms" prefetch={false} className="hover:text-[#00E5FF]">
                    Terms of Service
                  </Link>
                </li>
                <li className="text-slate-500 mkt-mono text-[10px]">
                  CASL · A2P 10DLC · CAD
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-wrap items-center justify-between gap-2 mkt-mono text-[10px] text-slate-500">
            <span>© {new Date().getFullYear()} Pocket Desk. All rights reserved.</span>
            <span>getpocketdesk.ca</span>
          </div>
        </div>
      </footer>

      {/* Support Contact Modal */}
      <AnimatePresence>
        {supportOpen && (
          <div className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-md rounded-2xl bg-[#0A0B10] border border-white/[0.12] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] mkt-mono uppercase tracking-wider text-[#00E5FF]">
                    Pocket Desk Support
                  </p>
                  <h3 className="mkt-display text-lg font-bold text-slate-50 mt-0.5">
                    Message Our Support Team
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onSetSupportOpen(false)}
                  aria-label="Close support dialog"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="rounded-xl bg-[#050609] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">Support Address</p>
                  <p className="mkt-mono text-xs text-slate-100 truncate">
                    {publicSupportEmail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(publicSupportEmail);
                    onToast({ title: `Copied ${publicSupportEmail}` });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>

              {supportSent ? (
                <div className="rounded-2xl bg-[#10B981]/10 border border-[#10B981]/30 p-4 text-center space-y-2">
                  <p className="text-sm font-semibold text-emerald-200">
                    Support Message Received
                  </p>
                  <p className="text-xs text-slate-300">
                    Routed to Pocket Desk Support ({routingEmail}).
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!supportName.trim() || !supportMessage.trim()) return;
                    dataService.createConversationRequest('hq', {
                      contactName: supportName.trim(),
                      contactPhone: '',
                      contactEmail: supportSenderEmail.trim() || undefined,
                      channel: 'Web',
                      requestedService: `Support Request (${publicSupportEmail})`,
                      estimatedValue: 0,
                      initialMessage: supportMessage.trim(),
                    });
                    trackEvent('lead_submitted', { source: 'support_modal' });
                    setSupportName('');
                    setSupportSenderEmail('');
                    setSupportMessage('');
                    setSupportSent(true);
                    onToast({
                      title: 'Support message sent',
                      description: `Logged for Founder HQ (${routingEmail}).`,
                    });
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    required
                    value={supportName}
                    onChange={(e) => setSupportName(e.target.value)}
                    placeholder="Your name or business"
                    className="w-full rounded-xl bg-[#050609] border border-white/12 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={supportSenderEmail}
                    onChange={(e) => setSupportSenderEmail(e.target.value)}
                    placeholder="Your email address"
                    className="w-full rounded-xl bg-[#050609] border border-white/12 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                  />
                  <textarea
                    rows={3}
                    required
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="How can we help?"
                    className="w-full rounded-xl bg-[#050609] border border-white/12 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none resize-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <a
                      href={`mailto:${routingEmail}?subject=${encodeURIComponent(
                        'Pocket Desk Support'
                      )}`}
                      className="text-xs text-[#00E5FF] hover:underline underline-offset-2"
                    >
                      Or email directly →
                    </a>
                    <button
                      type="submit"
                      className="mkt-primary-cta px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Message
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
