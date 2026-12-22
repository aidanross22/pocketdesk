import type React from 'react';
import {
  CalendarCheck2,
  ClipboardList,
  FileText,
  Heading,
  HelpCircle,
  Image as ImageIcon,
  ListChecks,
  MousePointerClick,
  Sparkles,
  Star,
  Store,
  Type,
  Video,
} from 'lucide-react';
import {
  GoogleReview,
  LandingPageConfig,
  LandingPageTheme,
  PageElementType,
  PageSection,
  PageSectionType,
  Tenant,
} from '@/types/pocketdesk';

export type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

export type CroActionType =
  | 'add_reviews'
  | 'simplify_form'
  | 'no_obligation_badge'
  | 'add_quote_form'
  | 'add_faq'
  | 'enable_booking'
  | 'tighten_headline';

export interface CroSuggestion {
  id: string;
  actionType: CroActionType;
  title: string;
  impactLabel: string;
  applied: boolean;
}

export interface ConversionAnalysis {
  score: number;
  estCvrPct: string;
  aiUpliftPct: string;
  heroFocusPct: number;
  tierLabel: 'High Conversion Potential' | 'Strong Foundation' | 'Needs Optimization';
  hasCta: boolean;
  hasForm: boolean;
  hasReviews: boolean;
  hasFaq: boolean;
  hasPhone: boolean;
  hasBooking: boolean;
  hasGuarantee: boolean;
  hasSeo: boolean;
  suggestions: CroSuggestion[];
}

export const THEME_OPTIONS: {
  id: LandingPageTheme;
  label: string;
  shortLabel: string;
  previewBg: string;
  accentDot: string;
  ringColor: string;
}[] = [
  {
    id: 'obsidian_violet',
    label: 'Obsidian Violet',
    shortLabel: 'Obsidian',
    previewBg: 'from-[#17122B] via-[#11131D] to-[#07080D]',
    accentDot: 'bg-violet-500',
    ringColor: 'border-violet-400/70 shadow-[0_0_16px_rgba(124,58,237,0.3)]',
  },
  {
    id: 'emerald_trade',
    label: 'Emerald Trade',
    shortLabel: 'Emerald',
    previewBg: 'from-[#0B231B] via-[#0E1714] to-[#060C0A]',
    accentDot: 'bg-emerald-400',
    ringColor: 'border-emerald-400/70 shadow-[0_0_16px_rgba(16,185,129,0.28)]',
  },
  {
    id: 'amber_craft',
    label: 'Amber Craft',
    shortLabel: 'Amber',
    previewBg: 'from-[#281C0E] via-[#17120D] to-[#0C0906]',
    accentDot: 'bg-amber-400',
    ringColor: 'border-amber-400/70 shadow-[0_0_16px_rgba(251,191,36,0.25)]',
  },
  {
    id: 'crisp_light',
    label: 'Crisp Daylight',
    shortLabel: 'Daylight',
    previewBg: 'from-white via-slate-100 to-slate-200',
    accentDot: 'bg-slate-800',
    ringColor: 'border-cyan-400/70 shadow-[0_0_16px_rgba(34,211,238,0.25)]',
  },
];

export const CONTENT_ELEMENTS: {
  type: PageElementType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: 'headline', label: 'Headline', icon: Heading },
  { type: 'text', label: 'Text', icon: Type },
  { type: 'image', label: 'Image', icon: ImageIcon },
  { type: 'video', label: 'Video', icon: Video },
  { type: 'list', label: 'List', icon: ListChecks },
  { type: 'icon_row', label: 'Icon Row', icon: Sparkles },
];

export const CONVERSION_ELEMENTS: {
  type: PageElementType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: 'button', label: 'Button', icon: MousePointerClick },
  { type: 'form', label: 'Quote Form', icon: FileText },
  { type: 'custom_form', label: 'Custom Form', icon: ClipboardList },
  { type: 'custom_survey', label: 'Custom Survey', icon: Star },
  { type: 'booking', label: 'Booking', icon: CalendarCheck2 },
  { type: 'services_grid', label: 'Services', icon: Store },
  { type: 'reviews_grid', label: 'Reviews', icon: Star },
  { type: 'faq_list', label: 'FAQ', icon: HelpCircle },
];

