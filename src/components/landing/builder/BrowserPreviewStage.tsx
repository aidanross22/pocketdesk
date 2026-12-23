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
    <div className="flex-1 min-w-0 rounded-2xl bg-[#090B10] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden flex flex-col xl:max-h-[820px]">
      {/* Hardware Browser Chrome Top Bar */}
      <div className="bg-[#0E1117] border-b border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-3 shrink-0">
        {/* Traffic Lights */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-white/[0.14]" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/[0.14]" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/[0.14]" />
        </div>

        {/* Address Bar */}
        <div className="flex-1 max-w-lg mx-auto rounded-lg bg-[#06070A] border border-white/[0.08] px-3 py-1 flex items-center justify-between gap-2 min-w-0">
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
                  ? 'bg-emerald-500/12 text-emerald-400'
                  : 'bg-amber-500/12 text-amber-300'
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
            className="bg-[#090B10]/95 border-b border-sky-400/20 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)] shrink-0" />
              <span className="text-[11px] font-semibold text-sky-300 truncate">
                Selected: {selectedSection.title}
              </span>
              {abVariantActive && (
                <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-300">
                  A/B Variant {abVariantActive}
                </span>
              )}
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#161B22] border border-white/[0.1] p-1">
              <button
                type="button"
                disabled={rewritingSelected}
                onClick={() => onQuickAiRewrite(selectedSection)}
                className="px-2.5 py-1 rounded-lg hover:bg-sky-500/20 text-[11px] font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {rewritingSelected ? (
                  <Loader2 className="w-3 h-3 text-sky-400 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3 text-sky-400" />
                )}
                AI Rewrite
              </button>

              <span className="w-px h-3.5 bg-white/10" />

              <button
                type="button"
                onClick={() => onCycleLayout(selectedSection)}
                className="px-2.5 py-1 rounded-lg hover:bg-white/[0.08] text-[11px] font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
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
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'hover:bg-white/[0.08] text-slate-200'
                }`}
              >
                <FlaskConical className="w-3 h-3 text-sky-400" />
                A/B Test
              </button>

              <span className="w-px h-3.5 bg-white/10" />

              <button
                type="button"
                onClick={onCycleStyle}
                className="px-2.5 py-1 rounded-lg hover:bg-white/[0.08] text-[11px] font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Palette className="w-3 h-3 text-emerald-400" />
                Style
              </button>

              <span className="w-px h-3.5 bg-white/10" />

              <button
                type="button"
                onClick={() => onEditSection(selectedSection.id)}
                className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] font-semibold text-sky-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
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
        className="flex-1 overflow-auto bg-[#06070A] p-3 sm:p-5 flex justify-center items-start"
      >
        {!savedPage && !generating ? (
          <div className="relative overflow-hidden max-w-lg w-full my-10 os-panel p-7 text-center space-y-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 -top-14 h-36 bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.14),transparent_70%)]"
            />
            <div className="relative w-14 h-14 rounded-2xl bg-[#161B22] border border-sky-400/30 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6 text-sky-400" />
            </div>
            <div className="relative space-y-2">
              <h3 className="font-display text-xl font-bold tracking-[-0.02em] text-white">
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
              className="os-input relative w-full p-3 text-xs resize-none"
            />
            <div className="relative flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onGenerateWebsite(false)}
                className="os-btn-primary px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate with AI
              </button>
              <button
                type="button"
                onClick={() => onGenerateWebsite(true)}
                className="px-5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                Generate &amp; Publish Live
              </button>
            </div>
          </div>
        ) : generating ? (
          <div className="w-full max-w-3xl space-y-4 py-8">
            <div className="h-44 rounded-3xl skeleton-shimmer border border-white/[0.07]" />
            <div className="grid grid-cols-3 gap-4">
              <div className="h-28 rounded-2xl skeleton-shimmer border border-white/[0.07]" />
              <div className="h-28 rounded-2xl skeleton-shimmer border border-white/[0.07]" />
              <div className="h-28 rounded-2xl skeleton-shimmer border border-white/[0.07]" />
            </div>
            <div className="h-64 rounded-3xl skeleton-shimmer border border-white/[0.07]" />
          </div>
        ) : savedPage ? (
          /* Hardware Device Bezel Frame */
          <div
            style={{ width: viewportWidth, maxWidth: '100%' }}
            className={`rounded-[24px] bg-[#0E1117] p-2 border transition-all duration-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_50px_-20px_rgba(0,0,0,0.85)] ${
              selectedSection
                ? 'border-sky-400/40'
                : 'border-white/[0.09]'
            }`}
          >
            {previewDevice === 'mobile' && (
              <div className="w-16 h-1 rounded-full bg-white/[0.12] mx-auto mb-2 mt-0.5" />
            )}
            <div className="rounded-[18px] overflow-hidden border border-white/[0.07]">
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
          </div>
        ) : null}
      </div>
    </div>
  );
}
