'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import {
  decodeLandingSharePayload,
  dataService,
} from '@/services/dataService';
import { buildDefaultStepsForPage } from '@/lib/landingBuilder';
import { PublicBookingFlow } from '@/components/booking/PublicBookingFlow';
import {
  CustomFormEmbed,
  CustomSurveyEmbed,
} from './CustomFormSurveyRenderer';
import {
  GoogleReview,
  LandingPageConfig,
  LandingPageTheme,
  PageElement,
  PageElementType,
  PageSection,
  PageSectionType,
  ServiceOffering,
  Tenant,
} from '@/types/pocketdesk';

interface ThemeTokens {
  isLight: boolean;
  canvas: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  badge: string;
  primaryBtn: string;
  secondaryBtn: string;
  accentText: string;
  glow: string;
}

export const LANDING_THEMES: Record<LandingPageTheme, ThemeTokens> = {
  obsidian_violet: {
    isLight: false,
    canvas: 'bg-[#07080D] text-[#F8FAFC]',
    surface: 'bg-[#11131D]/90',
    surfaceMuted: 'bg-white/[0.04]',
    border: 'border-white/10',
    textPrimary: 'text-slate-50',
    textSecondary: 'text-slate-300',
    badge: 'bg-violet-500/15 border-violet-400/35 text-violet-200',
    primaryBtn:
      'bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-600/25',
    secondaryBtn:
      'bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-100',
    accentText: 'text-violet-300',
    glow: 'from-violet-600/20 via-indigo-600/10 to-transparent',
  },
  emerald_trade: {
    isLight: false,
    canvas: 'bg-[#060C0A] text-[#F8FAFC]',
    surface: 'bg-[#0E1714]/95',
    surfaceMuted: 'bg-emerald-500/[0.05]',
    border: 'border-emerald-500/20',
    textPrimary: 'text-slate-50',
    textSecondary: 'text-slate-300',
    badge: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200',
    primaryBtn:
      'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/20',
    secondaryBtn:
      'bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-100',
    accentText: 'text-emerald-300',
    glow: 'from-emerald-500/20 via-teal-600/10 to-transparent',
  },
  amber_craft: {
    isLight: false,
    canvas: 'bg-[#0C0906] text-[#F8FAFC]',
    surface: 'bg-[#17120D]/95',
    surfaceMuted: 'bg-amber-500/[0.05]',
    border: 'border-amber-500/20',
    textPrimary: 'text-slate-50',
    textSecondary: 'text-slate-300',
    badge: 'bg-amber-500/15 border-amber-400/35 text-amber-200',
    primaryBtn:
      'bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shadow-lg shadow-amber-500/20',
    secondaryBtn:
      'bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-100',
    accentText: 'text-amber-300',
    glow: 'from-amber-500/20 via-orange-600/10 to-transparent',
  },
  crisp_light: {
    isLight: true,
    canvas: 'bg-[#F8FAFC] text-slate-900',
    surface: 'bg-white shadow-sm',
    surfaceMuted: 'bg-slate-100/80',
    border: 'border-slate-200',
    textPrimary: 'text-slate-900',
    textSecondary: 'text-slate-600',
    badge: 'bg-violet-50 border-violet-200 text-violet-700',
    primaryBtn: 'bg-slate-900 hover:bg-slate-800 text-white shadow-md',
    secondaryBtn:
      'bg-white hover:bg-slate-100 border border-slate-300 text-slate-800',
    accentText: 'text-violet-600',
    glow: 'from-violet-200/50 via-emerald-100/30 to-transparent',
  },
};

function toEmbedVideoUrl(raw?: string): string | null {
  if (!raw?.trim()) return null;
  try {
    const u = new URL(raw.trim());
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
    }
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace(/^\//, '');
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    if (u.hostname.includes('vimeo.com')) {
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id) return `https://player.vimeo.com/video/${id}`;
    }
    return raw.trim();
  } catch {
    return null;
  }
}

interface PublicServiceWebsiteProps {
  slug?: string;
  encodedPayload?: string;
  previewTenant?: Tenant;
  previewPage?: LandingPageConfig;
  previewReviews?: GoogleReview[];
  previewMode?: boolean;
  compactViewport?: boolean;
  interactiveBuilder?: boolean;
  activeStepId?: string;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  onMoveSection?: (sectionId: string, dir: -1 | 1) => void;
  onDuplicateSection?: (sectionId: string) => void;
  onDeleteSection?: (sectionId: string) => void;
  onEditSection?: (sectionId: string) => void;
  onDropElementOnSection?: (
    sectionId: string,
    elementType: PageElementType
  ) => void;
  onDropNewSection?: (sectionType: PageSectionType) => void;
  onDeleteElement?: (sectionId: string, elementId: string) => void;
}