export const SECTION_TEMPLATES: {
  type: PageSectionType;
  label: string;
  desc: string;
}[] = [
  { type: 'hero', label: 'Hero & Primary CTA', desc: 'Headline, CTAs & trust guarantee' },
  {
    type: 'trust_highlights',
    label: 'Trust Highlights Bar',
    desc: 'Value props tailored to your trade',
  },
  {
    type: 'services',
    label: 'Services & Pricing Matrix',
    desc: 'Live packages pulled from Settings',
  },
  {
    type: 'steps',
    label: '3-Step How It Works',
    desc: 'Simple customer booking timeline',
  },
  {
    type: 'quote_form',
    label: '30-Sec Quote Form',
    desc: 'Drops directly into Inbox + SMS',
  },
  {
    type: 'custom_form',
    label: 'Custom Intake Form',
    desc: 'Embed any tailored Custom Form',
  },
  {
    type: 'custom_survey',
    label: 'Custom Survey / Quiz',
    desc: 'Interactive step-by-step or 5-star survey',
  },
  {
    type: 'booking',
    label: 'Live Booking Calendar',
    desc: 'Conflict-free online slots',
  },
  {
    type: 'reviews',
    label: '5-Star Customer Reviews',
    desc: 'Synced Google reviews showcase',
  },
  { type: 'faq', label: 'FAQ Accordion', desc: 'Answer common questions upfront' },
  {
    type: 'cta_banner',
    label: 'Bottom CTA Banner',
    desc: 'Final booking & quote push',
  },
  {
    type: 'custom',
    label: 'Blank Custom Block',
    desc: 'Start clean and drop elements',
  },
];

