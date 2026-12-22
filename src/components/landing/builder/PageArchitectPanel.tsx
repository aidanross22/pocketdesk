'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarCheck2,
  ClipboardList,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  GripVertical,
  HelpCircle,
  Layers,
  LayoutTemplate,
  ListChecks,
  MessageSquareQuote,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  X,
} from 'lucide-react';
import {
  LandingPageGoal,
  LandingPageTheme,
  PageElementType,
  PageSection,
  PageSectionType,
  SiteBuilderStep,
  Tenant,
} from '@/types/pocketdesk';
import {
  CONTENT_ELEMENTS,
  CONVERSION_ELEMENTS,
  SECTION_TEMPLATES,
  THEME_OPTIONS,
} from './conversionScoring';

interface PageArchitectPanelProps {
  tenant: Tenant;
  geminiConfigured: boolean;
  goalInput: LandingPageGoal;
  onChangeGoal: (goal: LandingPageGoal) => void;
  businessNotes: string;
  onChangeBusinessNotes: (notes: string) => void;
  generating: boolean;
  hasPage: boolean;
  onGenerateWebsite: () => void;
  activeTheme: LandingPageTheme;
  onSelectTheme: (theme: LandingPageTheme) => void;
  sections: PageSection[];
  selectedSectionId: string | null;
  onSelectSection: (sectionId: string) => void;
  onEditSection: (sectionId: string) => void;
  onToggleSectionVisible: (sectionId: string) => void;
  onReorderSections: (fromIndex: number, toIndex: number) => void;
  onInsertSection: (sectionType: PageSectionType) => void;
  onInsertElement: (elementType: PageElementType) => void;
  steps: SiteBuilderStep[];
  activeStepId: string;
  onSelectStep: (stepId: string) => void;
  newStepName: string;
  onChangeNewStepName: (name: string) => void;
  onAddStep: (e: React.FormEvent) => void;
}

function getSectionIcon(type: PageSectionType) {
  switch (type) {
    case 'hero':
      return LayoutTemplate;
    case 'trust_highlights':
      return ShieldCheck;
    case 'services':
      return Store;
    case 'steps':
      return ListChecks;
    case 'quote_form':
      return FileText;
    case 'custom_form':
      return ClipboardList;
    case 'custom_survey':
      return Star;
    case 'booking':
      return CalendarCheck2;
    case 'reviews':
      return MessageSquareQuote;
    case 'faq':
      return HelpCircle;
    case 'cta_banner':
      return Sparkles;
    case 'custom':
    default:
      return Layers;
  }
}

