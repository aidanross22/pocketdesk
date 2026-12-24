import {
  AgencySettings,
  AvailabilityRule,
  DayAvailability,
  DayOfWeek,
  FeatureFlagConfig,
  InboundEmailRoute,
  PocketDeskDatabase,
  SalesPipeline,
  SnapshotBlueprint,
  Tenant,
  WorkspaceIntegration,
} from '@/types/pocketdesk';
import {
  APP_DOMAIN,
  DEFAULT_AGENCY_WEBSITE,
  DEFAULT_SUPPORT_EMAIL,
  SITE_DOMAIN,
} from '@/lib/domains';

export function createDefaultWeeklyHours(): Record<DayOfWeek, DayAvailability> {
  return {
    mon: { enabled: true, start: '08:00', end: '18:00' },
    tue: { enabled: true, start: '08:00', end: '18:00' },
    wed: { enabled: true, start: '08:00', end: '18:00' },
    thu: { enabled: true, start: '08:00', end: '18:00' },
    fri: { enabled: true, start: '08:00', end: '17:00' },
    sat: { enabled: true, start: '09:00', end: '14:00' },
    sun: { enabled: false, start: '10:00', end: '14:00' },
  };
}

// Static feature flag catalog — expansion flags default OFF until enabled by the agency
export const INITIAL_FEATURE_FLAGS: FeatureFlagConfig[] = [
  {
    key: 'missed_call_textback',
    name: 'Instant Missed-Call Text-Back',
    description:
      'Auto-texts missed callers in under 5 seconds with AI job qualification.',
    stage: 'GA',
    tierLabel: 'Core — All Plans',
    defaultTiers: ['wedge', 'full_os', 'sandbox'],
    globalEnabled: true,
    audience: 'client',
    category: 'Core Messaging',
  },
  {
    key: 'ai_revenue_showcase',
    name: 'AI Value & Gained Revenue Showcase',
    description:
      'Live ROI ticker, response speed proof, and shareable client value report.',
    stage: 'GA',
    tierLabel: 'Core — All Plans',
    defaultTiers: ['wedge', 'full_os', 'sandbox'],
    globalEnabled: true,
    audience: 'client',
    category: 'Reporting',
  },
  {
    key: 'one_tap_reviews_ai_reply',
    name: '1-Tap 5-Star Reviews & AI Reply',
    description:
      'Post-job review SMS blasts plus Gemini-drafted Google review replies.',
    stage: 'GA',
    tierLabel: 'Core — All Plans',
    defaultTiers: ['wedge', 'full_os', 'sandbox'],
    globalEnabled: true,
    audience: 'client',
    category: 'Reputation',
  },
  {
    key: 'quote_to_cash_text_to_pay',
    name: 'Quote-to-Cash & Text-to-Pay',
    description:
      'Send mobile estimates and collect instant card deposits directly inside chat.',
    stage: 'Beta',
    tierLabel: 'Tier 2 — Full OS',
    defaultTiers: ['full_os', 'sandbox'],
    globalEnabled: false,
    audience: 'client',
    category: 'Payments',
  },
  {
    key: 'database_reactivation',
    name: 'Database Reactivation Blasts',
    description:
      'Turn dormant past customers into booked jobs with seasonal AI SMS offers.',
    stage: 'Lab',
    tierLabel: 'Tier 3 — Lab',
    defaultTiers: ['sandbox'],
    globalEnabled: false,
    audience: 'client',
    category: 'Growth',
  },
  {
    key: 'crew_dispatch_board',
    name: 'Multi-Crew Dispatch Board',
    description:
      'Assign vans, cleaners, or field techs with live ETA tracking and route status.',
    stage: 'Lab',
    tierLabel: 'Tier 3 — Lab',
    defaultTiers: ['sandbox'],
    globalEnabled: false,
    audience: 'client',
    category: 'Operations',
  },
  {
    key: 'ai_voice_receptionist',
    name: 'AI Voice Receptionist',
    description:
      'Natural voice answering fallback that books slots when you are under a hood or sink.',
    stage: 'Lab',
    tierLabel: 'Tier 3 — Lab',
    defaultTiers: ['sandbox'],
    globalEnabled: false,
    audience: 'client',
    category: 'Voice & AI',
  },
  {
    key: 'recurring_maintenance_clubs',
    name: 'Recurring Maintenance Clubs',
    description:
      'Monthly membership plans for repeat detailing washes, cleanings, and tune-ups.',
    stage: 'Lab',
    tierLabel: 'Tier 3 — Lab',
    defaultTiers: ['sandbox'],
    globalEnabled: false,
    audience: 'client',
    category: 'Retention',
  },
  {
    key: 'hq_ai_autopilot_v2',
    name: 'Founder Auto-Pilot v2',
    description:
      'Next-gen agency briefing, automated outreach scoring, and smart reply suggestions inside HQ.',
    stage: 'Beta',
    tierLabel: 'Agency HQ',
    defaultTiers: ['hq'],
    globalEnabled: true,
    audience: 'agency',
    category: 'Agency AI',
    rolloutPct: 100,
    releaseNotes: 'Enables enhanced Co-Pilot briefs and automated follow-up prioritization in HQ.',
  },
  {
    key: 'hq_custom_domain_router',
    name: 'Sub-Account Custom Domain Router',
    description:
      'Launch client landing pages directly on custom client domains with DNS verification guides.',
    stage: 'Beta',
    tierLabel: 'Agency HQ',
    defaultTiers: ['hq'],
    globalEnabled: true,
    audience: 'agency',
    category: 'Domains & Hosting',
    rolloutPct: 100,
    releaseNotes: 'Activates custom domain setup and DNS checks inside Landing Page Studio.',
  },
  {
    key: 'hq_ai_seo_studio',
    name: 'AI SEO & SERP Optimizer',
    description:
      'Auto-generate SEO titles, meta descriptions, keywords, and Open Graph tags for pages and getpocketdesk.ca.',
    stage: 'GA',
    tierLabel: 'Agency HQ',
    defaultTiers: ['hq'],
    globalEnabled: true,
    audience: 'agency',
    category: 'Growth & SEO',
    rolloutPct: 100,
    releaseNotes: 'Adds live SERP preview and one-click AI SEO generation.',
  },
  {
    key: 'hq_dedicated_calendar_sync',
    name: 'Dedicated Appointments Calendar',
    description:
      'Create a separate Pocket Desk Appointments Google Calendar so personal events stay greyed out as Busy.',
    stage: 'GA',
    tierLabel: 'Agency HQ',
    defaultTiers: ['hq'],
    globalEnabled: true,
    audience: 'agency',
    category: 'Scheduling',
    rolloutPct: 100,
    releaseNotes: 'Prevents personal calendar events from counting as booked appointments.',
  },
];