export function computeConversionAnalysis(
  page: LandingPageConfig | undefined,
  sections: PageSection[],
  tenant: Tenant,
  reviews: GoogleReview[]
): ConversionAnalysis {
  if (!page) {
    return {
      score: 0,
      estCvrPct: '0.0',
      aiUpliftPct: '+14.2',
      heroFocusPct: 0,
      tierLabel: 'Needs Optimization',
      hasCta: false,
      hasForm: false,
      hasReviews: false,
      hasFaq: false,
      hasPhone: Boolean(tenant.phone?.trim()),
      hasBooking: false,
      hasGuarantee: false,
      hasSeo: false,
      suggestions: [],
    };
  }

  const visibleSections = sections.filter((s) => s.visible);
  const heroSec = visibleSections.find((s) => s.type === 'hero');
  const headline = (heroSec?.headline || page.headline || '').trim();
  const quoteSec = visibleSections.find(
    (s) =>
      s.type === 'quote_form' ||
      s.type === 'custom_form' ||
      s.elements.some((el) => el.type === 'form' || el.type === 'custom_form')
  );
  const reviewsSec = visibleSections.find(
    (s) =>
      s.type === 'reviews' ||
      s.elements.some((el) => el.type === 'reviews_grid')
  );
  const faqSec = visibleSections.find(
    (s) => s.type === 'faq' || s.elements.some((el) => el.type === 'faq_list')
  );
  const bookingSec = visibleSections.find(
    (s) =>
      s.type === 'booking' || s.elements.some((el) => el.type === 'booking')
  );

  const hasCta = Boolean(
    page.primaryCtaLabel?.trim() ||
      visibleSections.some((s) =>
        s.elements.some((el) => el.type === 'button')
      )
  );
  const hasForm = Boolean(quoteSec);
  const hasReviews = Boolean(reviewsSec);
  const hasFaq = Boolean(faqSec && (page.faqs?.length ?? 0) >= 2);
  const hasPhone = Boolean(tenant.phone?.trim());
  const hasBooking = Boolean(bookingSec);
  const hasGuarantee = Boolean(page.guaranteeBadge?.trim());
  const hasNoObligationBadge = /no[- ]obligation|free quote|free estimate|upfront/i.test(
    `${page.guaranteeBadge || ''} ${heroSec?.badge || ''}`
  );
  const hasSeo = Boolean(
    page.seoTitle?.trim() && page.seoDescription?.trim()
  );
  const headlineOptimal = headline.length >= 18 && headline.length <= 68;
  const formSimplified = Boolean(
    quoteSec &&
      /30-sec|2-step|instant|name \+ mobile|fast quote/i.test(
        `${quoteSec.headline || ''} ${quoteSec.badge || ''} ${
          quoteSec.elements[0]?.subtext || ''
        }`
      )
  );

  let score = 0;
  if (hasCta) score += 15;
  if (hasForm) score += 16;
  if (hasReviews) score += reviews.length > 0 ? 15 : 12;
  if (hasFaq) score += 10;
  if (hasPhone) score += 10;
  if (headlineOptimal) {
    score += 12;
  } else if (headline.length > 0) {
    score += 6;
  }
  if (hasGuarantee) score += hasNoObligationBadge ? 10 : 7;
  if (hasBooking) score += 7;
  if (hasSeo) score += 5;

  score = Math.min(100, Math.max(0, score));

  const estCvr = 3.2 + (score / 100) * 15.6;
  const estCvrPct = estCvr.toFixed(1);

  const suggestions: CroSuggestion[] = [
    {
      id: 'cro-simplify-form',
      actionType: 'simplify_form',
      title: 'Streamline quote form copy for mobile',
      impactLabel: '+12% CVR impact',
      applied: hasForm && formSimplified,
    },
    {
      id: 'cro-reviews',
      actionType: 'add_reviews',
      title: 'Place 5-Star Reviews directly below CTA',
      impactLabel: '+8% Social Proof',
      applied: hasReviews,
    },
    {
      id: 'cro-badge',
      actionType: 'no_obligation_badge',
      title: 'Highlight "No-Obligation Quote" guarantee',
      impactLabel: '+4.5% CTR',
      applied: hasNoObligationBadge,
    },
    {
      id: 'cro-quote-form',
      actionType: 'add_quote_form',
      title: 'Insert 30-Second Quote Form block',
      impactLabel: '+11% Job Requests',
      applied: hasForm,
    },
    {
      id: 'cro-faq',
      actionType: 'add_faq',
      title: 'Add FAQ Accordion for common objections',
      impactLabel: '+5.2% Trust Score',
      applied: hasFaq,
    },
    {
      id: 'cro-booking',
      actionType: 'enable_booking',
      title: 'Enable Live Booking Calendar section',
      impactLabel: '+7% Booked Jobs',
      applied: hasBooking,
    },
    {
      id: 'cro-headline',
      actionType: 'tighten_headline',
      title: 'Tighten hero headline to 6–10 punchy words',
      impactLabel: '+6% Above-Fold Read',
      applied: headlineOptimal,
    },
  ];

  const remainingCount = suggestions.filter((s) => !s.applied).length;
  const upliftVal = Math.max(1.8, Math.min(12.4, 2.4 + remainingCount * 1.4));
  const aiUpliftPct = `+${upliftVal.toFixed(1)}%`;

  const heroFocusPct = Math.min(
    94,
    Math.max(58, 66 + (hasCta ? 10 : 0) + (headlineOptimal ? 8 : 3) + (hasGuarantee ? 5 : 0))
  );

  const tierLabel: ConversionAnalysis['tierLabel'] =
    score >= 80
      ? 'High Conversion Potential'
      : score >= 55
      ? 'Strong Foundation'
      : 'Needs Optimization';

  return {
    score,
    estCvrPct,
    aiUpliftPct,
    heroFocusPct,
    tierLabel,
    hasCta,
    hasForm,
    hasReviews,
    hasFaq,
    hasPhone,
    hasBooking,
    hasGuarantee,
    hasSeo,
    suggestions,
  };
}
