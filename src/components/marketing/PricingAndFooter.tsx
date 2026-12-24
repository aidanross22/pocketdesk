'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Globe,
  Mail,
  MapPin,
  Send,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { PocketDeskLogo, PocketDeskWordmark } from '@/components/ui/PocketDeskLogo';
import { dataService } from '@/services/dataService';
import { MarketingSiteOverrides } from '@/types/pocketdesk';
import { FAQ_ITEMS } from './marketingData';
import { useMarketingScrollTo } from './SmoothScrollProvider';

interface PricingAndFooterProps {
  billingCycle: 'monthly' | 'annual';
  onBillingCycleChange: (cycle: 'monthly' | 'annual') => void;
  includeWebsiteAddon: boolean;
  onToggleWebsiteAddon: () => void;
  onPreviewBusiness: (query: string) => void;
  publicSupportEmail: string;
  routingEmail: string;
  supportOpen: boolean;
  onSetSupportOpen: (open: boolean) => void;
  onToast: (msg: { title: string; description?: string }) => void;
  overrides?: MarketingSiteOverrides;
}

export function PricingAndFooter({
  billingCycle,
  onBillingCycleChange,
  includeWebsiteAddon,
  onToggleWebsiteAddon,
  onPreviewBusiness,
  publicSupportEmail,
  routingEmail,
  supportOpen,
  onSetSupportOpen,
  onToast,
  overrides,
}: PricingAndFooterProps) {
  const scrollTo = useMarketingScrollTo();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [supportName, setSupportName] = useState('');
  const [supportSenderEmail, setSupportSenderEmail] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSent, setSupportSent] = useState(false);

  const starterBase = overrides?.starterPriceMonthly ?? 199;
  const growthBase = overrides?.growthPriceMonthly ?? 449;
  const addonBase = overrides?.landingAddonPriceMonthly ?? 99;
  const wedgePrice = billingCycle === 'annual' ? Math.round(starterBase * 0.8) : starterBase;
  const fullOsPrice = billingCycle === 'annual' ? Math.round(growthBase * 0.8) : growthBase;
  const websiteAddonPrice = billingCycle === 'annual' ? Math.round(addonBase * 0.8) : addonBase;

  return (
    <>
      <section
        id="pricing"
        className="relative py-20 sm:py-28 px-4 sm:px-6 max-w-5xl mx-auto border-t border-white/[0.06]"
      >
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-2 text-[11px] mkt-mono uppercase tracking-widest text-sky-300 bg-sky-500/10 border border-sky-500/25 px-3 py-1 rounded-full">
            Transparent Pricing · CAD
          </span>
          <h2 className="mt-4 mkt-display text-3xl sm:text-5xl font-bold text-slate-50">
            One saved job covers the whole month.
          </h2>

          {/* Monthly / Annual Spring Toggle */}
          <div className="mt-7 inline-flex items-center p-1 rounded-full bg-white/[0.04] border border-white/10">
            {[
              { id: 'monthly' as const, label: 'Monthly' },
              { id: 'annual' as const, label: 'Annual (Save 20%)' },
            ].map((opt) => {
              const active = billingCycle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onBillingCycleChange(opt.id)}
                  className={`relative px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="pricing-cycle-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="mkt-cta-gradient absolute inset-0 rounded-full border border-sky-300/40"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Website & Forms Add-On Toggle */}
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={onToggleWebsiteAddon}
              className={`px-4 py-2 rounded-full border text-xs font-medium inline-flex items-center gap-2 transition cursor-pointer ${
                includeWebsiteAddon
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                  : 'bg-white/[0.04] border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                Add Website, Forms &amp; Surveys (+${websiteAddonPrice} CAD/mo)
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] mkt-mono uppercase ${
                  includeWebsiteAddon
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-white/10 text-slate-400'
                }`}
              >
                {includeWebsiteAddon ? 'Included' : 'Optional'}
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Tiers */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Lead-Capture Wedge */}
          <div className="mkt-glass-surface rounded-3xl p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs mkt-mono uppercase tracking-wider text-slate-400">
                Missed-Call Core
              </p>
              <div className="mt-3 flex flex-wrap items-baseline gap-2">
                <span className="mkt-mono text-4xl font-bold text-slate-50">
                  ${wedgePrice + (includeWebsiteAddon ? websiteAddonPrice : 0)}
                </span>
                <span className="text-sm text-slate-400">CAD/mo</span>
                {includeWebsiteAddon && (
                  <span className="text-[11px] mkt-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    incl. Website Add-On
                  </span>
                )}
              </div>
              <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-300">
                <Check className="w-3 h-3" />
                1 saved job pays for the entire month
              </div>
              <p className="mt-2.5 text-sm text-slate-400">
                Everything you need to catch every missed call and book jobs automatically.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-300">
                {[
                  'Built for your business in 10 seconds',
                  'Instant missed-call text-back (< 5s)',
                  'AI job qualification using your prices',
                  'Quick Quote form & web chat widget',
                  'Built-in 2-way Google Calendar booking',
                  '1-tap 5-Star Reviews protection flow',
                  ...(includeWebsiteAddon
                    ? ['Custom Service Website, Forms & Surveys']
                    : []),
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onPreviewBusiness('Alpine Plumbing & Heating Calgary');
                  scrollTo(0);
                }}
                className="w-full py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-center text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                Preview Missed-Call Core
              </button>
              <Link
                href="/book/pocket-desk"
                className="w-full py-2 text-center text-xs text-slate-400 hover:text-slate-200 transition-colors"
              >
                Book a 10-min walkthrough →
              </Link>
            </div>
          </div>

          {/* Card 2 (Featured with Animated Conic Beam): Full Pocket Desk */}
          <div className="mkt-conic-beam rounded-3xl p-[1px] bg-[#0B0E17] shadow-[0_0_64px_-22px_rgba(37,99,235,0.5)]">
            <div className="h-full rounded-[23px] bg-gradient-to-b from-blue-950/45 to-[#0B0E17] border border-sky-400/25 p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs mkt-mono uppercase tracking-wider text-sky-300">
                    Full Pocket Desk
                  </p>
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 shrink-0">
                    Most Popular
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-baseline gap-2">
                  <span className="mkt-mono text-4xl font-bold text-white">
                    ${fullOsPrice + (includeWebsiteAddon ? websiteAddonPrice : 0)}
                  </span>
                  <span className="text-sm text-slate-400">CAD/mo</span>
                  {includeWebsiteAddon && (
                    <span className="text-[11px] mkt-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      incl. Website Add-On
                    </span>
                  )}
                </div>
                <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-[11px] font-semibold text-sky-300">
                  <Check className="w-3 h-3" />
                  Costs 80% less than a part-time receptionist
                </div>
                <p className="mt-2.5 text-sm text-slate-300">
                  Complete Photo-to-Quote AI, zero-login client portals, Text-to-Pay deposits, and crew dispatch.
                </p>
                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  {[
                    'Everything in Missed-Call Core',
                    'Photo-to-Quote AI & Good/Better/Best proposals',
                    'Zero-login Client Portal with On My Way ETA',
                    'Past-customer win-back SMS blasts',
                    'Before/After proof gallery & 5-Star Reviews shield',
                    'Monthly recovered revenue proof reports',
                    ...(includeWebsiteAddon
                      ? ['Custom Service Website, Forms & Surveys']
                      : []),
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onPreviewBusiness('Summit Mobile Detailing Calgary');
                    scrollTo(0);
                  }}
                  className="mkt-cta-gradient w-full py-3 rounded-xl text-center text-sm font-semibold text-white transition-transform active:scale-[0.98] cursor-pointer"
                >
                  Preview Full Pocket Desk
                </button>
                <Link
                  href="/book/pocket-desk"
                  className="w-full py-2 text-center text-xs text-sky-300 hover:text-sky-200 transition-colors"
                >
                  Book a 10-min walkthrough →
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Website, Forms & Surveys Add-On Banner */}
        <div className="mt-6 rounded-3xl mkt-glass-surface border-emerald-500/25 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="text-[11px] mkt-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 inline-block">
              Optional Power Add-On · $0 Setup
            </span>
            <h3 className="mkt-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-400 shrink-0" />
              Need a Service Website, Custom Forms &amp; Surveys?
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Launch a high-converting local trade website synced directly to your Before/After gallery, custom quote forms, and Inbox SMS automation.
            </p>
          </div>

          <div className="rounded-2xl bg-[#06070A] border border-white/10 p-5 shrink-0 min-w-[230px] text-center space-y-3">
            <div>
              <p className="text-[11px] mkt-mono uppercase text-slate-400">
                Website, Forms &amp; Surveys
              </p>
              <div className="mt-1 flex items-baseline justify-center gap-1">
                <span className="mkt-mono text-3xl font-bold text-emerald-400">
                  +${websiteAddonPrice}
                </span>
                <span className="text-xs text-slate-400">CAD/mo</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleWebsiteAddon}
              className={`w-full py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                includeWebsiteAddon
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-200'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {includeWebsiteAddon
                ? '✓ Added to Plan Preview'
                : `Add to Plan (+$${websiteAddonPrice} CAD/mo)`}
            </button>
          </div>
        </div>

        {/* 5-Question Trade-Owner FAQ Accordion */}
        <div className="mt-20 max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <span className="text-[11px] mkt-mono uppercase tracking-widest text-sky-300">
              Quick Answers
            </span>
            <h3 className="mt-2 mkt-display text-2xl sm:text-3xl font-bold text-slate-50">
              Common Questions Before You Start
            </h3>
          </div>
          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className={`rounded-2xl border transition-colors ${
                    isOpen
                      ? 'bg-[#0E1117] border-sky-400/40'
                      : 'bg-[#0B0E15] border-white/[0.08] hover:border-white/[0.15]'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-100">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-sky-300' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="px-5 pb-4 text-sm text-slate-300 leading-relaxed">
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

        {/* Calgary Local Accountability Block */}
        <div className="mt-16 rounded-3xl mkt-glass-surface p-7 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] mkt-mono uppercase tracking-wider px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-400/25 text-sky-300">
              <MapPin className="w-3 h-3" />
              Calgary, AB · Serving Canada &amp; North America
            </span>
            <h3 className="mkt-display text-2xl sm:text-3xl font-bold text-slate-50">
              {overrides?.closingHeadline || 'Put your business in your pocket.'}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Built for hands-on operators who take pride in their work. Skip the bloated software contracts and talk straight to our Calgary product team anytime.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <Link
                href="/book/pocket-desk"
                className="mkt-cta-gradient px-5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
              >
                {overrides?.closingCtaLabel || 'Book a 10-Min Demo'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSupportSent(false);
                  onSetSupportOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-sky-300 hover:text-sky-200 text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Mail className="w-4 h-4" />
                {publicSupportEmail}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-2.5">
            {[
              { icon: Clock, label: '4s Avg Text-Back', sub: 'Replies before callers dial the next listing' },
              { icon: CalendarCheck2, label: '2-Way Google Calendar Sync', sub: 'Respects busy slots & travel buffers' },
              { icon: Zap, label: '15-Minute Onboarding', sub: 'Pre-loaded scripts & booking link with zero homework' },
            ].map(({ icon: Icon, label, sub }) => (
              <div
                key={label}
                className="rounded-2xl bg-[#06070A] border border-white/[0.08] px-4 py-3 flex items-center gap-3"
              >
                <span className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-sky-300" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-slate-100">{label}</p>
                  <p className="text-[11px] text-slate-400">{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Structured 4-Column Footer */}
      <footer className="border-t border-white/[0.08] bg-[#06070A] py-14 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs text-slate-400">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-slate-100">
              <PocketDeskLogo size={24} />
              <PocketDeskWordmark className="text-sm" />
            </div>
            <p className="leading-relaxed text-slate-400">
              Automated missed-call text-back, Photo-to-Quote AI, and calendar dispatch engineered for local trades.
            </p>
            <span className="inline-flex items-center gap-1.5 text-[11px] mkt-mono text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              Calgary, AB · Canada
            </span>
          </div>

          <div className="space-y-2.5">
            <p className="mkt-mono uppercase tracking-wider text-[11px] text-slate-200 font-semibold">
              Platform
            </p>
            <ul className="space-y-2">
              {[
                { label: '29s Job Rescue', target: '#workflow' },
                { label: 'Truck vs. Desk Modes', target: '#modes' },
                { label: 'Core Trade Tools', target: '#features' },
                { label: 'Lost Revenue Calculator', target: '#calculator' },
                { label: 'Plans & Pricing', target: '#pricing' },
              ].map((link) => (
                <li key={link.target}>
                  <button
                    type="button"
                    onClick={() => scrollTo(link.target)}
                    className="hover:text-sky-300 transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="mkt-mono uppercase tracking-wider text-[11px] text-slate-200 font-semibold">
              Get Started
            </p>
            <ul className="space-y-2">
              <li>
                <Link href="/book/pocket-desk" className="hover:text-sky-300 transition-colors">
                  Book a 10-Min Demo
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo(0)}
                  className="hover:text-sky-300 transition-colors cursor-pointer"
                >
                  10-Second Live Builder
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setSupportSent(false);
                    onSetSupportOpen(true);
                  }}
                  className="hover:text-sky-300 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-sky-400" />
                  {publicSupportEmail}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="mkt-mono uppercase tracking-wider text-[11px] text-slate-200 font-semibold">
              Compliance &amp; Legal
            </p>
            <ul className="space-y-2">
              <li>
                <Link href="/privacy" prefetch={false} className="hover:text-sky-300 transition-colors">
                  Privacy Policy &amp; SMS Opt-In
                </Link>
              </li>
              <li>
                <Link href="/terms" prefetch={false} className="hover:text-sky-300 transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li className="text-slate-500">
                CASL &amp; A2P 10DLC Compliant · All figures in CAD
              </li>
            </ul>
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
              className="w-full max-w-md rounded-3xl bg-[#0E1117] border border-white/15 p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] mkt-mono uppercase tracking-wider text-sky-300">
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

              <div className="rounded-xl bg-[#06070A] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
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
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-center space-y-2">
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
                    className="w-full rounded-xl bg-[#06070A] border border-white/15 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={supportSenderEmail}
                    onChange={(e) => setSupportSenderEmail(e.target.value)}
                    placeholder="Your email address"
                    className="w-full rounded-xl bg-[#06070A] border border-white/15 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  <textarea
                    rows={3}
                    required
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="How can we help?"
                    className="w-full rounded-xl bg-[#06070A] border border-white/15 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <a
                      href={`mailto:${routingEmail}?subject=${encodeURIComponent(
                        'Pocket Desk Support'
                      )}`}
                      className="text-xs text-sky-300 hover:text-sky-200 underline underline-offset-2"
                    >
                      Or email directly →
                    </a>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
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
