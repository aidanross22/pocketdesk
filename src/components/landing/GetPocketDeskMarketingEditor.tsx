'use client';

import React, { useState } from 'react';
import {
  Check,
  ExternalLink,
  Globe,
  RotateCcw,
  Save,
  Search,
  Sparkles,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { buildSiteUrl, SITE_DOMAIN } from '@/lib/domains';
import { MarketingSiteOverrides } from '@/types/pocketdesk';

export function GetPocketDeskMarketingEditor() {
  const { db, pushToast } = usePocketDesk();
  const saved = db.marketingSiteOverrides || {};

  const [form, setForm] = useState<MarketingSiteOverrides>({
    announcementBadge: saved.announcementBadge || '',
    heroHeadlineLine1: saved.heroHeadlineLine1 || 'Never lose a job to a missed call.',
    heroHeadlineLine2:
      saved.heroHeadlineLine2 ||
      "The pocket-sized command center that answers, quotes, and books while you're on the job.",
    heroSubticker:
      saved.heroSubticker ||
      'AVG TEXT-BACK: 8s  •  DEPOSIT LOCK-IN: AUTOMATED  •  BUILT FOR LOCAL TRADES',
    primaryCtaLabel: saved.primaryCtaLabel || 'Build My Setup Free',
    secondaryCtaLabel: saved.secondaryCtaLabel || 'Watch 60s Demo',
    closingHeadline: saved.closingHeadline || 'Put your business in your pocket.',
    closingCtaLabel: saved.closingCtaLabel || 'Start Free',
    seoTitle:
      saved.seoTitle ||
      'Pocket Desk — AI Missed-Call Text-Back, Quotes & Booking for Local Trades',
    seoDescription:
      saved.seoDescription ||
      'Never lose a job to a missed call. Automated missed-call text-back, photo-to-quote estimates, and instant online booking built for service businesses.',
    seoKeywords:
      saved.seoKeywords ||
      'missed call text back, local trades software, mobile detailing booking, plumbing quote app, service business OS',
    ogTitle: saved.ogTitle || 'Pocket Desk — Your Business in Your Pocket',
    ogDescription:
      saved.ogDescription ||
      'Answers missed calls in seconds, drafts tiered estimates, and locks in booked jobs automatically.',
    starterPriceMonthly: saved.starterPriceMonthly ?? 199,
    growthPriceMonthly: saved.growthPriceMonthly ?? 449,
    landingAddonPriceMonthly: saved.landingAddonPriceMonthly ?? 99,
  });
  const [generatingSeo, setGeneratingSeo] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  function updateField<K extends keyof MarketingSiteOverrides>(
    key: K,
    value: MarketingSiteOverrides[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleGenerateAiSeo() {
    setGeneratingSeo(true);
    try {
      const res = await fetch('/api/ai/landing-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate_seo',
          businessName: 'Pocket Desk',
          targetDomain: SITE_DOMAIN,
          vertical: 'local service business software',
          city: 'Canada & North America',
          services: [
            { name: 'Missed-Call Text-Back', priceRange: '$199/mo' },
            { name: 'Photo-to-Quote AI', priceRange: '$449/mo' },
            { name: 'Online Booking & Deposits', priceRange: 'Included' },
            { name: '5-Star Review Shield', priceRange: 'Included' },
          ],
          businessNotes: form.heroHeadlineLine2,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: {
          seoTitle?: string;
          seoDescription?: string;
          seoKeywords?: string;
          ogTitle?: string;
          ogDescription?: string;
        };
      } | null;
      if (json?.data) {
        setForm((prev) => ({
          ...prev,
          seoTitle: json.data?.seoTitle || prev.seoTitle,
          seoDescription: json.data?.seoDescription || prev.seoDescription,
          seoKeywords: json.data?.seoKeywords || prev.seoKeywords,
          ogTitle: json.data?.ogTitle || prev.ogTitle,
          ogDescription: json.data?.ogDescription || prev.ogDescription,
        }));
        pushToast({
          title: 'AI SEO Generated for getpocketdesk.ca',
          description: 'Review the SERP preview below and click Publish Updates.',
        });
      }
    } catch {
      pushToast({
        tone: 'error',
        title: 'AI SEO Generation Failed',
        description: 'Could not reach /api/ai/landing-page.',
      });
    } finally {
      setGeneratingSeo(false);
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    dataService.saveMarketingSiteOverrides(form);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
    pushToast({
      title: `Published updates to ${SITE_DOMAIN}`,
      description: 'Hero copy, pricing labels, and custom SEO are saved.',
    });
  }

  function handleReset() {
    dataService.resetMarketingSiteOverrides();
    setForm({
      announcementBadge: '',
      heroHeadlineLine1: 'Never lose a job to a missed call.',
      heroHeadlineLine2:
        "The pocket-sized command center that answers, quotes, and books while you're on the job.",
      heroSubticker:
        'AVG TEXT-BACK: 8s  •  DEPOSIT LOCK-IN: AUTOMATED  •  BUILT FOR LOCAL TRADES',
      primaryCtaLabel: 'Build My Setup Free',
      secondaryCtaLabel: 'Watch 60s Demo',
      closingHeadline: 'Put your business in your pocket.',
      closingCtaLabel: 'Start Free',
      seoTitle:
        'Pocket Desk — AI Missed-Call Text-Back, Quotes & Booking for Local Trades',
      seoDescription:
        'Never lose a job to a missed call. Automated missed-call text-back, photo-to-quote estimates, and instant online booking built for service businesses.',
      seoKeywords:
        'missed call text back, local trades software, mobile detailing booking, plumbing quote app, service business OS',
      ogTitle: 'Pocket Desk — Your Business in Your Pocket',
      ogDescription:
        'Answers missed calls in seconds, drafts tiered estimates, and locks in booked jobs automatically.',
      starterPriceMonthly: 199,
      growthPriceMonthly: 449,
      landingAddonPriceMonthly: 99,
    });
    pushToast({ title: `Reset ${SITE_DOMAIN} to default copy & SEO` });
  }

  const titleLen = (form.seoTitle || '').length;
  const descLen = (form.seoDescription || '').length;

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="os-panel p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-sky-400" />
            <h2 className="font-display text-base font-bold text-white">
              {SITE_DOMAIN} Live Site &amp; SEO Editor
            </h2>
            <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-400">
              Primary Domain
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Update the public marketing homepage headline, CTAs, pricing display, and custom / AI SEO metadata for <strong className="text-slate-200">{SITE_DOMAIN}</strong>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={buildSiteUrl('/')}
            target="_blank"
            rel="noopener noreferrer"
            className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium text-slate-200 inline-flex items-center gap-1.5"
          >
            Open Live Site
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={handleReset}
            className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            type="submit"
            className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {savedNotice ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Saved!
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                Publish Updates
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Hero & Closing Stage Content */}
        <div className="os-panel p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-white">
            Hero &amp; Closing Stage Content
          </h3>
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                Hero Headline (Line 1)
              </label>
              <input
                type="text"
                value={form.heroHeadlineLine1 || ''}
                onChange={(e) => updateField('heroHeadlineLine1', e.target.value)}
                className="os-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                Hero Subheadline (Line 2)
              </label>
              <textarea
                rows={2}
                value={form.heroHeadlineLine2 || ''}
                onChange={(e) => updateField('heroHeadlineLine2', e.target.value)}
                className="os-input w-full px-3 py-2 text-xs resize-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                Monospace Status Ticker
              </label>
              <input
                type="text"
                value={form.heroSubticker || ''}
                onChange={(e) => updateField('heroSubticker', e.target.value)}
                className="os-input w-full px-3 py-2 font-mono-num text-[11px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Primary CTA Label
                </label>
                <input
                  type="text"
                  value={form.primaryCtaLabel || ''}
                  onChange={(e) => updateField('primaryCtaLabel', e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Secondary CTA Label
                </label>
                <input
                  type="text"
                  value={form.secondaryCtaLabel || ''}
                  onChange={(e) => updateField('secondaryCtaLabel', e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Closing Headline
                </label>
                <input
                  type="text"
                  value={form.closingHeadline || ''}
                  onChange={(e) => updateField('closingHeadline', e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Closing CTA
                </label>
                <input
                  type="text"
                  value={form.closingCtaLabel || ''}
                  onChange={(e) => updateField('closingCtaLabel', e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-white/[0.06]">
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Starter $/mo
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.starterPriceMonthly ?? 199}
                  onChange={(e) =>
                    updateField('starterPriceMonthly', Number(e.target.value) || 0)
                  }
                  className="os-input w-full px-2.5 py-1.5 font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Growth $/mo
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.growthPriceMonthly ?? 449}
                  onChange={(e) =>
                    updateField('growthPriceMonthly', Number(e.target.value) || 0)
                  }
                  className="os-input w-full px-2.5 py-1.5 font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Site Add-on $
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.landingAddonPriceMonthly ?? 99}
                  onChange={(e) =>
                    updateField('landingAddonPriceMonthly', Number(e.target.value) || 0)
                  }
                  className="os-input w-full px-2.5 py-1.5 font-mono-num text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Custom SEO & AI SEO */}
        <div className="os-panel p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-sky-400" />
              Custom &amp; AI SEO ({SITE_DOMAIN})
            </h3>
            <button
              type="button"
              disabled={generatingSeo}
              onClick={() => void handleGenerateAiSeo()}
              className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className={`w-3.5 h-3.5 ${generatingSeo ? 'animate-spin' : ''}`} />
              {generatingSeo ? 'Generating...' : 'Generate SEO with AI'}
            </button>
          </div>

          {/* Google SERP Preview */}
          <div className="rounded-xl bg-[#090B10] border border-white/[0.08] p-3.5 space-y-1">
            <p className="text-[10px] font-mono-num uppercase text-slate-500">
              Google Search Preview
            </p>
            <p className="text-[11px] text-emerald-400 font-mono-num">
              https://{SITE_DOMAIN}
            </p>
            <p className="text-sm font-medium text-sky-300 leading-snug line-clamp-1">
              {form.seoTitle || 'Pocket Desk'}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
              {form.seoDescription || 'Add a meta description...'}
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-mono-num uppercase text-slate-400">
                  SEO Title
                </label>
                <span
                  className={`text-[10px] font-mono-num ${
                    titleLen > 60 ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {titleLen}/60
                </span>
              </div>
              <input
                type="text"
                value={form.seoTitle || ''}
                onChange={(e) => updateField('seoTitle', e.target.value)}
                className="os-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-mono-num uppercase text-slate-400">
                  Meta Description
                </label>
                <span
                  className={`text-[10px] font-mono-num ${
                    descLen > 160 ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {descLen}/160
                </span>
              </div>
              <textarea
                rows={3}
                value={form.seoDescription || ''}
                onChange={(e) => updateField('seoDescription', e.target.value)}
                className="os-input w-full px-3 py-2 text-xs resize-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                Keywords (comma-separated)
              </label>
              <input
                type="text"
                value={form.seoKeywords || ''}
                onChange={(e) => updateField('seoKeywords', e.target.value)}
                className="os-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Open Graph Title
                </label>
                <input
                  type="text"
                  value={form.ogTitle || ''}
                  onChange={(e) => updateField('ogTitle', e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Open Graph Description
                </label>
                <input
                  type="text"
                  value={form.ogDescription || ''}
                  onChange={(e) => updateField('ogDescription', e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
