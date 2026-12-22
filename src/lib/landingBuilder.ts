import {
  LandingPageConfig,
  PageElement,
  PageElementType,
  PageSection,
  PageSectionType,
  SiteBuilderStep,
  Tenant,
} from '@/types/pocketdesk';

function mkId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function createPageElement(
  type: PageElementType,
  tenant: Pick<Tenant, 'name' | 'city' | 'phone' | 'services'>
): PageElement {
  const businessName = tenant.name || 'Local Service Pro';
  const city = tenant.city || 'Your Area';
  const firstSvc = tenant.services[0]?.name || 'Service Estimate';

  switch (type) {
    case 'headline':
      return {
        id: mkId('el'),
        type,
        label: 'Headline',
        content: `Trusted ${firstSvc} in ${city}`,
        align: 'left',
      };
    case 'text':
      return {
        id: mkId('el'),
        type,
        label: 'Text Block',
        content: `${businessName} provides upfront pricing, punctual arrival reminders, and spotless results across ${city}.`,
        align: 'left',
      };
    case 'image':
      return {
        id: mkId('el'),
        type,
        label: 'Photo Showcase',
        content: `${businessName} Crew On Site`,
        subtext: `Serving ${city} with commercial-grade equipment`,
        mediaUrl: '/pocketdesk-logo.png',
      };
    case 'video':
      return {
        id: mkId('el'),
        type,
        label: 'Video Walkthrough',
        content: `See How ${businessName} Works (60-Sec Walkthrough)`,
        subtext: 'Paste any YouTube or Vimeo link to embed directly.',
        mediaUrl: '',
      };
    case 'list':
      return {
        id: mkId('el'),
        type,
        label: 'Included Checklist',
        content: 'What Is Included',
        items: [
          'Upfront pricing confirmed before any work begins',
          'Instant SMS updates and 2-hour arrival text',
          'Satisfaction walkthrough on completion',
        ],
      };
    case 'icon_row':
      return {
        id: mkId('el'),
        type,
        label: 'Trust Badges',
        content: 'Why Locals Pick Us',
        items: [
          'Fast SMS Estimates',
          'Licensed & Insured',
          'Upfront Package Rates',
          '5-Star Local Crew',
        ],
      };
    case 'button':
      return {
        id: mkId('el'),
        type,
        label: 'CTA Button',
        content: 'Get Instant Estimate',
        buttonAction: 'scroll_quote',
      };
    case 'form':
      return {
        id: mkId('el'),
        type,
        label: '30-Sec Quote Form',
        content: 'Request Your Free Instant Estimate',
        subtext: 'Drops straight into Pocket Desk Inbox with auto SMS reply.',
      };
    case 'custom_form':
      return {
        id: mkId('el'),
        type,
        label: 'Custom Form',
        content: 'Complete Our Quick Intake Form',
        subtext: 'Tailored fields routed straight into your workspace Inbox.',
      };
    case 'custom_survey':
      return {
        id: mkId('el'),
        type,
        label: 'Custom Survey',
        content: 'Quick 30-Second Customer Survey',
        subtext: 'Collect ratings, qualification details, or post-job feedback.',
      };
    case 'booking':
      return {
        id: mkId('el'),
        type,
        label: 'Live Booking Calendar',
        content: 'Lock In Your Arrival Window Online',
        subtext: 'Live conflict-free slots from your Pocket Desk calendar.',
      };
    case 'services_grid':
      return {
        id: mkId('el'),
        type,
        label: 'Service Menu & Pricing',
        content: 'Packages & Starting Rates',
        subtext: 'Upfront ranges with 1-click estimate request.',
      };
    case 'reviews_grid':
      return {
        id: mkId('el'),
        type,
        label: '5-Star Google Reviews',
        content: 'Verified Local Feedback',
        subtext: 'Pulls real Google reviews synced to your account.',
      };
    case 'faq_list':
      return {
        id: mkId('el'),
        type,
        label: 'Customer FAQs',
        content: 'Common Questions',
        subtext: 'Clear answers before customers even need to call.',
      };
  }
}

