'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  ClipboardList,
  ExternalLink,
  Globe,
  ListChecks,
  Minus,
  Monitor,
  Plus,
  Redo2,
  Rocket,
  Share2,
  Smartphone,
  Star,
  Tablet,
  TrendingUp,
  Undo2,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { useOptionalWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';
import {
  dataService,
  encodeLandingSharePayload,
} from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { buildSiteUrl } from '@/lib/domains';
import {
  buildDefaultStepsForPage,
  createPageElement,
  createPageSection,
} from '@/lib/landingBuilder';
import { CustomFormsAndSurveysStudio } from './CustomFormsAndSurveysStudio';
import {
  CustomFormDef,
  CustomSurveyDef,
  LandingPageConfig,
  LandingPageGoal,
  LandingPageTheme,
  PageElement,
  PageElementType,
  PageSection,
  PageSectionType,
  SiteBuilderStep,
  Tenant,
} from '@/types/pocketdesk';
import {
  computeConversionAnalysis,
  CroActionType,
  PreviewDevice,
  THEME_OPTIONS,
} from './builder/conversionScoring';
import { PageArchitectPanel } from './builder/PageArchitectPanel';
import { BrowserPreviewStage } from './builder/BrowserPreviewStage';
import {
  ConversionCoPilotPanel,
  RightPanelTab,
} from './builder/ConversionCoPilotPanel';

interface LandingPageStudioProps {
  tenant: Tenant;
}

const AB_VARIANT_STEP_ID = 'step-ab-variant-b';

export function LandingPageStudio({ tenant }: LandingPageStudioProps) {
  const { db, hydrated, pushToast } = usePocketDesk();
  const routeCtx = useOptionalWorkspaceRoute();
  const isHQ = tenant.id === 'hq';

  const clientTenants = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq'),
    [db.tenants]
  );

  const [selectedTargetTenantId, setSelectedTargetTenantId] = useState<string>(
    () => (isHQ && clientTenants[0] ? clientTenants[0].id : tenant.id)
  );

  const targetTenant: Tenant = useMemo(() => {
    if (!isHQ) return tenant;
    return (
      db.tenants.find((t) => t.id === selectedTargetTenantId) ??
      clientTenants[0] ??
      tenant
    );
  }, [clientTenants, db.tenants, isHQ, selectedTargetTenantId, tenant]);

  const savedPage: LandingPageConfig | undefined = useMemo(
    () => db.landingPages.find((p) => p.tenantId === targetTenant.id),
    [db.landingPages, targetTenant.id]
  );

  const targetReviews = useMemo(
    () => db.googleReviews.filter((r) => r.tenantId === targetTenant.id),
    [db.googleReviews, targetTenant.id]
  );

  const targetForms = useMemo(
    () => db.customForms.filter((f) => f.tenantId === targetTenant.id),
    [db.customForms, targetTenant.id]
  );

  const targetSurveys = useMemo(
    () => db.customSurveys.filter((s) => s.tenantId === targetTenant.id),
    [db.customSurveys, targetTenant.id]
  );

  const targetSubmissions = useMemo(
    () =>
      db.formSurveySubmissions.filter((sub) => sub.tenantId === targetTenant.id),
    [db.formSurveySubmissions, targetTenant.id]
  );

  const addonFee = db.agencySettings.landingPageAddonFee ?? 99;

  // Studio UI states
  const [studioMode, setStudioMode] = useState<'canvas' | 'forms_surveys'>(
    'canvas'
  );
  const [formsInitialMode, setFormsInitialMode] = useState<
    'forms' | 'surveys' | 'responses'
  >('forms');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [zoomPct, setZoomPct] = useState<75 | 90 | 100>(100);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null
  );
  const [rightTab, setRightTab] = useState<RightPanelTab>('copilot');

  // AI states
  const [geminiStatus, setGeminiStatus] = useState<{
    geminiConfigured: boolean;
    model: string;
  }>({ geminiConfigured: false, model: 'gemini-2.5-flash' });
  const [goalInput, setGoalInput] = useState<LandingPageGoal>(
    savedPage?.primaryGoal || 'instant_quote'
  );
  const [themeInput, setThemeInput] = useState<LandingPageTheme>(
    savedPage?.theme || 'obsidian_violet'
  );
  const [businessNotes, setBusinessNotes] = useState(
    savedPage?.lastAiPrompt || ''
  );
  const [generating, setGenerating] = useState(false);
  const [sectionAiPrompt, setSectionAiPrompt] = useState('');
  const [rewritingSection, setRewritingSection] = useState(false);

  // Undo / Redo history snapshots
  const [undoStack, setUndoStack] = useState<LandingPageConfig[]>([]);
  const [redoStack, setRedoStack] = useState<LandingPageConfig[]>([]);

  // Share copy state & new step input
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedPortable, setCopiedPortable] = useState(false);
  const [newStepName, setNewStepName] = useState('');

  useEffect(() => {
    let active = true;
    void geminiService.checkLandingAiStatus().then((status) => {
      if (active) setGeminiStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const steps: SiteBuilderStep[] = useMemo(() => {
    if (!savedPage) return [];
    return buildDefaultStepsForPage(savedPage, targetTenant);
  }, [savedPage, targetTenant]);

  const activeStepId = savedPage?.activeStepId || steps[0]?.id || 'step-main';
  const activeStep =
    steps.find((s) => s.id === activeStepId) || steps[0] || null;
  const activeSections = useMemo(
    () => activeStep?.sections || [],
    [activeStep]
  );

  // Resolve selected section (auto-select hero or first section when page exists and nothing chosen)
  const resolvedSelectedSection = useMemo(() => {
    if (selectedSectionId) {
      const found = activeSections.find((s) => s.id === selectedSectionId);
      if (found) return found;
    }
    return activeSections[0] || null;
  }, [activeSections, selectedSectionId]);

  const analysis = useMemo(
    () =>
      computeConversionAnalysis(
        savedPage,
        activeSections,
        targetTenant,
        targetReviews
      ),
    [activeSections, savedPage, targetReviews, targetTenant]
  );

  const hasAbStep = steps.some((st) => st.id === AB_VARIANT_STEP_ID);
  const abVariantActive: 'A' | 'B' | null = hasAbStep
    ? activeStepId === AB_VARIANT_STEP_ID
      ? 'B'
      : 'A'
    : null;

  const origin =
    hydrated && typeof window !== 'undefined' ? window.location.origin : '';
  const livePath = `/site/${targetTenant.slug}`;
  const liveUrl = buildSiteUrl(livePath, origin || undefined);

  const encodedPortableParam = useMemo(() => {
    if (!savedPage) return '';
    return encodeLandingSharePayload({
      tenant: {
        id: targetTenant.id,
        slug: targetTenant.slug,
        name: targetTenant.name,
        vertical: targetTenant.vertical,
        city: targetTenant.city,
        phone: targetTenant.phone,
        email: targetTenant.email,
        brandTone: targetTenant.brandTone,
        services: targetTenant.services,
        customValues: targetTenant.customValues,
      },
      page: savedPage,
      reviews: targetReviews,
    });
  }, [savedPage, targetReviews, targetTenant]);

  const portableUrl = encodedPortableParam
    ? `${origin}${livePath}?p=${encodedPortableParam}`
    : liveUrl;

  function commitPagePatch(
    patch: Partial<LandingPageConfig>,
    recordUndo = true
  ) {
    if (recordUndo && savedPage) {
      setUndoStack((prev) => [...prev.slice(-19), savedPage]);
      setRedoStack([]);
    }
    dataService.upsertLandingPage(targetTenant.id, patch);
  }

  function handleUndo() {
    if (undoStack.length === 0 || !savedPage) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, savedPage]);
    dataService.upsertLandingPage(targetTenant.id, prev);
    pushToast({ title: 'Undid last site change' });
  }

  function handleRedo() {
    if (redoStack.length === 0 || !savedPage) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, savedPage]);
    dataService.upsertLandingPage(targetTenant.id, next);
    pushToast({ title: 'Redid site change' });
  }

  function updateActiveStepSections(
    updater: (sections: PageSection[]) => PageSection[],
    extraPatch?: Partial<LandingPageConfig>
  ) {
    if (!savedPage || !activeStep) return;
    const nextSections = updater(activeSections);
    const nextSteps = steps.map((st) =>
      st.id === activeStep.id ? { ...st, sections: nextSections } : st
    );

    const heroSec = nextSections.find((s) => s.type === 'hero');
    commitPagePatch({
      steps: nextSteps,
      activeStepId: activeStep.id,
      ...(heroSec
        ? {
            heroBadge: heroSec.badge ?? savedPage.heroBadge,
            headline: heroSec.headline ?? savedPage.headline,
            subheadline: heroSec.subheadline ?? savedPage.subheadline,
          }
        : {}),
      ...(extraPatch || {}),
    });
  }

  async function handleGenerateWebsite(publishImmediately = false) {
    if (generating) return;
    setGenerating(true);
    try {
      const generated = await geminiService.generateLandingPage({
        tenant: targetTenant,
        primaryGoal: goalInput,
        businessNotes,
      });

      const baseDraft: LandingPageConfig = {
        id: savedPage?.id || 'draft',
        tenantId: targetTenant.id,
        published: publishImmediately ? true : savedPage?.published ?? false,
        theme: themeInput,
        primaryGoal: goalInput,
        heroBadge: generated.heroBadge,
        headline: generated.headline,
        subheadline: generated.subheadline,
        primaryCtaLabel: generated.primaryCtaLabel,
        secondaryCtaLabel: generated.secondaryCtaLabel,
        serviceAreaText: generated.serviceAreaText,
        guaranteeBadge: generated.guaranteeBadge,
        highlights: generated.highlights,
        processSteps: generated.processSteps,
        faqs: generated.faqs,
        showPricing: savedPage?.showPricing ?? true,
        showReviews: savedPage?.showReviews ?? true,
        showBookingEmbed: savedPage?.showBookingEmbed ?? true,
        showQuoteForm: savedPage?.showQuoteForm ?? true,
        seoTitle: generated.seoTitle,
        seoDescription: generated.seoDescription,
        pageViews: savedPage?.pageViews ?? 0,
        quoteSubmissions: savedPage?.quoteSubmissions ?? 0,
        updatedAt: new Date().toISOString(),
      };

      const freshSteps = buildDefaultStepsForPage(baseDraft, targetTenant);

      commitPagePatch(
        {
          ...generated,
          theme: themeInput,
          primaryGoal: goalInput,
          published: publishImmediately ? true : savedPage?.published ?? false,
          steps: freshSteps,
          activeStepId: freshSteps[0].id,
          aiModelUsed: generated.aiModelUsed,
          lastAiPrompt: businessNotes,
        },
        Boolean(savedPage)
      );

      setSelectedSectionId(freshSteps[0].sections[0]?.id || null);
      pushToast({
        title: `Website Built for ${targetTenant.name}`,
        description:
          generated.aiModelUsed === 'gemini-2.5-flash'
            ? 'Generated with live Gemini 2.5 Flash + Google Search grounding.'
            : 'Built using trade-native template — customize blocks or apply 1-click CRO.',
      });
    } finally {
      setGenerating(false);
    }
  }

  async function handleRewriteSection(
    section: PageSection,
    customInstruction?: string
  ) {
    if (rewritingSection) return;
    setRewritingSection(true);
    try {
      const res = await geminiService.rewriteLandingSection({
        tenant: targetTenant,
        sectionTitle: section.title,
        sectionType: section.type,
        currentBadge: section.badge,
        currentHeadline: section.headline,
        currentSubheadline: section.subheadline,
        instruction:
          customInstruction?.trim() ||
          `Make this ${section.title} block higher-converting for ${targetTenant.city || 'local'} customers`,
      });

      updateActiveStepSections((secs) =>
        secs.map((s) => {
          if (s.id !== section.id) return s;
          let nextEls = [...s.elements];
          if (res.bullets.length > 0 && s.type !== 'hero') {
            const listIdx = nextEls.findIndex((el) => el.type === 'list');
            if (listIdx >= 0) {
              nextEls[listIdx] = { ...nextEls[listIdx], items: res.bullets };
            } else {
              nextEls = [
                ...nextEls,
                {
                  id: `el-${Date.now().toString(36)}`,
                  type: 'list',
                  label: 'Key Highlights',
                  content: 'What You Get',
                  items: res.bullets,
                },
              ];
            }
          }
          return {
            ...s,
            badge: res.badge,
            headline: res.headline,
            subheadline: res.subheadline,
            elements: nextEls,
          };
        })
      );

      setSectionAiPrompt('');
      pushToast({
        title: `AI Rewrote "${section.title}"`,
        description:
          res.aiModelUsed === 'gemini-2.5-flash'
            ? 'Powered by Gemini 2.5 Flash'
            : 'Applied trade-native copy optimization',
      });
    } finally {
      setRewritingSection(false);
    }
  }

  function handleCycleLayout(section: PageSection) {
    if (!savedPage) return;
    updateActiveStepSections((secs) =>
      secs.map((s) => {
        if (s.id !== section.id) return s;
        const hasCentered = s.elements.some((el) => el.align === 'center');
        const nextAlign: 'left' | 'center' = hasCentered ? 'left' : 'center';
        if (s.elements.length > 0) {
          return {
            ...s,
            elements: s.elements.map((el) => ({ ...el, align: nextAlign })),
          };
        }
        // If section has no standalone elements (e.g., steps), toggle compact badge formatting
        const isCompact = s.badge?.includes('·');
        return {
          ...s,
          badge: isCompact
            ? (s.badge || '').split('·')[0].trim()
            : `${s.badge || s.title} · ${targetTenant.city || 'Local'}`,
        };
      })
    );
    pushToast({
      title: `Updated "${section.title}" Layout`,
      description: 'Switched block alignment & presentation variant.',
    });
  }

  function handleToggleAbTest(section: PageSection) {
    if (!savedPage || !activeStep) return;

    const existingVariantB = steps.find((st) => st.id === AB_VARIANT_STEP_ID);

    if (existingVariantB) {
      const nextStepId =
        activeStepId === AB_VARIANT_STEP_ID
          ? steps[0]?.id || 'step-main'
          : AB_VARIANT_STEP_ID;
      const targetStep = steps.find((st) => st.id === nextStepId);
      const targetHero = targetStep?.sections.find((s) => s.type === 'hero');
      commitPagePatch({
        activeStepId: nextStepId,
        ...(targetHero?.headline ? { headline: targetHero.headline } : {}),
      });
      pushToast({
        title:
          nextStepId === AB_VARIANT_STEP_ID
            ? 'Switched to A/B Test Variant B'
            : 'Switched to Control (Variant A)',
        description: 'Compare headline conversion hooks directly on the canvas.',
      });
      return;
    }

    const city = targetTenant.city || 'Your Area';
    const topService = targetTenant.services[0]?.name || 'Service Estimates';
    const altHeadline =
      section.type === 'hero'
        ? `Same-Day ${topService} in ${city} — Upfront Pricing`
        : `${section.title}: Trusted by ${city} Homeowners`;

    const variantSections: PageSection[] = activeSections.map((s) =>
      s.id === section.id
        ? {
            ...s,
            badge: `Variant B · ${s.badge || targetTenant.name}`,
            headline: altHeadline,
          }
        : { ...s }
    );

    const variantStep: SiteBuilderStep = {
      id: AB_VARIANT_STEP_ID,
      name: 'Variant B (A/B Test)',
      sections: variantSections,
    };

    const nextSteps = [...steps, variantStep];
    commitPagePatch({
      steps: nextSteps,
      activeStepId: AB_VARIANT_STEP_ID,
      ...(section.type === 'hero' ? { headline: altHeadline } : {}),
    });

    pushToast({
      title: 'Created A/B Test Variant B',
      description: `Testing "${altHeadline}" — click A/B Test again to flip between A & B.`,
    });
  }

  function handleCycleStyle() {
    const current = savedPage?.theme || themeInput;
    const idx = THEME_OPTIONS.findIndex((t) => t.id === current);
    const next = THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length];
    setThemeInput(next.id);
    if (savedPage) {
      commitPagePatch({ theme: next.id });
    }
    pushToast({
      title: `Theme switched to ${next.label}`,
    });
  }

  function handleApplyCroSuggestion(actionType: CroActionType) {
    if (!savedPage) return;

    const city = targetTenant.city || 'Your Area';
    const firstSvc = targetTenant.services[0]?.name || 'Local Service';

    switch (actionType) {
      case 'add_reviews': {
        updateActiveStepSections(
          (secs) => {
            const existingIdx = secs.findIndex((s) => s.type === 'reviews');
            const heroIdx = secs.findIndex((s) => s.type === 'hero');
            const insertAt = heroIdx >= 0 ? heroIdx + 1 : 1;

            if (existingIdx >= 0) {
              const copy = [...secs];
              const [revSec] = copy.splice(existingIdx, 1);
              copy.splice(Math.min(insertAt, copy.length), 0, {
                ...revSec,
                visible: true,
              });
              return copy;
            }

            const newRev = createPageSection('reviews', targetTenant, savedPage);
            const copy = [...secs];
            copy.splice(Math.min(insertAt, copy.length), 0, newRev);
            return copy;
          },
          { showReviews: true }
        );
        pushToast({
          title: 'CRO Applied: 5-Star Reviews Below CTA',
          description: 'Moved verified customer reviews directly below your Hero CTA.',
        });
        break;
      }

      case 'simplify_form': {
        updateActiveStepSections(
          (secs) => {
            const hasQuote = secs.some((s) => s.type === 'quote_form');
            if (!hasQuote) {
              const newQuote = createPageSection(
                'quote_form',
                targetTenant,
                savedPage
              );
              newQuote.badge = '2-Step Fast Quote · No Phone Tag';
              newQuote.headline = 'Get Your 30-Sec Instant Estimate';
              if (newQuote.elements[0]) {
                newQuote.elements[0] = {
                  ...newQuote.elements[0],
                  subtext: 'Name + Mobile = Instant SMS Quote in 30 seconds.',
                };
              }
              return [...secs, newQuote];
            }
            return secs.map((s) =>
              s.type === 'quote_form'
                ? {
                    ...s,
                    visible: true,
                    badge: '2-Step Fast Quote · No Phone Tag',
                    headline: 'Get Your 30-Sec Instant Estimate',
                    elements: s.elements.map((el) =>
                      el.type === 'form'
                        ? {
                            ...el,
                            subtext:
                              'Name + Mobile = Instant SMS Quote in 30 seconds.',
                          }
                        : el
                    ),
                  }
                : s
            );
          },
          { showQuoteForm: true }
        );
        pushToast({
          title: 'CRO Applied: Streamlined Quote Form',
          description: 'Optimized quote block copy for faster mobile completion.',
        });
        break;
      }

      case 'no_obligation_badge': {
        const badgeText =
          'No-Obligation Quote · Upfront Pricing Before Work Begins';
        updateActiveStepSections(
          (secs) =>
            secs.map((s) =>
              s.type === 'hero'
                ? {
                    ...s,
                    badge: `No-Obligation Quote · ${city}`,
                  }
                : s
            ),
          { guaranteeBadge: badgeText }
        );
        pushToast({
          title: 'CRO Applied: "No-Obligation Quote" Badge',
          description: 'Added risk-reversal trust guarantee to hero & top bar.',
        });
        break;
      }

      case 'add_quote_form': {
        updateActiveStepSections(
          (secs) => {
            const exists = secs.some((s) => s.type === 'quote_form');
            if (exists) {
              return secs.map((s) =>
                s.type === 'quote_form' ? { ...s, visible: true } : s
              );
            }
            return [...secs, createPageSection('quote_form', targetTenant, savedPage)];
          },
          { showQuoteForm: true }
        );
        pushToast({
          title: 'CRO Applied: 30-Sec Quote Form Enabled',
        });
        break;
      }

      case 'add_faq': {
        const defaultFaqs =
          savedPage.faqs.length >= 2
            ? savedPage.faqs
            : [
                {
                  id: 'faq-cro-1',
                  question: 'How fast do I get an estimate?',
                  answer:
                    'You receive an instant text confirmation and upfront price range within minutes — zero phone tag.',
                },
                {
                  id: 'faq-cro-2',
                  question: 'Are quotes really no-obligation?',
                  answer:
                    'Yes. We confirm clear pricing before any work starts so there are never surprise charges.',
                },
              ];
        updateActiveStepSections(
          (secs) => {
            const exists = secs.some((s) => s.type === 'faq');
            if (exists) {
              return secs.map((s) =>
                s.type === 'faq' ? { ...s, visible: true } : s
              );
            }
            return [...secs, createPageSection('faq', targetTenant, savedPage)];
          },
          { faqs: defaultFaqs }
        );
        pushToast({
          title: 'CRO Applied: FAQ Accordion Added',
        });
        break;
      }

      case 'enable_booking': {
        updateActiveStepSections(
          (secs) => {
            const exists = secs.some((s) => s.type === 'booking');
            if (exists) {
              return secs.map((s) =>
                s.type === 'booking' ? { ...s, visible: true } : s
              );
            }
            return [...secs, createPageSection('booking', targetTenant, savedPage)];
          },
          { showBookingEmbed: true }
        );
        pushToast({
          title: 'CRO Applied: Live Booking Calendar Enabled',
        });
        break;
      }

      case 'tighten_headline': {
        const tightHeadline = `${firstSvc} in ${city} — Book in 30 Seconds`;
        updateActiveStepSections(
          (secs) =>
            secs.map((s) =>
              s.type === 'hero' ? { ...s, headline: tightHeadline } : s
            ),
          { headline: tightHeadline }
        );
        pushToast({
          title: 'CRO Applied: Tightened Hero Headline',
          description: `"${tightHeadline}"`,
        });
        break;
      }
    }
  }

  function handleInsertElement(
    elementType: PageElementType,
    sectionId?: string
  ) {
    if (!savedPage) {
      void handleGenerateWebsite(false);
      return;
    }
    const newEl = createPageElement(elementType, targetTenant);
    const targetSecId =
      sectionId ||
      resolvedSelectedSection?.id ||
      activeSections[activeSections.length - 1]?.id;

    if (!targetSecId) {
      const customSec = createPageSection('custom', targetTenant, savedPage);
      customSec.elements = [newEl];
      updateActiveStepSections((secs) => [...secs, customSec]);
      setSelectedSectionId(customSec.id);
      setRightTab('editor');
    } else {
      updateActiveStepSections((secs) =>
        secs.map((s) =>
          s.id === targetSecId ? { ...s, elements: [...s.elements, newEl] } : s
        )
      );
      setSelectedSectionId(targetSecId);
      setRightTab('editor');
    }

    pushToast({
      title: `Added ${newEl.label || elementType}`,
      description: 'Edit text, links, or media in the Block tab.',
    });
  }

  function handleInsertSection(sectionType: PageSectionType) {
    if (!savedPage) {
      void handleGenerateWebsite(false);
      return;
    }
    const newSec = createPageSection(sectionType, targetTenant, savedPage);
    updateActiveStepSections((secs) => [...secs, newSec]);
    setSelectedSectionId(newSec.id);
    setRightTab('editor');
    pushToast({
      title: `Added "${newSec.title}" block`,
    });
  }

  function handleReorderSections(fromIndex: number, toIndex: number) {
    updateActiveStepSections((secs) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= secs.length ||
        toIndex >= secs.length ||
        fromIndex === toIndex
      ) {
        return secs;
      }
      const copy = [...secs];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }

  function handleMoveSection(sectionId: string, dir: -1 | 1) {
    updateActiveStepSections((secs) => {
      const idx = secs.findIndex((s) => s.id === sectionId);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= secs.length) return secs;
      const copy = [...secs];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  }

  function handleToggleSectionVisible(sectionId: string) {
    updateActiveStepSections((secs) =>
      secs.map((s) => (s.id === sectionId ? { ...s, visible: !s.visible } : s))
    );
  }

  function handleDuplicateSection(sectionId: string) {
    updateActiveStepSections((secs) => {
      const idx = secs.findIndex((s) => s.id === sectionId);
      if (idx < 0) return secs;
      const src = secs[idx];
      const cloned: PageSection = {
        ...src,
        id: `sec-${Date.now().toString(36)}`,
        title: `${src.title} Copy`,
        elements: src.elements.map((el) => ({
          ...el,
          id: `el-${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 5)}`,
        })),
      };
      const copy = [...secs];
      copy.splice(idx + 1, 0, cloned);
      setSelectedSectionId(cloned.id);
      return copy;
    });
    pushToast({ title: 'Duplicated block' });
  }

  function handleDeleteSection(sectionId: string) {
    updateActiveStepSections((secs) => secs.filter((s) => s.id !== sectionId));
    if (selectedSectionId === sectionId) setSelectedSectionId(null);
    pushToast({ title: 'Removed block' });
  }

  function handleDeleteElement(sectionId: string, elementId: string) {
    updateActiveStepSections((secs) =>
      secs.map((s) =>
        s.id === sectionId
          ? { ...s, elements: s.elements.filter((el) => el.id !== elementId) }
          : s
      )
    );
  }

  function handleUpdateElement(
    sectionId: string,
    elementId: string,
    patch: Partial<PageElement>
  ) {
    updateActiveStepSections((secs) =>
      secs.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              elements: s.elements.map((el) =>
                el.id === elementId ? { ...el, ...patch } : el
              ),
            }
          : s
      )
    );
  }

  function handleEmbedFormOnPage(form: CustomFormDef) {
    if (!savedPage) {
      pushToast({
        tone: 'warning',
        title: 'Generate or Create a Website First',
        description:
          'Generate your service website first, then embed any custom form onto a block.',
      });
      setStudioMode('canvas');
      return;
    }
    const baseSec = createPageSection('custom_form', targetTenant, savedPage);
    const linkedSec: PageSection = {
      ...baseSec,
      title: form.name,
      headline: form.name,
      elements: [
        {
          ...baseSec.elements[0],
          content: form.name,
          formId: form.id,
        },
      ],
    };
    updateActiveStepSections((secs) => [...secs, linkedSec]);
    setSelectedSectionId(linkedSec.id);
    setRightTab('editor');
    setStudioMode('canvas');
    pushToast({
      title: `Embedded "${form.name}" on Page`,
      description: 'Added to your active website step.',
    });
  }

  function handleEmbedSurveyOnPage(survey: CustomSurveyDef) {
    if (!savedPage) {
      pushToast({
        tone: 'warning',
        title: 'Generate or Create a Website First',
        description:
          'Generate your service website first, then embed any custom survey onto a block.',
      });
      setStudioMode('canvas');
      return;
    }
    const baseSec = createPageSection('custom_survey', targetTenant, savedPage);
    const linkedSec: PageSection = {
      ...baseSec,
      title: survey.name,
      headline: survey.name,
      elements: [
        {
          ...baseSec.elements[0],
          content: survey.name,
          surveyId: survey.id,
        },
      ],
    };
    updateActiveStepSections((secs) => [...secs, linkedSec]);
    setSelectedSectionId(linkedSec.id);
    setRightTab('editor');
    setStudioMode('canvas');
    pushToast({
      title: `Embedded "${survey.name}" on Page`,
      description: 'Added to your active website step.',
    });
  }

  function handleAddStep(e: React.FormEvent) {
    e.preventDefault();
    if (!savedPage || !newStepName.trim()) return;
    const step: SiteBuilderStep = {
      id: `step-${Date.now().toString(36)}`,
      name: newStepName.trim(),
      sections: [createPageSection('custom', targetTenant, savedPage)],
    };
    const nextSteps = [...steps, step];
    commitPagePatch({ steps: nextSteps, activeStepId: step.id });
    setNewStepName('');
    setSelectedSectionId(step.sections[0].id);
    pushToast({ title: `Added Page Step: ${step.name}` });
  }

  function handleTogglePublish() {
    if (!savedPage) {
      void handleGenerateWebsite(true);
      return;
    }
    const nextState = !savedPage.published;
    dataService.publishLandingPage(targetTenant.id, nextState);
    pushToast({
      title: nextState
        ? `${targetTenant.name} Published Live`
        : `${targetTenant.name} Switched to Draft`,
      description: nextState ? `Live at ${livePath}` : 'Public access paused.',
    });
  }

  function copyLink(text: string, type: 'canonical' | 'portable') {
    navigator.clipboard?.writeText(text);
    if (type === 'canonical') {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } else {
      setCopiedPortable(true);
      window.setTimeout(() => setCopiedPortable(false), 1800);
    }
    pushToast({
      title:
        type === 'canonical'
          ? 'Public Website URL Copied'
          : 'Portable Share Link Copied',
    });
  }

  const conversionRate =
    savedPage && savedPage.pageViews > 0
      ? `${((savedPage.quoteSubmissions / savedPage.pageViews) * 100).toFixed(
          1
        )}%`
      : '0%';

  const bookingRoutingActive = Boolean(
    analysis.hasBooking || targetTenant.customValues?.booking_url
  );
  const instantSmsActive = Boolean(
    targetTenant.missedCallScript?.trim() ||
      targetTenant.automations.some((a) => a.enabled)
  );
  const requestAttributionLive = Boolean(savedPage?.published);

  return (
    <div className="space-y-3.5">
      {/* HQ Business Switcher Strip when in Founder HQ */}
      {isHQ && (
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-violet-300" />
              Building Site For:
            </span>
            <select
              value={targetTenant.id}
              onChange={(e) => {
                setSelectedTargetTenantId(e.target.value);
                setSelectedSectionId(null);
                setRightTab('copilot');
              }}
              className="rounded-xl bg-[#07080D] border border-white/15 px-3 py-1.5 text-xs font-semibold text-white"
            >
              {clientTenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.city || t.vertical})
                </option>
              ))}
              <option value={tenant.id}>{tenant.name} (Agency)</option>
            </select>
            <span
              className={`text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${
                savedPage?.published
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : savedPage
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                  : 'bg-white/5 border-white/10 text-slate-400'
              }`}
            >
              {savedPage?.published
                ? 'Live'
                : savedPage
                ? 'Draft'
                : 'Not Built Yet'}
            </span>
          </div>

          {routeCtx && (
            <button
              type="button"
              onClick={() => routeCtx.openDrawer('new_account')}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Client Business
            </button>
          )}
        </div>
      )}

      {/* TOP BUILDER BAR */}
      <div className="rounded-2xl bg-[#11131D]/95 border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Breadcrumb + Title + Active Step */}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="min-w-0">
            <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
              Workspace / AI Landing Page Generator
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <h1 className="font-display text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
                AI Landing Page Generator
              </h1>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                · {targetTenant.name}
              </span>
              {steps.length > 0 && (
                <select
                  aria-label="Active page step"
                  value={activeStepId}
                  onChange={(e) => {
                    commitPagePatch({ activeStepId: e.target.value }, false);
                    setSelectedSectionId(null);
                  }}
                  className="rounded-lg bg-violet-500/15 border border-violet-400/35 px-2 py-0.5 text-[11px] font-semibold text-violet-200 cursor-pointer"
                >
                  {steps.map((st) => (
                    <option
                      key={st.id}
                      value={st.id}
                      className="bg-[#11131D]"
                    >
                      {st.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>

        {/* Center: Device Toggles (Desktop / Tablet / Mobile) + Zoom */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-[#07080D] border border-white/10 p-0.5">
            <button
              type="button"
              title="Desktop Preview"
              aria-label="Desktop Preview"
              onClick={() => setPreviewDevice('desktop')}
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                previewDevice === 'desktop'
                  ? 'bg-cyan-500/20 border border-cyan-400/45 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Tablet Preview (768px)"
              aria-label="Tablet Preview"
              onClick={() => setPreviewDevice('tablet')}
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                previewDevice === 'tablet'
                  ? 'bg-cyan-500/20 border border-cyan-400/45 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Mobile Preview (390px)"
              aria-label="Mobile Preview"
              onClick={() => setPreviewDevice('mobile')}
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                previewDevice === 'mobile'
                  ? 'bg-cyan-500/20 border border-cyan-400/45 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>

          {previewDevice === 'desktop' && (
            <div className="hidden md:inline-flex items-center rounded-xl bg-[#07080D] border border-white/10 px-1.5 py-1 gap-1 text-[11px] font-mono-num text-slate-300">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoomPct((z) => (z === 100 ? 90 : 75))}
                className="p-0.5 hover:text-white cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="px-1">{zoomPct}%</span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoomPct((z) => (z === 75 ? 90 : 100))}
                className="p-0.5 hover:text-white cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Right: Conversion Score Pill, Undo/Redo, Preview & Publish Live */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Heuristic Conversion Score Pill */}
          <button
            type="button"
            onClick={() => setRightTab('copilot')}
            title="View Conversion Co-Pilot breakdown"
            className="px-3 py-1.5 rounded-full bg-emerald-500/12 border border-emerald-400/35 text-[11px] font-mono-num font-bold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer hover:bg-emerald-500/20 transition-colors"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            CONVERSION SCORE: {analysis.score}/100
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          </button>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={undoStack.length === 0}
              title="Undo"
              onClick={handleUndo}
              className="p-1.5 rounded-lg bg-[#07080D] border border-white/10 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              title="Redo"
              onClick={handleRedo}
              className="p-1.5 rounded-lg bg-[#07080D] border border-white/10 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {savedPage && (
            <>
              <button
                type="button"
                onClick={() => copyLink(portableUrl, 'portable')}
                className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedPortable ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">Share</span>
              </button>

              <a
                href={
                  savedPage.published
                    ? liveUrl
                    : `${liveUrl}?p=${encodedPortableParam}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Preview
              </a>
            </>
          )}

          <button
            type="button"
            onClick={handleTogglePublish}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
              savedPage?.published
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200'
                : 'bg-gradient-to-r from-cyan-400 to-violet-500 hover:from-cyan-300 hover:to-violet-400 text-slate-950 shadow-lg shadow-cyan-500/20'
            }`}
          >
            <Rocket className="w-3.5 h-3.5" />
            {savedPage?.published
              ? 'Published Live'
              : savedPage
              ? 'Publish Live'
              : 'Generate & Publish'}
          </button>
        </div>
      </div>

      {/* STUDIO VIEW SWITCHER + WEBSITE ADD-ON VALUE BAR */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-[#07080D] border border-white/10 p-1 gap-1">
          <button
            type="button"
            onClick={() => setStudioMode('canvas')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              studioMode === 'canvas'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Website Canvas
          </button>
          <button
            type="button"
            onClick={() => {
              setFormsInitialMode('forms');
              setStudioMode('forms_surveys');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              studioMode === 'forms_surveys' && formsInitialMode === 'forms'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Custom Forms ({targetForms.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setFormsInitialMode('surveys');
              setStudioMode('forms_surveys');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              studioMode === 'forms_surveys' && formsInitialMode === 'surveys'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            Custom Surveys ({targetSurveys.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setFormsInitialMode('responses');
              setStudioMode('forms_surveys');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              studioMode === 'forms_surveys' && formsInitialMode === 'responses'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Responses ({targetSubmissions.length})
          </button>
        </div>

        {/* Website + Forms Add-On Pricing Gate */}
        <div className="flex flex-wrap items-center gap-2">
          {isHQ && targetTenant.id !== 'hq' && !targetTenant.isSandbox ? (
            <button
              type="button"
              onClick={() => {
                const next = !targetTenant.landingPageAddon;
                dataService.toggleTenantLandingPageAddon(
                  targetTenant.id,
                  next,
                  addonFee
                );
                pushToast({
                  title: next
                    ? `Website Add-On (+$${addonFee}/mo) Enabled`
                    : 'Website Add-On Disabled',
                  description: `${targetTenant.name} billing updated.`,
                });
              }}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-mono-num inline-flex items-center gap-1.5 cursor-pointer ${
                targetTenant.landingPageAddon
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-[#07080D] border-white/10 text-slate-300 hover:border-violet-400/40'
              }`}
            >
              <span>
                {targetTenant.landingPageAddon
                  ? `✓ Website & Forms Add-On (+$${targetTenant.landingPageFee ?? addonFee}/mo)`
                  : `+ Enable Website Add-On (+$${addonFee}/mo)`}
              </span>
            </button>
          ) : (
            <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono-num text-emerald-300">
              {targetTenant.landingPageAddon
                ? `Website & Forms Add-On Active (+$${targetTenant.landingPageFee ?? addonFee}/mo)`
                : `Optional Add-On: +$${addonFee}/mo ($0 setup)`}
            </span>
          )}
        </div>
      </div>

      {studioMode === 'forms_surveys' ? (
        <CustomFormsAndSurveysStudio
          key={`${targetTenant.id}-${formsInitialMode}`}
          tenant={targetTenant}
          initialMode={formsInitialMode}
          onEmbedForm={handleEmbedFormOnPage}
          onEmbedSurvey={handleEmbedSurveyOnPage}
        />
      ) : (
        /* 3-COLUMN AI LANDING PAGE BUILDER */
        <div className="flex flex-col xl:flex-row gap-3.5 items-stretch min-h-[720px]">
          {/* LEFT: AI Page Architect */}
          <PageArchitectPanel
            tenant={targetTenant}
            geminiConfigured={geminiStatus.geminiConfigured}
            goalInput={goalInput}
            onChangeGoal={setGoalInput}
            businessNotes={businessNotes}
            onChangeBusinessNotes={setBusinessNotes}
            generating={generating}
            hasPage={Boolean(savedPage)}
            onGenerateWebsite={() => void handleGenerateWebsite(false)}
            activeTheme={savedPage?.theme || themeInput}
            onSelectTheme={(theme) => {
              setThemeInput(theme);
              if (savedPage) commitPagePatch({ theme });
            }}
            sections={activeSections}
            selectedSectionId={resolvedSelectedSection?.id ?? null}
            onSelectSection={(id) => setSelectedSectionId(id)}
            onEditSection={(id) => {
              setSelectedSectionId(id);
              setRightTab('editor');
            }}
            onToggleSectionVisible={handleToggleSectionVisible}
            onReorderSections={handleReorderSections}
            onInsertSection={handleInsertSection}
            onInsertElement={(elType) => handleInsertElement(elType)}
            steps={steps}
            activeStepId={activeStepId}
            onSelectStep={(stepId) => {
              commitPagePatch({ activeStepId: stepId }, false);
              setSelectedSectionId(null);
            }}
            newStepName={newStepName}
            onChangeNewStepName={setNewStepName}
            onAddStep={handleAddStep}
          />

          {/* CENTER: Browser-Chrome Framed Live Preview */}
          <BrowserPreviewStage
            tenant={targetTenant}
            savedPage={savedPage}
            reviews={targetReviews}
            generating={generating}
            businessNotes={businessNotes}
            onChangeBusinessNotes={setBusinessNotes}
            onGenerateWebsite={(pub) => void handleGenerateWebsite(pub)}
            previewDevice={previewDevice}
            zoomPct={zoomPct}
            liveUrl={liveUrl}
            livePath={livePath}
            encodedPortableParam={encodedPortableParam}
            copiedUrl={copiedUrl}
            onCopyLiveUrl={() => copyLink(liveUrl, 'canonical')}
            activeStepId={activeStepId}
            selectedSection={resolvedSelectedSection}
            onSelectSection={(id) => setSelectedSectionId(id)}
            onEditSection={(id) => {
              setSelectedSectionId(id);
              setRightTab('editor');
            }}
            onMoveSection={handleMoveSection}
            onDuplicateSection={handleDuplicateSection}
            onDeleteSection={handleDeleteSection}
            onDropElementOnSection={(secId, elType) =>
              handleInsertElement(elType, secId)
            }
            onDropNewSection={handleInsertSection}
            onDeleteElement={handleDeleteElement}
            rewritingSelected={rewritingSection}
            onQuickAiRewrite={(sec) => void handleRewriteSection(sec)}
            onCycleLayout={handleCycleLayout}
            onToggleAbTest={handleToggleAbTest}
            abVariantActive={abVariantActive}
            onCycleStyle={handleCycleStyle}
          />

          {/* RIGHT: AI Conversion Co-Pilot + Block Editor + SEO */}
          <ConversionCoPilotPanel
            tenant={targetTenant}
            savedPage={savedPage}
            analysis={analysis}
            activeTab={rightTab}
            onChangeTab={setRightTab}
            onApplyCroSuggestion={handleApplyCroSuggestion}
            bookingRoutingActive={bookingRoutingActive}
            instantSmsActive={instantSmsActive}
            requestAttributionLive={requestAttributionLive}
            editingSection={resolvedSelectedSection}
            sectionAiPrompt={sectionAiPrompt}
            onChangeSectionAiPrompt={setSectionAiPrompt}
            rewritingSection={rewritingSection}
            onRewriteSection={() => {
              if (resolvedSelectedSection) {
                void handleRewriteSection(
                  resolvedSelectedSection,
                  sectionAiPrompt
                );
              }
            }}
            onUpdateSectionFields={(sectionId, patch) =>
              updateActiveStepSections((secs) =>
                secs.map((s) => (s.id === sectionId ? { ...s, ...patch } : s))
              )
            }
            onUpdateElement={handleUpdateElement}
            onDeleteElement={handleDeleteElement}
            onInsertElement={handleInsertElement}
            targetForms={targetForms}
            targetSurveys={targetSurveys}
            onOpenFormsStudio={(mode) => {
              setFormsInitialMode(mode);
              setStudioMode('forms_surveys');
            }}
            liveUrl={liveUrl}
            copiedUrl={copiedUrl}
            onCopyLiveUrl={() => copyLink(liveUrl, 'canonical')}
            onCopyPortableUrl={() => copyLink(portableUrl, 'portable')}
            conversionRate={conversionRate}
            onUpdateSeo={(patch) => commitPagePatch(patch)}
          />
        </div>
      )}
    </div>
  );
}