// Reusable vertical blueprint templates (zero fake deployment counts)
export const INITIAL_SNAPSHOTS: SnapshotBlueprint[] = [
  {
    id: 'snap-detailing',
    name: 'Mobile Detailing Snapshot',
    vertical: 'detailing',
    description:
      'Pre-loaded for mobile detailers, ceramic coaters, and interior restoration pros.',
    brandTone: 'Sharp, trustworthy, convenience-first',
    missedCallScript:
      'Hey! Sorry we missed your call at {{business_name}} — we are detailing a vehicle right now. What year/model and service are you looking for? We can get you quoted in 30 seconds!',
    services: [
      {
        id: 'det-1',
        name: 'Full Interior & Exterior Reset',
        priceRange: '$240 – $340',
        defaultPrice: 290,
        durationMins: 90,
        depositAmount: 50,
      },
      {
        id: 'det-2',
        name: '3-Year Ceramic Coating',
        priceRange: '$750 – $1,150',
        defaultPrice: 890,
        durationMins: 90,
        depositAmount: 150,
      },
      {
        id: 'det-3',
        name: 'Express Wash & Pet Hair Removal',
        priceRange: '$140 – $210',
        defaultPrice: 175,
        durationMins: 60,
      },
    ],
    automationDefaults: {
      missed_call_textback: true,
      quote_followup_48h: true,
      appointment_reminder_2h: true,
      auto_review_request: true,
    },
    deployedCount: 0,
  },
  {
    id: 'snap-cleaning',
    name: 'STR & Commercial Cleaning Snapshot',
    vertical: 'cleaning',
    description:
      'Built for Airbnb/STR turnover teams and recurring commercial cleaning crews.',
    brandTone: 'Warm, reliable, checklist-obsessed',
    missedCallScript:
      'Hi! Sorry we missed your call at {{business_name}} — our crew is mid-turnover. Need an Airbnb reset, deep clean, or recurring office clean? Reply with bedrooms/sq ft and your date!',
    services: [
      {
        id: 'cln-1',
        name: 'Same-Day STR Turnover Reset',
        priceRange: '$165 – $260',
        defaultPrice: 210,
        durationMins: 90,
        depositAmount: 50,
      },
      {
        id: 'cln-2',
        name: 'Move-Out Deep Clean',
        priceRange: '$340 – $520',
        defaultPrice: 420,
        durationMins: 90,
        depositAmount: 100,
      },
      {
        id: 'cln-3',
        name: 'Weekly Office Maintenance',
        priceRange: '$280 – $480',
        defaultPrice: 360,
        durationMins: 60,
      },
    ],
    automationDefaults: {
      missed_call_textback: true,
      quote_followup_48h: true,
      appointment_reminder_2h: true,
      auto_review_request: true,
    },
    deployedCount: 0,
  },
  {
    id: 'snap-plumbing',
    name: 'Plumbing & Emergency Trades Snapshot',
    vertical: 'plumbing',
    description:
      'Urgency-tuned missed-call capture for plumbers, HVAC techs, and emergency dispatch.',
    brandTone: 'Fast, reassuring, no-nonsense',
    missedCallScript:
      'Hey! {{business_name}} here — our master tech is on a job site and missed your call. Is this an urgent leak/no-hot-water issue or a quote request? Reply here and we will prioritize you.',
    services: [
      {
        id: 'plm-1',
        name: 'Emergency Leak / Drain Dispatch',
        priceRange: '$195 – $380',
        defaultPrice: 265,
        durationMins: 60,
        depositAmount: 75,
      },
      {
        id: 'plm-2',
        name: 'Hot Water Tank Replacement',
        priceRange: '$1,350 – $1,950',
        defaultPrice: 1650,
        durationMins: 90,
        depositAmount: 250,
      },
      {
        id: 'plm-3',
        name: 'Camera Sewer Inspection',
        priceRange: '$220 – $310',
        defaultPrice: 250,
        durationMins: 60,
      },
    ],
    automationDefaults: {
      missed_call_textback: true,
      quote_followup_48h: true,
      appointment_reminder_2h: true,
      auto_review_request: true,
    },
    deployedCount: 0,
  },
  {
    id: 'snap-landscaping',
    name: 'Landscaping & Seasonal Lawn Snapshot',
    vertical: 'landscaping',
    description:
      'High-ticket yard cleanups, weekly mowing routes, and hardscape estimate capture.',
    brandTone: 'Friendly, dependable, neighborhood-proud',
    missedCallScript:
      'Hi from {{business_name}}! We are out on a property with mowers running and missed your call. Text us your address and what you need done (cleanup, mowing, or sod) for a fast estimate!',
    services: [
      {
        id: 'lnd-1',
        name: 'Full Yard Seasonal Cleanup',
        priceRange: '$320 – $650',
        defaultPrice: 440,
        durationMins: 90,
        depositAmount: 100,
      },
      {
        id: 'lnd-2',
        name: 'Bi-Weekly Turf & Trim Route',
        priceRange: '$160 – $240',
        defaultPrice: 195,
        durationMins: 60,
      },
      {
        id: 'lnd-3',
        name: 'Sod & Mulch Refresh',
        priceRange: '$680 – $1,450',
        defaultPrice: 950,
        durationMins: 90,
        depositAmount: 200,
      },
    ],
    automationDefaults: {
      missed_call_textback: true,
      quote_followup_48h: true,
      appointment_reminder_2h: true,
      auto_review_request: true,
    },
    deployedCount: 0,
  },
];