export function PublicServiceWebsite({
  slug,
  encodedPayload,
  previewTenant,
  previewPage,
  previewReviews,
  previewMode = false,
  compactViewport = false,
  interactiveBuilder = false,
  activeStepId,
  selectedSectionId,
  onSelectSection,
  onMoveSection,
  onDuplicateSection,
  onDeleteSection,
  onEditSection,
  onDropElementOnSection,
  onDropNewSection,
  onDeleteElement,
}: PublicServiceWebsiteProps) {
  const { db, pushToast } = usePocketDesk();
  const viewRecordedRef = useRef<string | null>(null);

  const decodedPayload = useMemo(
    () => (encodedPayload ? decodeLandingSharePayload(encodedPayload) : null),
    [encodedPayload]
  );

  const resolvedTenant = useMemo(() => {
    if (previewTenant) return previewTenant;
    if (slug) {
      const fromDb = db.tenants.find((t) => t.slug === slug || t.id === slug);
      if (fromDb) return fromDb;
    }
    if (decodedPayload?.tenant) {
      return {
        ...decodedPayload.tenant,
        planTier: 'full_os' as const,
        monthlyFee: 0,
        missedCallScript: '',
        automations: [],
        featureOverrides: {},
        stats: {
          monthlyGainedRevenue: 0,
          missedCallsCaught: 0,
          avgResponseSeconds: 0,
          bookedJobsCount: 0,
          fiveStarReviewsCount: 0,
          smsUsageCost: 0,
          aiUsageCost: 0,
          rebillingMarkup: 0,
        },
        createdAt: new Date().toISOString(),
      } satisfies Tenant;
    }
    return undefined;
  }, [db.tenants, decodedPayload, previewTenant, slug]);

  const resolvedPage = useMemo(() => {
    if (previewPage) return previewPage;
    if (resolvedTenant) {
      const fromDb = db.landingPages.find(
        (p) => p.tenantId === resolvedTenant.id
      );
      if (fromDb) return fromDb;
    }
    if (decodedPayload?.page) return decodedPayload.page;
    return undefined;
  }, [db.landingPages, decodedPayload, previewPage, resolvedTenant]);

  const resolvedReviews = useMemo(() => {
    if (previewReviews) return previewReviews;
    if (resolvedTenant) {
      const fromDb = db.googleReviews.filter(
        (r) => r.tenantId === resolvedTenant.id
      );
      if (fromDb.length > 0) return fromDb;
    }
    return decodedPayload?.reviews || [];
  }, [db.googleReviews, decodedPayload, previewReviews, resolvedTenant]);

  const tenantInLocalDb = Boolean(
    resolvedTenant && db.tenants.some((t) => t.id === resolvedTenant.id)
  );

  useEffect(() => {
    if (previewMode || !resolvedTenant || !resolvedPage || !tenantInLocalDb) {
      return;
    }
    if (viewRecordedRef.current === resolvedTenant.id) return;
    viewRecordedRef.current = resolvedTenant.id;
    dataService.recordLandingPageView(resolvedTenant.id);
  }, [previewMode, resolvedPage, resolvedTenant, tenantInLocalDb]);

  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [jobNotes, setJobNotes] = useState('');
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(
    null
  );
  const [dragOverBottom, setDragOverBottom] = useState(false);
  const [publicStepIdOverride, setPublicStepIdOverride] = useState<
    string | null
  >(null);

  if (!resolvedTenant || !resolvedPage) {
    return (
      <div className="min-h-screen bg-[#07080D] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#11131D] border border-white/10 p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-violet-600/20 border border-violet-500/40 flex items-center justify-center mx-auto">
            <Sparkles className="w-5 h-5 text-violet-300" />
          </div>
          <h1 className="font-display text-xl font-bold text-white">
            Service Website Not Published Yet
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            This business has not published its public website yet. Ask the business owner or agency for an updated booking or share link.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
            >
              Back to Pocket Desk
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!previewMode && !resolvedPage.published && !decodedPayload) {
    return (
      <div className="min-h-screen bg-[#07080D] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#11131D] border border-white/10 p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center mx-auto">
            <Clock className="w-5 h-5 text-amber-300" />
          </div>
          <h1 className="font-display text-xl font-bold text-white">
            {resolvedTenant.name} Website Is In Draft
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            The owner is still putting finishing touches on this page. You can still book an appointment time directly below.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link
              href={`/book/${resolvedTenant.slug}`}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
            >
              Book Online Instead
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const theme =
    LANDING_THEMES[resolvedPage.theme] || LANDING_THEMES.obsidian_violet;
  const services: ServiceOffering[] = resolvedTenant.services || [];
  const activeService =
    services.find((s) => s.id === selectedServiceId) || services[0];

  const steps = buildDefaultStepsForPage(resolvedPage, resolvedTenant);
  const currentStepId =
    activeStepId || publicStepIdOverride || resolvedPage.activeStepId || steps[0]?.id;
  const currentStep = steps.find((s) => s.id === currentStepId) || steps[0];
  const visibleSections = (currentStep?.sections || []).filter(
    (s) => interactiveBuilder || s.visible
  );

  function scrollToAnchor(id: string) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSelectServiceForQuote(svcId: string) {
    setSelectedServiceId(svcId);
    scrollToAnchor('quote-section');
  }

  function handleQuoteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!resolvedTenant || !customerName.trim() || !customerPhone.trim()) return;
    const svcName = activeService?.name || 'Service Estimate';
    const estPrice = activeService?.defaultPrice || 0;
    const priceLabel = activeService?.priceRange || 'custom scope';

    if (tenantInLocalDb) {
      dataService.submitLandingPageQuote(resolvedTenant.id, {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        serviceName: svcName,
        estimatedValue: estPrice,
        notes:
          jobNotes.trim() ||
          `Submitted from ${resolvedTenant.name} Service Website.`,
        aiConfirmationText: `Hey ${
          customerName.trim().split(' ')[0]
        }! Thanks for contacting ${resolvedTenant.name}. We received your ${svcName} request (${priceLabel}) and will confirm your exact window right away!`,
      });
    }

    setQuoteSubmitted(true);
    pushToast({
      title: `Job Request Sent to ${resolvedTenant.name}`,
      description: previewMode
        ? 'Dropped straight into the 3-Pane Inbox.'
        : 'Confirmation texted to your phone.',
    });
  }

  function renderElement(sec: PageSection, el: PageElement) {
    switch (el.type) {
      case 'headline':
        return (
          <h3
            className={`font-display font-bold ${
              compactViewport ? 'text-xl' : 'text-2xl'
            } ${el.align === 'center' ? 'text-center' : ''} ${theme.textPrimary}`}
          >
            {el.content}
          </h3>
        );
      case 'text':
        return (
          <p
            className={`text-sm leading-relaxed ${
              el.align === 'center' ? 'text-center' : ''
            } ${theme.textSecondary}`}
          >
            {el.content}
          </p>
        );
      case 'image':
        return (
          <div
            className={`rounded-2xl border ${theme.border} ${theme.surface} overflow-hidden p-4 space-y-2`}
          >
            {el.mediaUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={el.mediaUrl}
                alt={el.content}
                className="w-full max-h-64 object-contain rounded-xl bg-black/20"
              />
            ) : null}
            <p className={`text-xs font-semibold ${theme.textPrimary}`}>
              {el.content}
            </p>
            {el.subtext && (
              <p className={`text-[11px] ${theme.textSecondary}`}>
                {el.subtext}
              </p>
            )}
          </div>
        );
      case 'video': {
        const embedUrl = toEmbedVideoUrl(el.mediaUrl);
        return (
          <div
            className={`rounded-2xl border ${theme.border} ${theme.surface} p-4 space-y-2.5`}
          >
            {embedUrl ? (
              <div className="aspect-video rounded-xl overflow-hidden bg-black">
                <iframe
                  src={embedUrl}
                  title={el.content}
                  className="w-full h-full"
                  allowFullScreen
                />
              </div>
            ) : (
              <div
                className={`aspect-video rounded-xl border ${theme.border} ${theme.surfaceMuted} flex flex-col items-center justify-center p-4 text-center gap-2`}
              >
                <div className="w-11 h-11 rounded-full bg-violet-600/25 border border-violet-400/40 flex items-center justify-center">
                  <Play className="w-5 h-5 text-violet-300" />
                </div>
                <p className={`text-xs font-semibold ${theme.textPrimary}`}>
                  {el.content}
                </p>
                <p className={`text-[11px] ${theme.textSecondary}`}>
                  {el.subtext || 'Add a YouTube or Vimeo URL in section editor'}
                </p>
              </div>
            )}
          </div>
        );
      }
      case 'list':
        return (
          <div
            className={`rounded-2xl border ${theme.border} ${theme.surface} p-5 space-y-3`}
          >
            <p className={`font-display text-sm font-bold ${theme.textPrimary}`}>
              {el.content}
            </p>
            <ul className="space-y-2">
              {(el.items || []).map((item, idx) => (
                <li
                  key={idx}
                  className={`flex items-start gap-2 text-xs ${theme.textSecondary}`}
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      case 'icon_row':
        return (
          <div
            className={`grid gap-3 ${
              compactViewport ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-4'
            }`}
          >
            {(el.items || []).map((label, idx) => (
              <div
                key={idx}
                className={`rounded-2xl border ${theme.border} ${theme.surface} p-3.5 flex items-center gap-2.5`}
              >
                <ShieldCheck
                  className={`w-4 h-4 shrink-0 ${theme.accentText}`}
                />
                <span className={`text-xs font-semibold ${theme.textPrimary}`}>
                  {label}
                </span>
              </div>
            ))}
          </div>
        );
      case 'button':
        return (
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                if (el.buttonAction === 'scroll_booking') {
                  scrollToAnchor('book-section');
                } else if (
                  el.buttonAction === 'tel_call' &&
                  resolvedTenant?.phone
                ) {
                  window.location.href = `tel:${resolvedTenant.phone.replace(
                    /[^\d+]/g,
                    ''
                  )}`;
                } else if (
                  el.buttonAction === 'external_url' &&
                  el.buttonUrl
                ) {
                  window.open(el.buttonUrl, '_blank', 'noopener,noreferrer');
                } else {
                  scrollToAnchor('quote-section');
                }
              }}
              className={`px-5 py-3 rounded-2xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer ${theme.primaryBtn}`}
            >
              {el.content}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        );
      case 'services_grid':
        return services.length > 0 ? (
          <div
            className={`grid gap-4 ${
              compactViewport
                ? 'grid-cols-1'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {services.map((svc) => (
              <div
                key={svc.id}
                className={`rounded-2xl border ${theme.border} ${theme.surface} p-5 flex flex-col justify-between gap-4`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className={`font-display text-base font-bold ${theme.textPrimary}`}
                    >
                      {svc.name}
                    </h3>
                    <span
                      className={`font-mono-num text-xs font-semibold whitespace-nowrap ${theme.accentText}`}
                    >
                      {svc.priceRange}
                    </span>
                  </div>
                  <p
                    className={`text-xs flex items-center gap-1.5 ${theme.textSecondary}`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Estimated {svc.durationMins} mins
                    {svc.depositAmount
                      ? ` · $${svc.depositAmount} hold deposit`
                      : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectServiceForQuote(svc.id)}
                  className={`w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${theme.secondaryBtn}`}
                >
                  Request Estimate for This
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div
            className={`rounded-2xl border ${theme.border} ${theme.surface} p-5 text-xs ${theme.textSecondary}`}
          >
            Add services in Account Settings to showcase package pricing here.
          </div>
        );
      case 'form':
        return (
          <div
            id="quote-section"
            className={`rounded-3xl border ${theme.border} ${theme.surface} p-5 sm:p-7`}
          >
            {quoteSubmitted ? (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-6 text-center space-y-3">
                <CheckCircle2 className="w-9 h-9 text-emerald-400 mx-auto" />
                <h3
                  className={`font-display text-lg font-bold ${theme.textPrimary}`}
                >
                  Job Request Received!
                </h3>
                <p
                  className={`text-xs max-w-md mx-auto leading-relaxed ${theme.textSecondary}`}
                >
                  {resolvedTenant?.name} received your details for{' '}
                  <strong>{activeService?.name || 'your service'}</strong> and
                  sent an instant SMS confirmation to{' '}
                  <span className="font-mono-num">{customerPhone}</span>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuoteSubmitted(false);
                    setCustomerName('');
                    setCustomerPhone('');
                    setJobNotes('');
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${theme.secondaryBtn}`}
                >
                  Submit Another Request
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleQuoteSubmit}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                {services.length > 0 && (
                  <div className="md:col-span-2 space-y-1.5">
                    <label
                      className={`text-xs font-medium ${theme.textSecondary}`}
                    >
                      Which service do you need?
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {services.map((svc) => {
                        const selected = (activeService?.id || '') === svc.id;
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => setSelectedServiceId(svc.id)}
                            className={`text-left rounded-xl p-3 border text-xs cursor-pointer transition-colors ${
                              selected
                                ? `${theme.badge} font-semibold`
                                : `${theme.border} ${theme.surfaceMuted} ${theme.textPrimary}`
                            }`}
                          >
                            <p className="truncate font-semibold">{svc.name}</p>
                            <p className="font-mono-num text-[11px] opacity-80 mt-0.5">
                              {svc.priceRange}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label
                    className={`text-xs font-medium ${theme.textSecondary}`}
                  >
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Alex Taylor"
                    className={`w-full rounded-xl px-3.5 py-2.5 text-sm border ${theme.border} ${
                      theme.isLight
                        ? 'bg-white text-slate-900'
                        : 'bg-[#07080D] text-slate-100'
                    }`}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    className={`text-xs font-medium ${theme.textSecondary}`}
                  >
                    Mobile Number (for instant text quote)
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+1 (403) 555-0199"
                    className={`w-full rounded-xl px-3.5 py-2.5 text-sm border ${theme.border} ${
                      theme.isLight
                        ? 'bg-white text-slate-900'
                        : 'bg-[#07080D] text-slate-100'
                    }`}
                  />
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label
                    className={`text-xs font-medium ${theme.textSecondary}`}
                  >
                    Job Details / Vehicle / Address
                  </label>
                  <textarea
                    rows={3}
                    value={jobNotes}
                    onChange={(e) => setJobNotes(e.target.value)}
                    placeholder="Tell us what you need done and your preferred day..."
                    className={`w-full rounded-xl px-3.5 py-2.5 text-sm border resize-none ${theme.border} ${
                      theme.isLight
                        ? 'bg-white text-slate-900'
                        : 'bg-[#07080D] text-slate-100'
                    }`}
                  />
                </div>

                <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p
                    className={`text-[11px] flex items-center gap-1.5 ${theme.textSecondary}`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Instant text confirmation sent automatically
                  </p>
                  <button
                    type="submit"
                    className={`px-6 py-3 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-2 ${theme.primaryBtn}`}
                  >
                    Send Job Request
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        );
      case 'custom_form':
        return (
          <CustomFormEmbed
            tenantId={resolvedTenant?.id || ''}
            formId={el.formId}
            fallbackTitle={el.content}
            theme={theme}
            previewMode={previewMode}
          />
        );
      case 'custom_survey':
        return (
          <CustomSurveyEmbed
            tenantId={resolvedTenant?.id || ''}
            surveyId={el.surveyId}
            fallbackTitle={el.content}
            theme={theme}
            previewMode={previewMode}
          />
        );
      case 'booking':
        return (
          <div id="book-section">
            {tenantInLocalDb && resolvedTenant ? (
              <PublicBookingFlow slug={resolvedTenant.slug} embedded />
            ) : (
              <div className="rounded-2xl border border-white/10 bg-[#07080D]/60 p-6 text-center space-y-3">
                <CalendarCheck2 className="w-8 h-8 text-violet-300 mx-auto" />
                <p className="text-sm font-semibold text-white">
                  Book Directly on {resolvedTenant?.name}&apos;s Live Calendar
                </p>
                <Link
                  href={`/book/${resolvedTenant?.slug}`}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold ${theme.primaryBtn}`}
                >
                  Open Live Booking Calendar
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </div>
        );
      case 'reviews_grid':
        return resolvedReviews.length > 0 ? (
          <div
            className={`grid gap-4 ${
              compactViewport ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
            }`}
          >
            {resolvedReviews.slice(0, 3).map((rev) => (
              <div
                key={rev.id}
                className={`rounded-2xl border ${theme.border} ${theme.surface} p-5 space-y-2.5`}
              >
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-amber-400" />
                  ))}
                </div>
                <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                  &ldquo;{rev.comment}&rdquo;
                </p>
                <p className={`text-xs font-semibold ${theme.textPrimary}`}>
                  {rev.authorName}
                </p>
              </div>
            ))}
          </div>
        ) : interactiveBuilder ? (
          <div
            className={`rounded-2xl border border-dashed ${theme.border} p-5 text-center text-xs ${theme.textSecondary}`}
          >
            5-Star Reviews Grid — real Google reviews for {resolvedTenant?.name}{' '}
            appear here automatically once synced.
          </div>
        ) : null;
      case 'faq_list':
        return (
          <div className="space-y-2.5">
            {resolvedPage?.faqs.map((faq) => {
              const open = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className={`rounded-2xl border ${theme.border} ${theme.surface} overflow-hidden`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(open ? null : faq.id)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span
                      className={`text-sm font-semibold ${theme.textPrimary}`}
                    >
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        open ? 'rotate-180' : ''
                      } ${theme.textSecondary}`}
                    />
                  </button>
                  {open && (
                    <div
                      className={`px-5 pb-4 text-xs leading-relaxed ${theme.textSecondary}`}
                    >
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      default:
        return (
          <div
            key={sec.id}
            className={`text-xs ${theme.textSecondary}`}
          >
            {el.content}
          </div>
        );
    }
  }

  function renderSectionInner(sec: PageSection) {
    if (sec.type === 'hero') {
      return (
        <div className="space-y-5">
          {(sec.badge || resolvedPage?.heroBadge) && (
            <div
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-medium ${theme.badge}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{sec.badge || resolvedPage?.heroBadge}</span>
            </div>
          )}
          <h1
            className={`font-display font-extrabold tracking-tight leading-[1.08] ${
              compactViewport ? 'text-2xl' : 'text-3xl sm:text-5xl'
            } ${theme.textPrimary}`}
          >
            {sec.headline || resolvedPage?.headline}
          </h1>
          <p
            className={`leading-relaxed max-w-3xl ${
              compactViewport ? 'text-sm' : 'text-base sm:text-lg'
            } ${theme.textSecondary}`}
          >
            {sec.subheadline || resolvedPage?.subheadline}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => scrollToAnchor('quote-section')}
              className={`px-5 py-3 rounded-2xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer ${theme.primaryBtn}`}
            >
              {resolvedPage?.primaryCtaLabel}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollToAnchor('book-section')}
              className={`px-5 py-3 rounded-2xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer ${theme.secondaryBtn}`}
            >
              <CalendarCheck2 className="w-4 h-4" />
              {resolvedPage?.secondaryCtaLabel}
            </button>
          </div>
          {resolvedPage?.guaranteeBadge && (
            <div
              className={`flex items-center gap-2 text-xs pt-1 ${theme.textSecondary}`}
            >
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${theme.accentText}`}
              />
              <span>{resolvedPage.guaranteeBadge}</span>
            </div>
          )}
        </div>
      );
    }

    if (sec.type === 'trust_highlights') {
      return (
        <div className="space-y-4">
          {sec.headline && (
            <h2
              className={`font-display font-bold ${
                compactViewport ? 'text-lg' : 'text-2xl'
              } ${theme.textPrimary}`}
            >
              {sec.headline}
            </h2>
          )}
          <div
            className={`grid gap-4 ${
              compactViewport ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
            }`}
          >
            {resolvedPage?.highlights.map((hl) => (
              <div
                key={hl.id}
                className={`rounded-2xl border ${theme.border} ${theme.surface} p-5 space-y-1.5`}
              >
                <p
                  className={`font-display text-sm font-bold ${theme.textPrimary}`}
                >
                  {hl.title}
                </p>
                <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                  {hl.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (sec.type === 'steps') {
      return (
        <div
          className={`rounded-3xl border ${theme.border} ${theme.surface} p-6 sm:p-8`}
        >
          <p
            className={`text-xs font-mono-num uppercase tracking-wider ${theme.accentText}`}
          >
            {sec.badge || 'Simple 3-Step Booking'}
          </p>
          <h2
            className={`font-display font-bold mt-1 mb-6 ${
              compactViewport ? 'text-xl' : 'text-2xl'
            } ${theme.textPrimary}`}
          >
            {sec.headline || `How It Works with ${resolvedTenant?.name}`}
          </h2>

          <div
            className={`grid gap-5 ${
              compactViewport ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
            }`}
          >
            {resolvedPage?.processSteps.map((step) => (
              <div
                key={step.id}
                className={`rounded-2xl ${theme.surfaceMuted} border ${theme.border} p-4 space-y-2`}
              >
                <span
                  className={`font-mono-num text-xs font-bold ${theme.accentText}`}
                >
                  STEP {step.stepNumber}
                </span>
                <h3
                  className={`font-display text-sm font-bold ${theme.textPrimary}`}
                >
                  {step.title}
                </h3>
                <p
                  className={`text-xs leading-relaxed ${theme.textSecondary}`}
                >
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {(sec.badge || sec.headline || sec.subheadline) && (
          <div className="space-y-1">
            {sec.badge && (
              <p
                className={`text-xs font-mono-num uppercase tracking-wider ${theme.accentText}`}
              >
                {sec.badge}
              </p>
            )}
            {sec.headline && (
              <h2
                className={`font-display font-bold ${
                  compactViewport ? 'text-xl' : 'text-2xl sm:text-3xl'
                } ${theme.textPrimary}`}
              >
                {sec.headline}
              </h2>
            )}
            {sec.subheadline && (
              <p className={`text-sm ${theme.textSecondary}`}>
                {sec.subheadline}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative min-h-screen ${theme.canvas} ${
        compactViewport ? 'text-sm' : ''
      } overflow-x-hidden`}
    >
      {/* Top Guarantee Announcement Bar (Reference Inspired) */}
      <div className="bg-[#0B0D14] border-b border-white/10 px-4 py-1.5 text-center text-[11px] font-mono-num tracking-wide text-slate-300">
        {resolvedPage.guaranteeBadge ||
          `SERVING ${resolvedTenant.city?.toUpperCase() || 'LOCAL NEIGHBORHOODS'} · FAST SMS ESTIMATES`}
      </div>

      {/* Ambient Radial Top Glow */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-7 h-[420px] bg-gradient-to-b ${theme.glow}`}
      />

      {/* Sticky Header */}
      <header
        className={`sticky top-0 z-20 border-b ${theme.border} ${
          theme.isLight ? 'bg-white/90' : 'bg-[#07080D]/85'
        } backdrop-blur-xl`}
      >
        <div
          className={`${
            compactViewport
              ? 'px-4 py-3'
              : 'max-w-6xl mx-auto px-4 sm:px-6 py-3.5'
          } flex items-center justify-between gap-3`}
        >
          <div className="min-w-0">
            <p
              className={`font-display font-bold truncate ${
                compactViewport ? 'text-sm' : 'text-base'
              }`}
            >
              {resolvedTenant.name}
            </p>
            <p
              className={`text-[11px] flex items-center gap-1 truncate ${theme.textSecondary}`}
            >
              <MapPin className="w-3 h-3 shrink-0" />
              {resolvedTenant.city || resolvedPage.serviceAreaText}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!interactiveBuilder && steps.length > 1 && (
              <div className="hidden md:inline-flex items-center gap-1 mr-2">
                {steps.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setPublicStepIdOverride(st.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] cursor-pointer ${
                      currentStep?.id === st.id
                        ? theme.badge
                        : theme.textSecondary
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>
            )}

            {resolvedTenant.phone && !compactViewport && (
              <a
                href={`tel:${resolvedTenant.phone.replace(/[^\d+]/g, '')}`}
                className={`px-3 py-2 rounded-xl text-xs font-mono-num inline-flex items-center gap-1.5 ${theme.secondaryBtn}`}
              >
                <Phone className="w-3.5 h-3.5" />
                {resolvedTenant.phone}
              </a>
            )}
            <button
              type="button"
              onClick={() => scrollToAnchor('quote-section')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${theme.primaryBtn}`}
            >
              {resolvedPage.primaryCtaLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Modular Sections Stream */}
      <div
        className={`${
          compactViewport ? 'px-4 py-6' : 'max-w-6xl mx-auto px-4 sm:px-6 py-8'
        } space-y-8`}
      >
        {visibleSections.map((sec, idx) => {
          const isSelected = interactiveBuilder && selectedSectionId === sec.id;
          const isDragOver = interactiveBuilder && dragOverSectionId === sec.id;
          return (
            <div
              key={sec.id}
              onClick={(e) => {
                if (!interactiveBuilder) return;
                e.stopPropagation();
                onSelectSection?.(sec.id);
              }}
              onDragOver={(e) => {
                if (!interactiveBuilder) return;
                e.preventDefault();
                setDragOverSectionId(sec.id);
              }}
              onDragLeave={() => {
                if (dragOverSectionId === sec.id) setDragOverSectionId(null);
              }}
              onDrop={(e) => {
                if (!interactiveBuilder) return;
                e.preventDefault();
                setDragOverSectionId(null);
                const elType = e.dataTransfer.getData(
                  'application/x-pocketdesk-element'
                ) as PageElementType;
                const secType = e.dataTransfer.getData(
                  'application/x-pocketdesk-section'
                ) as PageSectionType;
                if (elType) {
                  onDropElementOnSection?.(sec.id, elType);
                } else if (secType) {
                  onDropNewSection?.(secType);
                }
              }}
              className={`relative rounded-3xl transition-all ${
                interactiveBuilder ? 'p-4 sm:p-5 cursor-pointer' : ''
              } ${
                !sec.visible && interactiveBuilder ? 'opacity-45' : ''
              } ${
                isDragOver
                  ? 'ring-2 ring-emerald-400 bg-emerald-500/5'
                  : isSelected
                  ? 'ring-2 ring-violet-500 bg-violet-500/[0.03]'
                  : interactiveBuilder
                  ? 'hover:ring-1 hover:ring-white/25'
                  : ''
              }`}
            >
              {/* Selected Section Tag & Floating Toolbar (Reference Inspired) */}
              {isSelected && (
                <>
                  <span className="absolute -top-3 left-4 px-2.5 py-0.5 rounded-md bg-violet-600 text-[10px] font-mono-num font-semibold text-white shadow">
                    {sec.title}
                    {!sec.visible ? ' (Hidden)' : ''}
                  </span>

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-0.5 rounded-xl bg-[#181B29] border border-white/20 px-1.5 py-1 shadow-xl"
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      title="Move Section Up"
                      onClick={() => onMoveSection?.(sec.id, -1)}
                      className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === visibleSections.length - 1}
                      title="Move Section Down"
                      onClick={() => onMoveSection?.(sec.id, 1)}
                      className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Edit or AI Rewrite Section"
                      onClick={() => onEditSection?.(sec.id)}
                      className="p-1.5 rounded-lg text-violet-300 hover:bg-violet-600/30 hover:text-white cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Duplicate Section"
                      onClick={() => onDuplicateSection?.(sec.id)}
                      className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete Section"
                      onClick={() => onDeleteSection?.(sec.id)}
                      className="p-1.5 rounded-lg text-red-300 hover:bg-red-500/25 hover:text-red-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}

              {renderSectionInner(sec)}

              {/* Elements inside section */}
              {sec.elements.length > 0 && (
                <div className="mt-4 space-y-4">
                  {sec.elements.map((el) => {
                    // For hero section, primary CTA & guarantee strip are already rendered cleanly in renderSectionInner
                    if (
                      sec.type === 'hero' &&
                      (el.label === 'Primary CTA' ||
                        el.label === 'Guarantee Strip')
                    ) {
                      return null;
                    }
                    return (
                      <div key={el.id} className="relative group">
                        {interactiveBuilder && (
                          <button
                            type="button"
                            title="Remove element"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteElement?.(sec.id, el.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 z-10 p-1 rounded-lg bg-[#07080D]/90 border border-white/20 text-red-300 hover:text-white cursor-pointer transition-opacity"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                        {renderElement(sec, el)}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Builder Drag/Drop Footer Zone */}
        {interactiveBuilder && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverBottom(true);
            }}
            onDragLeave={() => setDragOverBottom(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverBottom(false);
              const elType = e.dataTransfer.getData(
                'application/x-pocketdesk-element'
              ) as PageElementType;
              const secType = e.dataTransfer.getData(
                'application/x-pocketdesk-section'
              ) as PageSectionType;
              if (secType) {
                onDropNewSection?.(secType);
              } else if (elType && visibleSections[visibleSections.length - 1]) {
                onDropElementOnSection?.(
                  visibleSections[visibleSections.length - 1].id,
                  elType
                );
              }
            }}
            className={`rounded-2xl border-2 border-dashed p-6 text-center text-xs transition-colors ${
              dragOverBottom
                ? 'border-violet-400 bg-violet-600/15 text-violet-100'
                : 'border-white/15 text-slate-400'
            }`}
          >
            <Plus className="w-4 h-4 mx-auto mb-1 text-violet-300" />
            Drag or click any Section or Element from the left panel to add it here
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className={`border-t ${theme.border} mt-8`}>
        <div
          className={`${
            compactViewport
              ? 'px-4 py-6'
              : 'max-w-6xl mx-auto px-4 sm:px-6 py-8'
          } flex flex-wrap items-center justify-between gap-4 text-xs ${
            theme.textSecondary
          }`}
        >
          <div className="space-y-1">
            <p className={`font-display font-bold ${theme.textPrimary}`}>
              {resolvedTenant.name}
            </p>
            <p>
              Serving {resolvedPage.serviceAreaText}
              {resolvedTenant.phone ? ` · ${resolvedTenant.phone}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/book/${resolvedTenant.slug}`}
              className={`hover:underline ${theme.accentText}`}
            >
              Book Online
            </Link>
            <span>·</span>
            <span className="opacity-70">Powered by Pocket Desk</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
