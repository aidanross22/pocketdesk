'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { buildSiteUrl } from '@/lib/domains';
import {
  Check,
  Copy,
  ExternalLink,
  FlaskConical,
  LayoutGrid,
  Loader2,
  Lock,
  Palette,
  Pencil,
  Rocket,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { PublicServiceWebsite } from '../PublicServiceWebsite';
import {
  GoogleReview,
  LandingPageConfig,
  PageElementType,
  PageSection,
  PageSectionType,
  Tenant,
} from '@/types/pocketdesk';
import { PreviewDevice } from './conversionScoring';

interface BrowserPreviewStageProps {
  tenant: Tenant;
  savedPage: LandingPageConfig | undefined;
  reviews: GoogleReview[];
  generating: boolean;
  businessNotes: string;
  onChangeBusinessNotes: (notes: string) => void;
  onGenerateWebsite: (publishImmediately: boolean) => void;
  previewDevice: PreviewDevice;
  zoomPct: 75 | 90 | 100;
  liveUrl: string;
  livePath: string;
  encodedPortableParam: string;
  copiedUrl: boolean;
  onCopyLiveUrl: () => void;
  activeStepId: string;
  selectedSection: PageSection | null;
  onSelectSection: (sectionId: string | null) => void;
  onEditSection: (sectionId: string) => void;
  onMoveSection: (sectionId: string, dir: -1 | 1) => void;
  onDuplicateSection: (sectionId: string) => void;
  onDeleteSection: (sectionId: string) => void;
  onDropElementOnSection: (
    sectionId: string,
    elementType: PageElementType
  ) => void;
  onDropNewSection: (sectionType: PageSectionType) => void;
  onDeleteElement: (sectionId: string, elementId: string) => void;
  rewritingSelected: boolean;
  onQuickAiRewrite: (section: PageSection) => void;
  onCycleLayout: (section: PageSection) => void;
  onToggleAbTest: (section: PageSection) => void;
  abVariantActive: 'A' | 'B' | null;
  onCycleStyle: () => void;
}

export function BrowserPreviewStage({
  tenant,
  savedPage,
  reviews,
  generating,
  businessNotes,
  onChangeBusinessNotes,
  onGenerateWebsite,
  previewDevice,
  zoomPct,
  liveUrl,
  livePath,
  encodedPortableParam,
  copiedUrl,
  onCopyLiveUrl,
  activeStepId,
  selectedSection,
  onSelectSection,
  onEditSection,
  onMoveSection,
  onDuplicateSection,
  onDeleteSection,
  onDropElementOnSection,
  onDropNewSection,
  onDeleteElement,
  rewritingSelected,
  onQuickAiRewrite,
  onCycleLayout,
  onToggleAbTest,
  abVariantActive,
  onCycleStyle,
}: BrowserPreviewStageProps) {
  const displayUrl = liveUrl || buildSiteUrl(livePath || `/site/${tenant.slug}`);

  const viewportWidth =
    previewDevice === 'mobile'
      ? '390px'
      : previewDevice === 'tablet'
      ? '768px'
      : zoomPct === 75
      ? '86%'
      : zoomPct === 90
      ? '94%'
      : '100%';

  return (
    <div className="flex-1 min-w-0 rounded-2xl bg-[#0B0D15] border border-white/10 overflow-hidden flex flex-col xl:max-h-[820px]">
      {/* Browser Chrome Top Bar */}
      <div className="bg-[#11131D] border-b border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3 shrink-0">
        {/* Traffic Lights */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/75" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/75" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/75" />
        </div>

        {/* Address Bar */}
        <div className="flex-1 max-w-lg mx-auto rounded-lg bg-[#07080D] border border-white/10 px-3 py-1 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="font-mono-num text-[11px] text-slate-300 truncate">
              {displayUrl}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span
              className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded ${
                savedPage?.published
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              {savedPage?.published ? 'Live' : 'Draft'}
            </span>
            <button
              type="button"
              title="Copy Public URL"
              onClick={onCopyLiveUrl}
              className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
            >
              {copiedUrl ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>

        {/* Browser Right Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="Reset block selection"
            onClick={() => onSelectSection(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          {savedPage && (
            <a
              href={
                savedPage.published
                  ? liveUrl
                  : `${liveUrl}?p=${encodedPortableParam}`
              }
              target="_blank"
              rel="noopener noreferrer"
              title="Open preview in new tab"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Floating Selected Block Mini Toolbar */}
      <AnimatePresence>
        {savedPage && selectedSection && !generating && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="bg-[#0D101B]/95 border-b border-cyan-400/20 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)] shrink-0" />
              <span className="text-[11px] font-semibold text-cyan-200 truncate">
                Selected: {selectedSection.title}
              </span>
              {abVariantActive && (
                <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 text-violet-200">
                  A/B Variant {abVariantActive}
                </span>
              )}
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#161927] border border-white/15 p-1 shadow-lg">
              <button
                type="button"
                disabled={rewritingSelected}
                onClick={() => onQuickAiRewrite(selectedSection)}
                className="px-2.5 py-1 rounded-lg hover:bg-violet-600/30 text-[11px] font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {rewritingSelected ? (
                  <Loader2 className="w-3 h-3 text-cyan-300 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3 text-cyan-300" />
                )}
                AI Rewrite
              </button>

              <span className="w-px h-3.5 bg-white/10" />

              <button
                type="button"
                onClick={() => onCycleLayout(selectedSection)}
                className="px-2.5 py-1 rounded-lg hover:bg-white/10 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LayoutGrid className="w-3 h-3 text-slate-300" />
                Layout
              </button>

              <span className="w-px h-3.5 bg-white/10" />

              <button
                type="button"
                onClick={() => onToggleAbTest(selectedSection)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  abVariantActive === 'B'
                    ? 'bg-violet-600/30 text-violet-100'
                    : 'hover:bg-white/10 text-slate-200'
                }`}
              >
                <FlaskConical className="w-3 h-3 text-violet-300" />
                A/B Test
              </button>

              <span className="w-px h-3.5 bg-white/10" />

              <button
                type="button"
                onClick={onCycleStyle}
                className="px-2.5 py-1 rounded-lg hover:bg-white/10 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Palette className="w-3 h-3 text-emerald-300" />
                Style
              </button>

              <span className="w-px h-3.5 bg-white/10" />

              <button
                type="button"
                onClick={() => onEditSection(selectedSection.id)}
                className="px-2 py-1 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 text-[11px] font-semibold text-violet-100 inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Pencil className="w-3 h-3" />
                Edit
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scrollable Live Preview Stage */}
      <div
        onClick={() => onSelectSection(null)}
        className="flex-1 overflow-auto bg-[#06070C] p-3 sm:p-5 flex justify-center items-start"
      >
        {!savedPage && !generating ? (
          <div className="max-w-lg w-full my-10 rounded-3xl bg-[#11131D]/95 border border-white/10 p-7 text-center space-y-5 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-violet-600/30 border border-cyan-400/35 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6 text-cyan-300" />
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-xl font-bold text-white">
                Build {tenant.name}&apos;s Service Website with AI
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Generate your high-converting hero, transparent packages, 30-second quote form, 5-star reviews, and FAQs — then drag &amp; drop blocks or run 1-click CRO optimizations.
              </p>
            </div>
            <textarea
              rows={2}
              value={businessNotes}
              onChange={(e) => onChangeBusinessNotes(e.target.value)}
              placeholder={`Optional prompt (e.g. Same-day mobile service in ${tenant.city || 'your area'}, upfront pricing, 5-star guarantee)...`}
              className="w-full rounded-xl bg-[#07080D] border border-white/15 p-3 text-xs text-slate-100 resize-none"
            />
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onGenerateWebsite(false)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate with AI
              </button>
              <button
                type="button"
                onClick={() => onGenerateWebsite(true)}
                className="px-5 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                Generate &amp; Publish Live
              </button>
            </div>
          </div>
        ) : generating ? (
          <div className="w-full max-w-3xl space-y-4 py-8">
            <div className="h-44 rounded-3xl skeleton-shimmer border border-white/10" />
            <div className="grid grid-cols-3 gap-4">
              <div className="h-28 rounded-2xl skeleton-shimmer border border-white/10" />
              <div className="h-28 rounded-2xl skeleton-shimmer border border-white/10" />
              <div className="h-28 rounded-2xl skeleton-shimmer border border-white/10" />
            </div>
            <div className="h-64 rounded-3xl skeleton-shimmer border border-white/10" />
          </div>
        ) : savedPage ? (
          <div
            style={{ width: viewportWidth, maxWidth: '100%' }}
            className={`rounded-2xl border overflow-hidden shadow-2xl transition-all duration-300 ${
              selectedSection
                ? 'border-cyan-400/35 shadow-[0_0_30px_rgba(6,182,212,0.08)]'
                : 'border-white/15'
            }`}
          >
            <PublicServiceWebsite
              previewTenant={tenant}
              previewPage={savedPage}
              previewReviews={reviews}
              previewMode
              interactiveBuilder
              compactViewport={previewDevice === 'mobile'}
              activeStepId={activeStepId}
              selectedSectionId={selectedSection?.id ?? null}
              onSelectSection={(id) => onSelectSection(id)}
              onEditSection={(id) => onEditSection(id)}
              onMoveSection={onMoveSection}
              onDuplicateSection={onDuplicateSection}
              onDeleteSection={onDeleteSection}
              onDropElementOnSection={onDropElementOnSection}
              onDropNewSection={onDropNewSection}
              onDeleteElement={onDeleteElement}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