export const HQ_BOOTSTRAP_TENANT: Tenant = {
  id: 'hq',
  slug: 'hq',
  name: 'Founder HQ',
  ownerFirstName: 'Founder',
  vertical: 'trades',
  city: '',
  phone: '',
  email: '',
  timezone: 'America/Edmonton',
  planTier: 'hq',
  monthlyFee: 0,
  brandTone: 'Direct, founder-to-owner, ROI-focused',
  missedCallScript:
    'Hey! {{owner_first_name}} from {{business_name}} here — caught your missed call. Want to book a quick walkthrough for your business?',
  services: [
    {
      id: 'hq-demo-1',
      name: '15-Min Live System Walkthrough',
      priceRange: '$0 (Free Demo)',
      defaultPrice: 0,
      durationMins: 15,
    },
    {
      id: 'hq-demo-2',
      name: '30-Min Growth & Custom OS Setup',
      priceRange: '$199 – $449/mo',
      defaultPrice: 449,
      durationMins: 30,
    },
  ],
  customValues: {
    business_name: 'Pocket Desk',
    owner_first_name: 'Founder',
    phone: '',
    city: '',
    review_link: '',
    booking_url: '/book/pocket-desk',
  },
  automations: [
    {
      id: 'hq-auto-1',
      key: 'missed_call_textback',
      title: 'Instant Prospect Missed-Call Reply',
      description: 'Replies to inbound founder-line calls with demo booking link.',
      timingLabel: 'Under 5s',
      enabled: true,
      triggeredCount: 0,
    },
    {
      id: 'hq-auto-2',
      key: 'quote_followup_48h',
      title: 'Magic Link 48h Follow-Up',
      description: 'Follows up if a prospect opened their Magic Link without booking.',
      timingLabel: '48h delay',
      enabled: true,
      triggeredCount: 0,
    },
    {
      id: 'hq-auto-3',
      key: 'appointment_reminder_2h',
      title: 'Appointment Reminder 2h Before',
      description: 'Sends crisp reminder with Google Meet / phone link.',
      timingLabel: '2h before',
      enabled: true,
      triggeredCount: 0,
    },
    {
      id: 'hq-auto-4',
      key: 'auto_review_request',
      title: 'Onboarding Check-In & Testimonial Ask',
      description: 'Checks in 14 days after first rescued job.',
      timingLabel: '14d post-launch',
      enabled: true,
      triggeredCount: 0,
    },
  ],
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
};