export function PageArchitectPanel({
  tenant,
  geminiConfigured,
  goalInput,
  onChangeGoal,
  businessNotes,
  onChangeBusinessNotes,
  generating,
  hasPage,
  onGenerateWebsite,
  activeTheme,
  onSelectTheme,
  sections,
  selectedSectionId,
  onSelectSection,
  onEditSection,
  onToggleSectionVisible,
  onReorderSections,
  onInsertSection,
  onInsertElement,
  steps,
  activeStepId,
  onSelectStep,
  newStepName,
  onChangeNewStepName,
  onAddStep,
}: PageArchitectPanelProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [blockPickerOpen, setBlockPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<'sections' | 'elements' | 'steps'>(
    'sections'
  );

  return (
    <aside className="w-full xl:w-[295px] shrink-0 rounded-2xl bg-[#11131D]/95 border border-white/10 p-4 flex flex-col gap-4 overflow-y-auto xl:max-h-[820px]">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/20 via-violet-600/25 to-violet-600/10 border border-cyan-400/30 flex items-center justify-center shrink-0">
          <Cpu className="w-4 h-4 text-cyan-300" />
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-xs font-bold tracking-wider uppercase text-slate-100">
            AI Page Architect
          </h2>
          <p className="text-[10px] font-mono-num uppercase tracking-wide text-slate-400">
            AI Generation Engine:{' '}
            <span
              className={
                geminiConfigured ? 'text-emerald-400' : 'text-cyan-300'
              }
            >
              {geminiConfigured ? 'ACTIVE' : 'READY'}
            </span>
          </p>
        </div>
      </div>

      {/* AI Prompt Box */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="ai-architect-prompt"
            className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400"
          >
            AI Prompt
          </label>
          <select
            aria-label="Primary conversion goal"
            value={goalInput}
            onChange={(e) => onChangeGoal(e.target.value as LandingPageGoal)}
            className="rounded-lg bg-[#07080D] border border-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-300 cursor-pointer"
          >
            <option value="instant_quote">Goal: 30s Quote</option>
            <option value="direct_booking">Goal: Booked Jobs</option>
            <option value="missed_call_callback">Goal: SMS Callback</option>
          </select>
        </div>

        <textarea
          id="ai-architect-prompt"
          rows={3}
          value={businessNotes}
          onChange={(e) => onChangeBusinessNotes(e.target.value)}
          placeholder={`Generate a high-converting hero with instant booking & 5-star reviews for ${tenant.name} in ${tenant.city || 'your area'}...`}
          className="w-full rounded-xl bg-[#07080D] border border-white/12 focus:border-violet-400/60 focus:outline-none p-2.5 text-xs text-slate-100 placeholder:text-slate-500 resize-none leading-relaxed"
        />

        <button
          type="button"
          disabled={generating}
          onClick={onGenerateWebsite}
          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 via-violet-600 to-violet-500 hover:from-cyan-400 hover:via-violet-500 hover:to-violet-400 disabled:opacity-60 text-xs font-semibold text-white shadow-lg shadow-violet-600/25 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {generating
            ? 'Generating Page...'
            : hasPage
            ? 'Generate with AI'
            : 'Generate with AI'}
        </button>
      </div>

      {/* Page Theme & Style Swatches */}
      <div className="space-y-2 pt-1 border-t border-white/8">
        <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
          Page Theme &amp; Style
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {THEME_OPTIONS.map((opt) => {
            const selected = activeTheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                onClick={() => onSelectTheme(opt.id)}
                className={`rounded-xl p-1.5 border text-center transition-all cursor-pointer ${
                  selected
                    ? `${opt.ringColor} bg-white/[0.06]`
                    : 'border-white/10 bg-[#07080D] hover:border-white/25'
                }`}
              >
                <div
                  className={`h-7 w-full rounded-lg bg-gradient-to-br ${opt.previewBg} border border-white/10 flex items-end justify-end p-1`}
                >
                  <span className={`w-2 h-2 rounded-full ${opt.accentDot}`} />
                </div>
                <span className="block text-[9px] font-medium text-slate-300 mt-1 truncate">
                  {opt.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Draggable Page Blocks */}
      <div className="space-y-2 pt-1 border-t border-white/8 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
            Draggable Page Blocks
          </p>
          <span className="text-[10px] font-mono-num text-slate-500">
            {sections.filter((s) => s.visible).length}/{sections.length} active
          </span>
        </div>

        {sections.length === 0 ? (
          <div className="rounded-xl bg-[#07080D] border border-dashed border-white/10 p-4 text-center text-[11px] text-slate-500">
            Click &ldquo;Generate with AI&rdquo; above to scaffold your trade-native blocks.
          </div>
        ) : (
          <div className="space-y-1.5 overflow-y-auto pr-0.5 max-h-[300px]">
            {sections.map((sec, idx) => {
              const Icon = getSectionIcon(sec.type);
              const isSelected = selectedSectionId === sec.id;
              const isDragTarget = dragOverIndex === idx && dragIndex !== idx;

              return (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={(e) => {
                    setDragIndex(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(idx));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverIndex !== idx) setDragOverIndex(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === idx) setDragOverIndex(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromIdx =
                      dragIndex !== null
                        ? dragIndex
                        : Number(e.dataTransfer.getData('text/plain'));
                    if (
                      !Number.isNaN(fromIdx) &&
                      fromIdx >= 0 &&
                      fromIdx < sections.length &&
                      fromIdx !== idx
                    ) {
                      onReorderSections(fromIdx, idx);
                    }
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  onClick={() => onSelectSection(sec.id)}
                  className={`group rounded-xl border px-2.5 py-2 flex items-center gap-2 transition-all cursor-pointer select-none ${
                    isDragTarget
                      ? 'border-cyan-400 bg-cyan-500/10'
                      : isSelected
                      ? 'bg-gradient-to-r from-cyan-500/12 to-violet-600/15 border-cyan-400/50 text-white shadow-[0_0_12px_rgba(6,182,212,0.14)]'
                      : 'bg-[#07080D]/90 border-white/8 hover:border-white/20 text-slate-300'
                  } ${!sec.visible ? 'opacity-55' : ''}`}
                >
                  <GripVertical className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400 shrink-0 cursor-grab active:cursor-grabbing" />
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'bg-white/[0.04] text-slate-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold truncate leading-tight">
                      {sec.title}
                    </p>
                    <p className="text-[9px] font-mono-num text-slate-500 leading-tight mt-0.5">
                      {sec.visible ? 'Active / Inserted' : 'Hidden'}
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title="Edit Block"
                      onClick={() => onEditSection(sec.id)}
                      className="p-1 rounded-md text-slate-500 hover:text-violet-300 hover:bg-white/5 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={sec.visible ? 'Hide block' : 'Show block'}
                      onClick={() => onToggleSectionVisible(sec.id)}
                      className="p-1 rounded-md text-slate-500 hover:text-white hover:bg-white/5 cursor-pointer"
                    >
                      {sec.visible ? (
                        <Eye className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <EyeOff className="w-3 h-3 text-slate-500" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* + Add Custom Block Trigger */}
        <button
          type="button"
          onClick={() => setBlockPickerOpen((v) => !v)}
          className={`w-full mt-1 py-2.5 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            blockPickerOpen
              ? 'bg-violet-600/20 border-violet-400/50 text-violet-100'
              : 'bg-[#07080D] hover:bg-white/[0.06] border-white/12 text-slate-200'
          }`}
        >
          {blockPickerOpen ? (
            <>
              <X className="w-3.5 h-3.5" />
              Close Block Library
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 text-cyan-300" />
              Add Custom Block
            </>
          )}
        </button>

        {/* Inline Block, Element & Step Library */}
        <AnimatePresence initial={false}>
          {blockPickerOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl bg-[#07080D] border border-white/10 p-2.5 space-y-2.5 mt-1">
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#11131D] p-0.5 text-[10px] font-semibold">
                  {(
                    [
                      { id: 'sections', label: 'Blocks' },
                      { id: 'elements', label: 'Elements' },
                      { id: 'steps', label: 'Steps' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPickerTab(tab.id)}
                      className={`py-1 rounded-md cursor-pointer transition-colors ${
                        pickerTab === tab.id
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {pickerTab === 'sections' && (
                  <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                    {SECTION_TEMPLATES.map((sec) => (
                      <button
                        key={sec.type}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(
                            'application/x-pocketdesk-section',
                            sec.type
                          );
                        }}
                        onClick={() => {
                          onInsertSection(sec.type);
                          setBlockPickerOpen(false);
                        }}
                        className="w-full text-left rounded-lg bg-[#11131D] hover:bg-violet-600/15 border border-white/8 hover:border-violet-400/40 px-2.5 py-2 cursor-grab active:cursor-grabbing transition-colors"
                      >
                        <p className="text-[11px] font-semibold text-slate-100">
                          {sec.label}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {sec.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                )}

                {pickerTab === 'elements' && (
                  <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-0.5">
                    <p className="text-[10px] text-slate-400">
                      Drag onto a section or click to insert into the selected block.
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {CONTENT_ELEMENTS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                'application/x-pocketdesk-element',
                                item.type
                              );
                            }}
                            onClick={() => onInsertElement(item.type)}
                            className="rounded-lg bg-[#11131D] hover:bg-violet-600/15 border border-white/8 hover:border-violet-400/40 p-2 flex items-center gap-1.5 text-[10px] font-medium text-slate-200 cursor-grab active:cursor-grabbing"
                          >
                            <Icon className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                      {CONVERSION_ELEMENTS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                'application/x-pocketdesk-element',
                                item.type
                              );
                            }}
                            onClick={() => onInsertElement(item.type)}
                            className="rounded-lg bg-[#11131D] hover:bg-emerald-500/15 border border-white/8 hover:border-emerald-400/40 p-2 flex items-center gap-1.5 text-[10px] font-medium text-slate-200 cursor-grab active:cursor-grabbing"
                          >
                            <Icon className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {pickerTab === 'steps' && (
                  <div className="space-y-2">
                    <div className="space-y-1 max-h-[130px] overflow-y-auto">
                      {steps.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onSelectStep(st.id)}
                          className={`w-full text-left rounded-lg px-2.5 py-1.5 border text-[11px] flex items-center justify-between cursor-pointer ${
                            st.id === activeStepId
                              ? 'bg-violet-600/20 border-violet-400/50 text-white font-semibold'
                              : 'bg-[#11131D] border-white/8 text-slate-300'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <GitBranch className="w-3 h-3 text-violet-300 shrink-0" />
                            {st.name}
                          </span>
                          <span className="text-[9px] font-mono-num text-slate-400">
                            {st.sections.length}
                          </span>
                        </button>
                      ))}
                    </div>
                    <form onSubmit={onAddStep} className="flex gap-1.5">
                      <input
                        type="text"
                        value={newStepName}
                        onChange={(e) => onChangeNewStepName(e.target.value)}
                        placeholder="New step name..."
                        className="flex-1 min-w-0 rounded-lg bg-[#11131D] border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-100"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-[11px] font-semibold text-white cursor-pointer shrink-0"
                      >
                        Add
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
}
