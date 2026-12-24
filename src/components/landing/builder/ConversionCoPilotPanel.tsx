'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Globe,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CustomFormDef,
  CustomSurveyDef,
  LandingPageConfig,
  PageElement,
  PageElementType,
  PageSection,
  Tenant,
} from '@/types/pocketdesk';
import {
  ConversionAnalysis,
  CroActionType,
} from './conversionScoring';

export type RightPanelTab = 'copilot' | 'editor' | 'seo';

interface ConversionCoPilotPanelProps {
  tenant: Tenant;
  savedPage: LandingPageConfig | undefined;
  analysis: ConversionAnalysis;
  activeTab: RightPanelTab;
  onChangeTab: (tab: RightPanelTab) => void;
  onApplyCroSuggestion: (actionType: CroActionType) => void;
  // CRM sync real status
  bookingRoutingActive: boolean;
  instantSmsActive: boolean;
  requestAttributionLive: boolean;
  // Block editor props
  editingSection: PageSection | null;
  sectionAiPrompt: string;
  onChangeSectionAiPrompt: (val: string) => void;
  rewritingSection: boolean;
  onRewriteSection: () => void;
  onUpdateSectionFields: (
    sectionId: string,
    patch: Partial<Pick<PageSection, 'badge' | 'headline' | 'subheadline'>>
  ) => void;
  onUpdateElement: (
    sectionId: string,
    elementId: string,
    patch: Partial<PageElement>
  ) => void;
  onDeleteElement: (sectionId: string, elementId: string) => void;
  onInsertElement: (elementType: PageElementType, sectionId?: string) => void;
  targetForms: CustomFormDef[];
  targetSurveys: CustomSurveyDef[];
  onOpenFormsStudio: (mode: 'forms' | 'surveys') => void;
  // SEO & Links props
  liveUrl: string;
  copiedUrl: boolean;
  onCopyLiveUrl: () => void;
  onCopyPortableUrl: () => void;
  conversionRate: string;
  onUpdateSeo: (
    patch: Partial<
      Pick<
        LandingPageConfig,
        | 'seoTitle'
        | 'seoDescription'
        | 'seoKeywords'
        | 'ogTitle'
        | 'ogDescription'
        | 'ogImageUrl'
        | 'canonicalUrl'
        | 'noIndex'
        | 'customDomain'
        | 'customDomainVerified'
        | 'customDomainStatus'
      >
    >
  ) => void;
}