export function createDefaultAgencySettings(): AgencySettings {
  return {
    setupCompleted: false,
    agencyName: 'Pocket Desk',
    supportEmail: DEFAULT_SUPPORT_EMAIL,
    agencyWebsite: DEFAULT_AGENCY_WEBSITE,
    customDomain: APP_DOMAIN,
    cnameVerified: false,
    logoUrl: '/pocketdesk-logo.png',
    accentTheme: 'violet',
    autoAttachMeetToDemos: true,
    sendOutreachFromGmail: true,
    telephonyMode: 'google_voice_bridge',
    googleVoiceNumber: '',
    autoSyncGoogleVoiceAlerts: false,
    dialerBehavior: 'google_voice_web',
    twilioAccountSid: '',
    twilioAuthTokenMasked: '',
    telnyxApiKeyMasked: '',
    smsMarkupPct: 35,
    aiMarkupPct: 40,
    landingPageAddonFee: 99,
    notifyOnMissedCall: true,
    notifyOnBooking: true,
    notifyOnMagicLinkOpen: true,
    routingTargetEmail: 'direct.aidanross@gmail.com',
  };
}

export function createDefaultWorkspaceIntegration(params: {
  id: string;
  name: string;
  phone: string;
  email?: string;
}): WorkspaceIntegration {
  const isHQ = params.id === 'hq';
  return {
    tenantId: params.id,
    googleCalendar: {
      connected: false,
      mode: 'oauth',
      connectedEmail: params.email || undefined,
      selectedCalendarId: 'primary',
      availableCalendars: ['primary'],
      twoWaySync: false,
      autoGenerateMeet: isHQ ? 'always' : 'virtual_only',
      busyWindows: [],
    },
    gmail: {
      connected: false,
      mode: 'oauth',
      connectedEmail: params.email || undefined,
      fromName: params.name,
      signature: isHQ
        ? `Best,\n${params.name}\nBook a walkthrough: /book/pocket-desk`
        : `Thanks,\n${params.name}${params.phone ? `\n${params.phone}` : ''}`,
      sendBookingAndEstimateEmails: true,
    },
    telephony: {
      mode: 'google_voice_bridge',
      googleVoiceNumber: params.phone,
      dedicatedNumber: params.phone,
      dialerBehavior: 'google_voice_web',
      ringTimeoutSecs: 20,
      quietHoursEnabled: true,
      quietHoursStart: '21:00',
      quietHoursEnd: '07:30',
      autoSyncGoogleVoiceAlerts: false,
      notifyMissedCall: true,
      notifyNewBooking: true,
      notifyPaidInvoice: true,
    },
  };
}