export function createPageSection(
  type: PageSectionType,
  tenant: Pick<Tenant, 'name' | 'city' | 'phone' | 'services'>,
  page?: Partial<LandingPageConfig>
): PageSection {
  const businessName = tenant.name || 'Local Service Pro';
  const city = tenant.city || 'Your Area';

  switch (type) {
    case 'hero':
      return {
        id: mkId('sec'),
        type: 'hero',
        title: 'Hero Banner',
        visible: true,
        badge: page?.heroBadge || `Trusted Local Crew · ${city}`,
        headline:
          page?.headline ||
          `${businessName} — Fast Quotes & Booked Jobs in ${city}`,
        subheadline:
          page?.subheadline ||
          `Upfront pricing, 30-second text estimates, and live slot booking across ${city}.`,
        elements: [
          {
            id: mkId('el'),
            type: 'button',
            label: 'Primary CTA',
            content: page?.primaryCtaLabel || 'Get My 30-Second Estimate',
            buttonAction: 'scroll_quote',
          },
          {
            id: mkId('el'),
            type: 'icon_row',
            label: 'Guarantee Strip',
            content: 'Service Guarantees',
            items: [
              page?.guaranteeBadge || 'Upfront Pricing Guarantee',
              'Instant SMS Confirmation',
              'Punctual Local Crew',
            ],
          },
        ],
      };
    case 'trust_highlights':
      return {
        id: mkId('sec'),
        type: 'trust_highlights',
        title: 'Trust Highlights',
        visible: true,
        badge: 'Why Choose Us',
        headline: `Built for Busy Homeowners in ${city}`,
        elements: [
          createPageElement('icon_row', tenant),
        ],
      };
    case 'services':
      return {
        id: mkId('sec'),
        type: 'services',
        title: 'Services & Pricing',
        visible: page?.showPricing ?? true,
        badge: 'Transparent Service Menu',
        headline: 'Packages & Starting Rates',
        elements: [createPageElement('services_grid', tenant)],
      };
    case 'steps':
      return {
        id: mkId('sec'),
        type: 'steps',
        title: 'How It Works (3 Steps)',
        visible: true,
        badge: 'Simple 3-Step Process',
        headline: `How Booking with ${businessName} Works`,
        elements: [],
      };
    case 'quote_form':
      return {
        id: mkId('sec'),
        type: 'quote_form',
        title: '30-Sec Quote Form',
        visible: page?.showQuoteForm ?? true,
        badge: 'Fast Response · Zero Phone Tag',
        headline: 'Get a 30-Second Estimate',
        elements: [createPageElement('form', tenant)],
      };
    case 'custom_form':
      return {
        id: mkId('sec'),
        type: 'custom_form',
        title: 'Custom Intake Form',
        visible: true,
        badge: 'Custom Form',
        headline: `Tell ${businessName} About Your Project`,
        elements: [createPageElement('custom_form', tenant)],
      };
    case 'custom_survey':
      return {
        id: mkId('sec'),
        type: 'custom_survey',
        title: 'Customer Survey',
        visible: true,
        badge: 'Quick Survey',
        headline: 'Share Quick Feedback or Qualify in 30s',
        elements: [createPageElement('custom_survey', tenant)],
      };
    case 'booking':
      return {
        id: mkId('sec'),
        type: 'booking',
        title: 'Online Booking Calendar',
        visible: page?.showBookingEmbed ?? true,
        badge: 'Live Calendar Slots',
        headline: 'Pick Your Open Time Window',
        elements: [createPageElement('booking', tenant)],
      };
    case 'reviews':
      return {
        id: mkId('sec'),
        type: 'reviews',
        title: '5-Star Customer Reviews',
        visible: page?.showReviews ?? true,
        badge: 'Verified Local Feedback',
        headline: 'Recent 5-Star Reviews',
        elements: [createPageElement('reviews_grid', tenant)],
      };
    case 'faq':
      return {
        id: mkId('sec'),
        type: 'faq',
        title: 'Customer FAQs',
        visible: true,
        badge: 'Answers Upfront',
        headline: 'Common Questions',
        elements: [createPageElement('faq_list', tenant)],
      };
    case 'cta_banner':
      return {
        id: mkId('sec'),
        type: 'cta_banner',
        title: 'Bottom CTA Banner',
        visible: true,
        badge: `Serving ${city}`,
        headline: `Ready to Book ${businessName}?`,
        subheadline:
          'Request your quote in 30 seconds or lock an open slot directly on our live calendar.',
        elements: [createPageElement('button', tenant)],
      };
    case 'custom':
    default:
      return {
        id: mkId('sec'),
        type: 'custom',
        title: 'Custom Section',
        visible: true,
        badge: 'Custom Block',
        headline: `${businessName} Highlight`,
        subheadline: `Add any text, checklist, media, or booking button for ${city} customers.`,
        elements: [createPageElement('text', tenant)],
      };
  }
}

export function buildDefaultStepsForPage(
  page: LandingPageConfig,
  tenant: Pick<Tenant, 'name' | 'city' | 'phone' | 'services'>
): SiteBuilderStep[] {
  if (Array.isArray(page.steps) && page.steps.length > 0) {
    return page.steps;
  }

  const mainSections: PageSection[] = [
    createPageSection('hero', tenant, page),
    createPageSection('trust_highlights', tenant, page),
    createPageSection('services', tenant, page),
    createPageSection('steps', tenant, page),
    createPageSection('quote_form', tenant, page),
    createPageSection('booking', tenant, page),
    createPageSection('reviews', tenant, page),
    createPageSection('faq', tenant, page),
    createPageSection('cta_banner', tenant, page),
  ];

  const confirmStepSections: PageSection[] = [
    {
      id: mkId('sec'),
      type: 'custom',
      title: 'Confirmation Header',
      visible: true,
      badge: 'Request Confirmed',
      headline: `Thanks for Reaching Out to ${tenant.name}!`,
      subheadline: `We sent an instant SMS confirmation to your phone. Need an exact arrival slot right now? Pick one below.`,
      elements: [
        createPageElement('list', tenant),
        createPageElement('booking', tenant),
      ],
    },
  ];

  return [
    { id: 'step-main', name: 'Main Service Page', sections: mainSections },
    {
      id: 'step-confirm',
      name: 'Quote & Booking Confirmation',
      sections: confirmStepSections,
    },
  ];
}