export function ConversionCoPilotPanel({
  tenant,
  savedPage,
  analysis,
  activeTab,
  onChangeTab,
  onApplyCroSuggestion,
  bookingRoutingActive,
  instantSmsActive,
  requestAttributionLive,
  editingSection,
  sectionAiPrompt,
  onChangeSectionAiPrompt,
  rewritingSection,
  onRewriteSection,
  onUpdateSectionFields,
  onUpdateElement,
  onDeleteElement,
  onInsertElement,
  targetForms,
  targetSurveys,
  onOpenFormsStudio,
  liveUrl,
  copiedUrl,
  onCopyLiveUrl,
  onCopyPortableUrl,
  conversionRate,
  onUpdateSeo,
}: ConversionCoPilotPanelProps) {
  const unappliedSuggestions = analysis.suggestions.filter((s) => !s.applied);
  const visibleSuggestions =
    unappliedSuggestions.length > 0
      ? unappliedSuggestions.slice(0, 3)
      : analysis.suggestions.slice(0, 3);

  const heroHeadlinePreview =
    savedPage?.headline || `${tenant.name} — Fast Quotes & Booked Jobs`;

  return (
    <aside className="w-full xl:w-[315px] shrink-0 os-panel p-4 flex flex-col gap-4 overflow-y-auto xl:max-h-[820px]">
      {/* Top Mode Switcher */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#090B10] border border-white/[0.08] p-1 text-[10px] font-semibold">
        {(
          [
            { id: 'copilot' as RightPanelTab, label: 'Co-Pilot', icon: Brain },
            { id: 'editor' as RightPanelTab, label: 'Block', icon: SlidersHorizontal },
            { id: 'seo' as RightPanelTab, label: 'SEO', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`relative py-1.5 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="hqLandingRightTab"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-[#161B22] border border-sky-400/35"
                />
              )}
              <Icon
                className={`relative z-10 w-3 h-3 ${
                  isActive ? 'text-sky-400' : 'text-slate-500'
                }`}
              />
              <span className="relative z-10">{tab.label}</span>
              {tab.id === 'editor' && editingSection && (
                <span className="relative z-10 w-1.5 h-1.5 rounded-full bg-sky-400" />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: AI CONVERSION CO-PILOT */}
      {activeTab === 'copilot' && (
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#161B22] border border-sky-400/25 flex items-center justify-center shrink-0">
              <Brain className="w-4 h-4 text-sky-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xs font-bold tracking-wider uppercase text-slate-100">
                AI Conversion Co-Pilot
              </h2>
              <p className="text-[10px] font-mono-num uppercase tracking-wide text-slate-400">
                AI Optimization Engine:{' '}
                <span className="text-emerald-400">ACTIVE</span>
              </p>
            </div>
          </div>

          {/* Conversion Predictor Card */}
          <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-3.5 space-y-2">
            <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
              Conversion Predictor
            </p>
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-num text-2xl font-extrabold text-white">
                  {analysis.estCvrPct}%
                </span>
                <span className="text-[10px] font-mono-num uppercase text-slate-400">
                  Est. CVR
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 font-mono-num text-[10px] font-semibold text-emerald-400">
                {analysis.aiUpliftPct} AI uplift
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span
                className={`w-2 h-2 rounded-full ${
                  analysis.score >= 80
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]'
                    : analysis.score >= 55
                    ? 'bg-sky-400'
                    : 'bg-amber-400'
                }`}
              />
              <span className="text-slate-300 font-medium">
                {analysis.tierLabel}
              </span>
            </div>
          </div>

          {/* Attention Heatmap Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400 inline-flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-400" />
                Attention Heatmap Preview
              </p>
              <span className="text-[9px] font-mono-num text-sky-400">
                LIVE
              </span>
            </div>

            <div className="relative rounded-xl border border-white/[0.08] bg-[#090B10] overflow-hidden p-3 h-[116px] flex flex-col justify-between select-none">
              {/* Mini wireframe of current page */}
              <div className="relative z-10 space-y-1.5 text-center">
                <div className="flex items-center justify-between text-[7px] text-slate-400 px-1">
                  <span className="font-bold text-slate-200 truncate max-w-[90px]">
                    {tenant.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-200">
                    Book Now
                  </span>
                </div>
                <p className="font-display text-[10px] font-extrabold text-white leading-tight line-clamp-2 px-2 pt-0.5">
                  {heroHeadlinePreview}
                </p>
                <div className="flex items-center justify-center gap-1.5 pt-0.5">
                  <span className="px-2 py-0.5 rounded bg-sky-400/90 text-[7px] font-bold text-slate-950">
                    {savedPage?.primaryCtaLabel?.slice(0, 18) || 'Get Quote'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/15 text-[7px] font-medium text-white">
                    Book Slot
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1 pt-0.5">
                  <span className="w-10 h-1.5 rounded-full bg-white/15" />
                  <span className="w-8 h-1.5 rounded-full bg-white/10" />
                  <span className="w-10 h-1.5 rounded-full bg-white/15" />
                </div>
              </div>

              {/* Multi-stop CSS Attention Heatmap Gradient Overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 mix-blend-screen opacity-85"
                style={{
                  background: [
                    'radial-gradient(ellipse 46% 36% at 50% 38%, rgba(239, 68, 68, 0.72) 0%, rgba(245, 158, 11, 0.5) 40%, rgba(16, 185, 129, 0.25) 70%, transparent 100%)',
                    analysis.hasCta
                      ? 'radial-gradient(ellipse 32% 28% at 42% 68%, rgba(250, 204, 21, 0.78) 0%, rgba(16, 185, 129, 0.42) 55%, transparent 100%)'
                      : '',
                    analysis.hasForm
                      ? 'radial-gradient(ellipse 52% 24% at 52% 92%, rgba(56, 189, 248, 0.52) 0%, rgba(37, 99, 235, 0.32) 60%, transparent 100%)'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(', '),
                }}
              />
            </div>

            <p className="text-center text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
              Heatmap Preview:{' '}
              <span className="text-slate-200">
                {analysis.heroFocusPct}% Hero Focus
              </span>
            </p>
          </div>

          {/* One-Click CRO Suggestions */}
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
                One-Click CRO Suggestions
              </p>
              <span className="text-[10px] font-mono-num text-emerald-400">
                {analysis.suggestions.filter((s) => s.applied).length}/
                {analysis.suggestions.length}
              </span>
            </div>

            {!savedPage ? (
              <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-3 text-[11px] text-slate-400">
                Generate your page first to unlock live 1-click CRO optimizations.
              </div>
            ) : (
              <div className="space-y-2">
                {visibleSuggestions.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#090B10] border border-white/[0.07] p-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-100 leading-snug">
                        {item.title}
                      </p>
                      <p className="text-[10px] font-mono-num text-emerald-400 mt-0.5">
                        {item.impactLabel}
                      </p>
                    </div>
                    {item.applied ? (
                      <span className="px-2 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-[10px] font-semibold text-emerald-400 inline-flex items-center gap-1 shrink-0">
                        <Check className="w-3 h-3" />
                        Done
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onApplyCroSuggestion(item.actionType)}
                        className="px-2.5 py-1 rounded-lg bg-[#161B22] hover:bg-sky-500/20 border border-white/[0.1] hover:border-sky-400/40 text-[11px] font-semibold text-white shrink-0 cursor-pointer transition-colors"
                      >
                        Apply
                      </button>
                    )}
                  </div>
                ))}

                {unappliedSuggestions.length === 0 && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 flex items-center gap-2 text-[11px] text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    All high-impact CRO checks are active on this page.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live CRM Sync Status List */}
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
              Live CRM Sync
            </p>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      bookingRoutingActive ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  Booking Routing:
                </span>
                <span
                  className={`font-mono-num text-[10px] font-bold uppercase ${
                    bookingRoutingActive ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {bookingRoutingActive ? 'ACTIVE' : 'PAUSED'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      instantSmsActive ? 'bg-emerald-400' : 'bg-sky-400'
                    }`}
                  />
                  Instant SMS Follow-Up:
                </span>
                <span
                  className={`font-mono-num text-[10px] font-bold uppercase ${
                    instantSmsActive ? 'text-emerald-400' : 'text-sky-400'
                  }`}
                >
                  {instantSmsActive ? 'ON' : 'READY'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      requestAttributionLive ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  Request Attribution:
                </span>
                <span
                  className={`font-mono-num text-[10px] font-bold uppercase ${
                    requestAttributionLive
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  {requestAttributionLive ? 'LIVE' : 'DRAFT'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onChangeTab('seo')}
              className="w-full mt-1 rounded-xl bg-[#090B10] hover:bg-white/[0.04] border border-white/[0.08] px-3 py-2 flex items-center gap-2 text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="truncate">
                {analysis.hasSeo
                  ? 'AI SEO & Meta Tags optimized for Local Search'
                  : 'Configure SEO Title & Meta Description →'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: BLOCK & ELEMENT EDITOR */}
      {activeTab === 'editor' && (
        <div className="space-y-4">
          {!editingSection || !savedPage ? (
            <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-4 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-200">
                No Block Selected
              </p>
              <p className="text-[11px] text-slate-400">
                Click any block on the live preview or in the left Draggable Page Blocks list to edit its copy, buttons, or embedded forms.
              </p>
            </div>
          ) : (
            <>
              <div className="pb-2 border-b border-white/[0.06]">
                <p className="text-[10px] font-mono-num uppercase text-sky-400">
                  Block Inspector
                </p>
                <h3 className="font-display text-sm font-bold tracking-[-0.02em] text-white">
                  {editingSection.title}
                </h3>
              </div>

              {/* Inline Gemini Section Rewrite */}
              <div
                className={`rounded-xl bg-[#090B10] border border-sky-400/25 p-3 space-y-2 ${
                  rewritingSection ? 'hq-ai-breathing' : ''
                }`}
              >
                <p className="text-[11px] font-semibold text-sky-300 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                  AI Block Copy Rewrite
                </p>
                <input
                  type="text"
                  value={sectionAiPrompt}
                  onChange={(e) => onChangeSectionAiPrompt(e.target.value)}
                  placeholder="e.g. Make headline urgent for same-day service..."
                  className="os-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={rewritingSection}
                  onClick={onRewriteSection}
                  className="os-btn-primary w-full py-2 rounded-lg disabled:opacity-60 text-xs font-semibold cursor-pointer"
                >
                  {rewritingSection ? 'Rewriting...' : 'Rewrite Block with AI'}
                </button>
              </div>

              {/* Section Fields */}
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                    Badge / Eyebrow
                  </label>
                  <input
                    type="text"
                    value={editingSection.badge || ''}
                    onChange={(e) =>
                      onUpdateSectionFields(editingSection.id, {
                        badge: e.target.value,
                      })
                    }
                    className="os-input w-full px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                    Headline
                  </label>
                  <input
                    type="text"
                    value={editingSection.headline || ''}
                    onChange={(e) =>
                      onUpdateSectionFields(editingSection.id, {
                        headline: e.target.value,
                      })
                    }
                    className="os-input w-full px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                    Subheadline
                  </label>
                  <textarea
                    rows={3}
                    value={editingSection.subheadline || ''}
                    onChange={(e) =>
                      onUpdateSectionFields(editingSection.id, {
                        subheadline: e.target.value,
                      })
                    }
                    className="os-input w-full px-3 py-2 text-xs resize-none"
                  />
                </div>
              </div>

              {/* Quick Insert Element */}
              <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                <p className="text-[10px] font-mono-num uppercase text-slate-400">
                  Quick Add Element
                </p>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { type: 'button', label: '+ CTA' },
                      { type: 'list', label: '+ Checklist' },
                      { type: 'text', label: '+ Text' },
                      { type: 'video', label: '+ Video' },
                      { type: 'custom_form', label: '+ Form' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() =>
                        onInsertElement(item.type, editingSection.id)
                      }
                      className="pd-btn-secondary px-2 py-1 rounded-lg text-[10px] font-medium cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Elements inside this block */}
              <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
                <p className="text-[10px] font-mono-num uppercase text-slate-400">
                  Elements in Block ({editingSection.elements.length})
                </p>

                {editingSection.elements.map((el) => (
                  <div
                    key={el.id}
                    className="rounded-xl bg-[#090B10] border border-white/[0.07] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono-num uppercase text-sky-400">
                        {el.label || el.type}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onDeleteElement(editingSection.id, el.id)
                        }
                        className="text-slate-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={el.content}
                      onChange={(e) =>
                        onUpdateElement(editingSection.id, el.id, {
                          content: e.target.value,
                        })
                      }
                      className="os-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />

                    {(el.type === 'image' || el.type === 'video') && (
                      <input
                        type="text"
                        value={el.mediaUrl || ''}
                        onChange={(e) =>
                          onUpdateElement(editingSection.id, el.id, {
                            mediaUrl: e.target.value,
                          })
                        }
                        placeholder={
                          el.type === 'video'
                            ? 'YouTube or Vimeo URL...'
                            : 'Image URL...'
                        }
                        className="os-input w-full rounded-lg px-2.5 py-1.5 font-mono-num text-[11px]"
                      />
                    )}

                    {el.type === 'button' && (
                      <select
                        value={el.buttonAction || 'scroll_quote'}
                        onChange={(e) =>
                          onUpdateElement(editingSection.id, el.id, {
                            buttonAction: e.target
                              .value as PageElement['buttonAction'],
                          })
                        }
                        className="os-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <option value="scroll_quote">
                          Scroll to Quote Form
                        </option>
                        <option value="scroll_booking">
                          Scroll to Booking Calendar
                        </option>
                        <option value="tel_call">Click to Call Business</option>
                        <option value="external_url">Open Custom Link</option>
                      </select>
                    )}

                    {(el.type === 'list' || el.type === 'icon_row') && (
                      <textarea
                        rows={3}
                        value={(el.items || []).join('\n')}
                        onChange={(e) =>
                          onUpdateElement(editingSection.id, el.id, {
                            items: e.target.value.split('\n').filter(Boolean),
                          })
                        }
                        placeholder="One item per line..."
                        className="os-input w-full rounded-lg p-2 text-[11px] resize-none"
                      />
                    )}

                    {el.type === 'custom_form' && (
                      <div className="space-y-1.5">
                        <select
                          value={el.formId || ''}
                          onChange={(e) =>
                            onUpdateElement(editingSection.id, el.id, {
                              formId: e.target.value || undefined,
                            })
                          }
                          className="os-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <option value="">Auto (First Custom Form)</option>
                          {targetForms.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name} ({f.fields.length} fields)
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onOpenFormsStudio('forms')}
                          className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                        >
                          Open Custom Forms Builder →
                        </button>
                      </div>
                    )}

                    {el.type === 'custom_survey' && (
                      <div className="space-y-1.5">
                        <select
                          value={el.surveyId || ''}
                          onChange={(e) =>
                            onUpdateElement(editingSection.id, el.id, {
                              surveyId: e.target.value || undefined,
                            })
                          }
                          className="os-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <option value="">Auto (First Custom Survey)</option>
                          {targetSurveys.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.questions.length} Qs)
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onOpenFormsStudio('surveys')}
                          className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                        >
                          Open Custom Surveys Builder →
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: SEO, METRICS & SHARE LINKS */}
      {activeTab === 'seo' && (
        <div className="space-y-4">
          {!savedPage ? (
            <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-4 text-center text-xs text-slate-400">
              Generate your website first to manage SEO tags and share links.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-2.5">
                  <p className="text-[10px] text-slate-400">Views</p>
                  <p className="font-mono-num text-base font-bold text-slate-100">
                    {savedPage.pageViews}
                  </p>
                </div>
                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-2.5">
                  <p className="text-[10px] text-slate-400">Requests</p>
                  <p className="font-mono-num text-base font-bold text-emerald-400">
                    {savedPage.quoteSubmissions}
                  </p>
                </div>
                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-2.5">
                  <p className="text-[10px] text-slate-400">Conv.</p>
                  <p className="font-mono-num text-base font-bold text-sky-400">
                    {conversionRate}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono-num uppercase text-slate-400">
                  Public Website URL
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={liveUrl}
                    className="os-input flex-1 min-w-0 rounded-lg px-2.5 py-1.5 font-mono-num text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={onCopyLiveUrl}
                    className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    {copiedUrl ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={onCopyPortableUrl}
                className="pd-btn-secondary w-full py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-sky-400" />
                Copy Portable Share Link
              </button>

              <div className="space-y-3 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono-num uppercase text-sky-300 font-semibold">
                    Custom &amp; AI SEO
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await fetch('/api/ai/landing-page', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          mode: 'generate_seo',
                          businessName: tenant.name,
                          vertical: tenant.vertical,
                          city: tenant.city,
                          services: tenant.services.map((s) => ({
                            name: s.name,
                            priceRange: s.priceRange,
                          })),
                          targetDomain: savedPage.customDomain || liveUrl,
                          businessNotes: savedPage.subheadline,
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
                        onUpdateSeo({
                          seoTitle: json.data.seoTitle || savedPage.seoTitle,
                          seoDescription: json.data.seoDescription || savedPage.seoDescription,
                          seoKeywords: json.data.seoKeywords || savedPage.seoKeywords,
                          ogTitle: json.data.ogTitle || savedPage.ogTitle,
                          ogDescription: json.data.ogDescription || savedPage.ogDescription,
                        });
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[10px] font-semibold text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    AI SEO
                  </button>
                </div>

                {/* Live SERP Preview */}
                <div className="rounded-xl bg-[#090B10] border border-white/[0.08] p-3 space-y-0.5">
                  <p className="text-[9px] font-mono-num text-emerald-400 truncate">
                    {savedPage.customDomain
                      ? `https://${savedPage.customDomain}`
                      : liveUrl}
                  </p>
                  <p className="text-xs font-medium text-sky-300 truncate">
                    {savedPage.seoTitle || `${tenant.name} — ${tenant.city}`}
                  </p>
                  <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">
                    {savedPage.seoDescription || 'Add a meta description for search results.'}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-mono-num uppercase text-slate-400">
                      SEO Title
                    </label>
                    <span className={`text-[9px] font-mono-num ${(savedPage.seoTitle || '').length > 60 ? 'text-amber-300' : 'text-slate-500'}`}>
                      {(savedPage.seoTitle || '').length}/60
                    </span>
                  </div>
                  <input
                    type="text"
                    value={savedPage.seoTitle}
                    onChange={(e) => onUpdateSeo({ seoTitle: e.target.value })}
                    className="os-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-mono-num uppercase text-slate-400">
                      SEO Description
                    </label>
                    <span className={`text-[9px] font-mono-num ${(savedPage.seoDescription || '').length > 160 ? 'text-amber-300' : 'text-slate-500'}`}>
                      {(savedPage.seoDescription || '').length}/160
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={savedPage.seoDescription}
                    onChange={(e) =>
                      onUpdateSeo({ seoDescription: e.target.value })
                    }
                    className="os-input w-full px-3 py-2 text-xs resize-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                    Keywords
                  </label>
                  <input
                    type="text"
                    value={savedPage.seoKeywords || ''}
                    onChange={(e) => onUpdateSeo({ seoKeywords: e.target.value })}
                    placeholder="plumbing calgary, emergency plumber..."
                    className="os-input w-full px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                    Open Graph Title
                  </label>
                  <input
                    type="text"
                    value={savedPage.ogTitle || ''}
                    onChange={(e) => onUpdateSeo({ ogTitle: e.target.value })}
                    placeholder={savedPage.seoTitle || tenant.name}
                    className="os-input w-full px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                    Canonical URL (Optional)
                  </label>
                  <input
                    type="text"
                    value={savedPage.canonicalUrl || ''}
                    onChange={(e) => onUpdateSeo({ canonicalUrl: e.target.value })}
                    placeholder={savedPage.customDomain ? `https://${savedPage.customDomain}` : liveUrl}
                    className="os-input w-full px-3 py-1.5 font-mono-num text-[11px]"
                  />
                </div>
                <label className="flex items-center justify-between gap-2 rounded-xl bg-[#090B10] border border-white/[0.07] px-3 py-2 cursor-pointer">
                  <span className="text-[11px] text-slate-300">
                    Hide from search engines (noindex)
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(savedPage.noIndex)}
                    onChange={(e) => onUpdateSeo({ noIndex: e.target.checked })}
                    className="accent-sky-500 cursor-pointer"
                  />
                </label>
              </div>

              {/* Sub-Account Custom Domain */}
              <div className="space-y-2.5 pt-3 border-t border-white/[0.06]">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] font-mono-num uppercase text-emerald-300 font-semibold">
                    Custom Domain (Launch Site)
                  </label>
                  <span
                    className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded border ${
                      savedPage.customDomainVerified
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : savedPage.customDomain
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                        : 'bg-white/[0.04] border-white/10 text-slate-500'
                    }`}
                  >
                    {savedPage.customDomainVerified
                      ? 'Verified'
                      : savedPage.customDomain
                      ? 'Pending DNS'
                      : 'Not Set'}
                  </span>
                </div>
                <input
                  type="text"
                  value={savedPage.customDomain || ''}
                  onChange={(e) => {
                    const clean = e.target.value
                      .toLowerCase()
                      .replace(/^https?:\/\//, '')
                      .replace(/\/.*$/, '');
                    onUpdateSeo({
                      customDomain: clean || undefined,
                      customDomainVerified: false,
                      customDomainStatus: clean ? 'pending_dns' : 'unconfigured',
                    });
                  }}
                  placeholder={`e.g. www.${tenant.slug}.com`}
                  className="os-input w-full px-3 py-2 font-mono-num text-[11px]"
                />
                {savedPage.customDomain && (
                  <div className="rounded-xl bg-[#090B10] border border-white/[0.08] p-2.5 space-y-1.5 text-[10px] text-slate-400">
                    <p className="font-semibold text-slate-200">
                      DNS Record Required:
                    </p>
                    <p className="font-mono-num text-emerald-300 break-all">
                      CNAME · {savedPage.customDomain} → getpocketdesk.ca
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSeo({
                          customDomainVerified: true,
                          customDomainStatus: 'verified',
                        });
                      }}
                      className="mt-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300 cursor-pointer"
                    >
                      Mark DNS Verified &amp; Save
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