export function createEmptyProductionDatabase(): PocketDeskDatabase {
  const defaultHours = createDefaultWeeklyHours();
  const availabilityRules: AvailabilityRule[] = [
    {
      tenantId: 'hq',
      timezone: 'America/Edmonton',
      slotDurationMins: 30,
      bufferMins: 15,
      weeklyHours: defaultHours,
    },
  ];

  return {
    schemaVersion: 2,
    tenants: [HQ_BOOTSTRAP_TENANT],
    featureFlags: INITIAL_FEATURE_FLAGS,
    snapshots: INITIAL_SNAPSHOTS,
    hqCampaigns: [],
    conversations: [],
    messages: [],
    notifications: [],
    tasks: [],
    availabilityRules,
    appointments: [],
    estimates: [],
    reactivationContacts: [],
    crewMembers: [],
    maintenanceClubs: [],
    googleReviews: [],
    textSnippets: [],
    agencySettings: createDefaultAgencySettings(),
    workspaceIntegrations: [
      createDefaultWorkspaceIntegration({
        id: 'hq',
        name: 'Pocket Desk',
        phone: '',
      }),
    ],
    callLogs: [],
    teamMembers: [],
    landingPages: [],
    contacts: [],
    workflows: [],
    socialAccounts: [],
    socialPosts: [],
    antigravityAgents: [],
    executionLogs: [],
    customForms: [],
    customSurveys: [],
    formSurveySubmissions: [],
    paymentGateways: [],
    saasCharges: [],
    inboundEmailRoutes: createDefaultInboundEmailRoutes(),
    salesPipelines: createDefaultSalesPipelines('hq'),
    pipelineDeals: [],
  };
}

export function createDefaultInboundEmailRoutes(
  forwardToEmail = 'direct.aidanross@gmail.com'
): InboundEmailRoute[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'er-hq-support',
      tenantId: 'hq',
      address: `support@${SITE_DOMAIN}`,
      department: 'support',
      label: 'Support',
      enabled: true,
      autoCreateContact: true,
      defaultTags: ['Support', 'Email'],
      forwardToEmail,
      priority: 'high',
      receivedCount: 0,
      createdAt: now,
    },
    {
      id: 'er-hq-sales',
      tenantId: 'hq',
      address: `sales@${SITE_DOMAIN}`,
      department: 'sales',
      label: 'Sales',
      enabled: true,
      autoCreateContact: true,
      defaultTags: ['Sales', 'Email'],
      forwardToEmail,
      priority: 'normal',
      receivedCount: 0,
      createdAt: now,
    },
    {
      id: 'er-hq-hello',
      tenantId: 'hq',
      address: `hello@${SITE_DOMAIN}`,
      department: 'general',
      label: 'General Inquiries',
      enabled: true,
      autoCreateContact: true,
      defaultTags: ['General', 'Email'],
      forwardToEmail,
      priority: 'normal',
      receivedCount: 0,
      createdAt: now,
    },
    {
      id: 'er-hq-billing',
      tenantId: 'hq',
      address: `billing@${SITE_DOMAIN}`,
      department: 'billing',
      label: 'Billing',
      enabled: true,
      autoCreateContact: true,
      defaultTags: ['Billing', 'Email'],
      forwardToEmail,
      priority: 'normal',
      receivedCount: 0,
      createdAt: now,
    },
  ];
}

export function createDefaultSalesPipelines(tenantId = 'hq'): SalesPipeline[] {
  const now = new Date().toISOString();
  return [
    {
      id: `pipe-${tenantId}-saas`,
      tenantId,
      name: 'Agency SaaS Sales',
      description: 'Core outbound & inbound deals converting local trade owners into Pocket Desk subscribers.',
      currency: 'CAD',
      isDefault: true,
      stages: [
        { id: 'stg-new', name: 'New Prospect', probability: 10, color: 'slate' },
        { id: 'stg-outreach', name: 'Outreach Sent', probability: 25, color: 'sky' },
        { id: 'stg-demo', name: 'Demo Booked', probability: 50, color: 'blue' },
        { id: 'stg-proposal', name: 'Trial / Proposal', probability: 75, color: 'amber' },
        { id: 'stg-won', name: 'Closed Won', probability: 100, color: 'emerald', isWonStage: true },
        { id: 'stg-lost', name: 'Closed Lost', probability: 0, color: 'rose', isLostStage: true },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `pipe-${tenantId}-partnerships`,
      tenantId,
      name: 'Partnerships & Expansion',
      description: 'High-ticket multi-location retainers, referrals, and channel partner deals.',
      currency: 'CAD',
      stages: [
        { id: 'stg-p-id', name: 'Identified', probability: 15, color: 'slate' },
        { id: 'stg-p-disc', name: 'Discovery Call', probability: 35, color: 'sky' },
        { id: 'stg-p-pilot', name: 'Pilot Active', probability: 65, color: 'blue' },
        { id: 'stg-p-review', name: 'Contract Review', probability: 85, color: 'amber' },
        { id: 'stg-p-won', name: 'Signed', probability: 100, color: 'emerald', isWonStage: true },
        { id: 'stg-p-lost', name: 'Archived / Lost', probability: 0, color: 'rose', isLostStage: true },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}
