export type BusinessVertical =
  | 'detailing'
  | 'cleaning'
  | 'plumbing'
  | 'landscaping'
  | 'trades';

export type PlanTier = 'wedge' | 'full_os' | 'sandbox' | 'hq';

export type FeatureFlagKey =
  | 'missed_call_textback'
  | 'ai_revenue_showcase'
  | 'one_tap_reviews_ai_reply'
  | 'quote_to_cash_text_to_pay'
  | 'database_reactivation'
  | 'crew_dispatch_board'
  | 'ai_voice_receptionist'
  | 'recurring_maintenance_clubs'
  | 'hq_ai_autopilot_v2'
  | 'hq_custom_domain_router'
  | 'hq_ai_seo_studio'
  | 'hq_dedicated_calendar_sync'
  | (string & {});

export type FeatureStage = 'GA' | 'Beta' | 'Lab';

export interface FeatureFlagConfig {
  key: FeatureFlagKey;
  name: string;
  description: string;
  stage: FeatureStage;
  tierLabel: string;
  defaultTiers: PlanTier[];
  globalEnabled: boolean;
  audience?: 'client' | 'agency' | 'both';
  category?: string;
  rolloutPct?: number;
  releaseNotes?: string;
  updatedAt?: string;
  isCustom?: boolean;
}

export interface ServiceOffering {
  id: string;
  name: string;
  priceRange: string;
  defaultPrice: number;
  durationMins: number;
  depositAmount?: number;
  depositRequired?: boolean;
  depositPct?: number;
}

export interface CustomValues {
  business_name: string;
  owner_first_name: string;
  phone: string;
  city: string;
  review_link: string;
  booking_url: string;
  [key: string]: string;
}

export interface AutomationToggle {
  id: string;
  key:
    | 'missed_call_textback'
    | 'quote_followup_48h'
    | 'appointment_reminder_2h'
    | 'auto_review_request';
  title: string;
  description: string;
  timingLabel: string;
  enabled: boolean;
  triggeredCount: number;
}

export interface TenantStats {
  monthlyGainedRevenue: number;
  missedCallsCaught: number;
  avgResponseSeconds: number;
  bookedJobsCount: number;
  fiveStarReviewsCount: number;
  smsUsageCost: number;
  aiUsageCost: number;
  rebillingMarkup: number;
}

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  ownerFirstName?: string;
  email?: string;
  timezone?: string;
  vertical: BusinessVertical;
  city: string;
  phone: string;
  planTier: PlanTier;
  monthlyFee: number;
  landingPageAddon?: boolean;
  landingPageFee?: number;
  customDomain?: string;
  customDomainVerified?: boolean;
  isSandbox?: boolean;
  isMagicConfig?: boolean;
  accessToken?: string;
  brandTone: string;
  missedCallScript: string;
  services: ServiceOffering[];
  customValues: CustomValues;
  automations: AutomationToggle[];
  featureOverrides: Partial<Record<FeatureFlagKey, boolean>>;
  stats: TenantStats;
  createdAt: string;
}

export type MessageSender = 'inbound' | 'ai' | 'owner' | 'system';

export type MessageChannel = 'SMS' | 'Email' | 'Internal Note';

export type SystemEventType =
  | 'missed_call'
  | 'magic_link_opened'
  | 'appointment_confirmed'
  | 'payment_link_sent'
  | 'estimate_sent'
  | 'estimate_approved'
  | 'job_booked'
  | 'on_my_way'
  | 'private_feedback'
  | 'spam_blocked'
  | 'call_logged'
  | 'email_sent'
  | 'google_voice_synced';

export type MessageDeliveryState = 'queued' | 'sent' | 'delivered' | 'read';

export type ConversationSentiment =
  | 'Warm'
  | 'Urgent'
  | 'Price Sensitive'
  | 'Ready to Book'
  | 'Cold';

export interface ContactFact {
  id: string;
  label: string;
  value: string;
}

export interface Message {
  id: string;
  tenantId: string;
  conversationId: string;
  sender: MessageSender;
  body: string;
  timestamp: string;
  systemType?: SystemEventType;
  channel?: MessageChannel;
  subject?: string;
  emailFrom?: string;
  emailTo?: string;
  externalMessageId?: string;
  deliveryStatus?: string;
  deliveryState?: MessageDeliveryState;
  scheduledFor?: string;
  meetLink?: string;
  imageUrl?: string;
  translatedText?: string;
  originalLanguage?: string;
  recordingUrl?: string;
  durationSecs?: number;
  transcriptSummary?: string;
  actionItems?: string[];
  quotedMessageId?: string;
  estimateId?: string;
  mentions?: string[];
  reactions?: string[];
  pinned?: boolean;
  editedAt?: string;
}

export type InboundEmailDepartment =
  | 'support'
  | 'sales'
  | 'billing'
  | 'general';

export interface InboundEmailRoute {
  id: string;
  tenantId: string;
  address: string;
  department: InboundEmailDepartment;
  label: string;
  enabled: boolean;
  autoCreateContact: boolean;
  autoAssignTo?: string;
  defaultTags: string[];
  forwardToEmail?: string;
  priority: 'normal' | 'high' | 'urgent';
  receivedCount: number;
  lastReceivedAt?: string;
  createdAt: string;
}

export type ClientConversationStatus =
  | 'needs_owner'
  | 'ai_handling'
  | 'estimate_sent'
  | 'booked';

export type HQProspectStage =
  | 'needs_reply'
  | 'magic_link_sent'
  | 'demo_booked'
  | 'closed_won';

export interface ProspectAudit {
  businessName: string;
  vertical: BusinessVertical;
  city: string;
  googleReviewsCount: number;
  googleRating: number;
  estimatedMissedCallsPerWeek: number;
  responseGapSummary: string;
  reviewGapSummary: string;
  magicConfigUrl: string;
  stage: HQProspectStage;
  promotedTenantId?: string;
}

export interface ThreadAiBrief {
  summary: string;
  sentiment: ConversationSentiment;
  nextBestActionLabel: string;
  nextBestActionType:
    | 'prefill_followup'
    | 'drop_deposit'
    | 'offer_slot'
    | 'send_portal'
    | 'mark_booked';
  suggestedDraft?: string;
  generatedAt: string;
  isFallback?: boolean;
}

export interface Conversation {
  id: string;
  tenantId: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  channel: 'SMS' | 'Web' | 'DM' | 'Email';
  status: ClientConversationStatus;
  aiAutopilot: boolean;
  assignedTo?: string;
  assignedAgentId?: string;
  priority?: 'normal' | 'high' | 'urgent';
  requestedService: string;
  estimatedValue: number;
  bookedRevenue?: number;
  unreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
  prospectAudit?: ProspectAudit;
  resolved?: boolean;
  resolvedAt?: string;
  snoozedUntil?: string;
  pinned?: boolean;
  starred?: boolean;
  muted?: boolean;
  isSpam?: boolean;
  blocked?: boolean;
  aiSummary?: string;
  sentiment?: ConversationSentiment;
  aiBrief?: ThreadAiBrief;
  extractedFacts?: ContactFact[];
  enrolledWorkflowIds?: string[];
}

export type NotificationCategory = 'reply' | 'booking' | 'alert';

export interface NotificationItem {
  id: string;
  tenantId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  targetView?: WorkspaceView;
  targetId?: string;
}

export type TaskGroup = 'due_today' | 'upcoming' | 'completed';

export interface TaskItem {
  id: string;
  tenantId: string;
  title: string;
  group: TaskGroup;
  priority: 'high' | 'medium' | 'low';
  dueTime: string;
  contactName?: string;
  conversationId?: string;
  completed: boolean;
}

export type DayOfWeek =
  | 'mon'
  | 'tue'
  | 'wed'
  | 'thu'
  | 'fri'
  | 'sat'
  | 'sun';

export interface DayAvailability {
  enabled: boolean;
  start: string;
  end: string;
}

export type OutOfAreaBehavior = 'block' | 'travel_fee' | 'waitlist';

export interface AvailabilityRule {
  tenantId: string;
  timezone: string;
  slotDurationMins: 15 | 30 | 60 | 90;
  bufferMins: 0 | 15 | 30;
  weeklyHours: Record<DayOfWeek, DayAvailability>;
  lookBusyEnabled?: boolean;
  lookBusyVisiblePct?: number;
  serviceAreaPrefixes?: string[];
  outOfAreaBehavior?: OutOfAreaBehavior;
  travelFeeAmount?: number;
  clusterModeEnabled?: boolean;
  rescheduleWindowHours?: number;
}

export type AppointmentStatus =
  | 'confirmed'
  | 'pending'
  | 'on_my_way'
  | 'in_progress'
  | 'completed'
  | 'no_show'
  | 'cancelled';

export interface AppointmentPrepItem {
  id: string;
  text: string;
  done: boolean;
}

export interface JobReviewFeedback {
  rating: number;
  comment: string;
  createdAt: string;
  privateShield: boolean;
  publishedToSite?: boolean;
}

export interface Appointment {
  id: string;
  tenantId: string;
  title: string;
  serviceId: string;
  serviceName: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  price: number;
  depositPaid?: number;
  location?: string;
  postalCode?: string;
  isOutdoor?: boolean;
  notes?: string;
  conversationId?: string;
  portalToken?: string;
  techName?: string;
  etaMins?: number;
  beforePhotos?: string[];
  afterPhotos?: string[];
  reviewFeedback?: JobReviewFeedback;
  meetLink?: string;
  googleEventId?: string;
  gmailConfirmationSent?: boolean;
  prepChecklist?: AppointmentPrepItem[];
  prepNotes?: string;
  prepBrief?: string;
}

export interface SnapshotBlueprint {
  id: string;
  name: string;
  vertical: BusinessVertical;
  description: string;
  brandTone: string;
  missedCallScript: string;
  services: ServiceOffering[];
  automationDefaults: Record<AutomationToggle['key'], boolean>;
  deployedCount: number;
}

export type CampaignChannel =
  | 'Cold Outreach'
  | 'Short-Form Video'
  | 'Local Partnerships'
  | 'Paid Ads'
  | 'Referrals';

export interface HQCampaign {
  id: string;
  name: string;
  channel: CampaignChannel;
  spend: number;
  leads: number;
  demosBooked: number;
  clientsClosed: number;
  ltvPerClient: number;
  status: 'active' | 'paused';
}

export interface EstimateLineItem {
  id: string;
  description: string;
  qty: number;
  unitPrice: number;
}

export interface EstimateTier {
  id: string;
  name: 'Good' | 'Better' | 'Best' | string;
  badge?: string;
  description: string;
  lineItems: EstimateLineItem[];
  total: number;
  recommended?: boolean;
}

export interface EstimateInvoice {
  id: string;
  tenantId: string;
  conversationId: string;
  customerName: string;
  serviceName: string;
  amount: number;
  status: 'draft' | 'sent' | 'approved' | 'paid';
  createdAt: string;
  paidAt?: string;
  lineItems?: EstimateLineItem[];
  tiers?: EstimateTier[];
  selectedTierId?: string;
  approvedByName?: string;
  approvedAt?: string;
  portalToken?: string;
  isDeposit?: boolean;
  depositPct?: number;
  paymentLink?: string;
  appointmentId?: string;
  photoQuoteSummary?: string;
}

export interface ReactivationContact {
  id: string;
  tenantId: string;
  name: string;
  phone: string;
  lastService: string;
  monthsAgo: number;
  estimatedValue: number;
  status: 'idle' | 'messaged' | 'rebooked';
}

export interface CrewMember {
  id: string;
  tenantId: string;
  name: string;
  role: string;
  vehicle: string;
  status: 'on_job' | 'en_route' | 'available';
  assignedJob: string;
  eta: string;
}

export interface MaintenanceClubMember {
  id: string;
  tenantId: string;
  customerName: string;
  planName: string;
  monthlyPrice: number;
  nextVisitDate: string;
  status: 'active' | 'paused';
}

export interface GoogleReview {
  id: string;
  tenantId: string;
  authorName: string;
  rating: number;
  comment: string;
  date: string;
  aiReplyDraft?: string;
  replied: boolean;
  publishedToSite?: boolean;
}

export interface TextSnippet {
  id: string;
  tenantId: string;
  shortcut: string;
  title: string;
  body: string;
}

export interface ZeroOnboardingConfig {
  businessName: string;
  vertical: BusinessVertical;
  city: string;
  phone: string;
  brandTone: string;
  topServices: {
    name: string;
    priceRange: string;
    defaultPrice: number;
    durationMins: number;
  }[];
  customMissedCallScript: string;
  sampleJobRequests: {
    contactName: string;
    contactPhone: string;
    service: string;
    estimatedValue: number;
    inboundMessage: string;
  }[];
  groundedSources?: { title: string; url: string }[];
}

export type WorkspaceView =
  | 'command_center'
  | 'assistant'
  | 'analytics'
  | 'inbox'
  | 'contacts'
  | 'pipelines'
  | 'calendar'
  | 'booking_hub'
  | 'landing_page'
  | 'automations'
  | 'quote_form'
  | 'jobs_reviews'
  | 'quote_to_cash'
  | 'reactivation'
  | 'crew_dispatch'
  | 'voice_receptionist'
  | 'maintenance_clubs'
  | 'snapshots'
  | 'marketing_hub'
  | 'feature_lab'
  | 'saas_rebilling'
  | 'settings';

export type ContactSource =
  | 'manual'
  | 'csv_import'
  | 'inbox'
  | 'booking'
  | 'website'
  | 'google_voice';

export interface ContactCustomProperty {
  id: string;
  label: string;
  value: string;
}

export interface ContactDocument {
  id: string;
  name: string;
  kind: 'estimate' | 'contract' | 'photo' | 'link' | 'note_doc';
  url?: string;
  content?: string;
  uploadedAt: string;
}

export interface ContactActivityNote {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}

export type ContactKind = 'lead' | 'regular';

export interface ContactRecord {
  id: string;
  tenantId: string;
  name: string;
  phone: string;
  email?: string;
  contactType?: ContactKind;
  companyOrCity?: string;
  address?: string;
  assignedTo?: string;
  statusLabel?: string;
  customProperties?: ContactCustomProperty[];
  documents?: ContactDocument[];
  activityNotes?: ContactActivityNote[];
  tags: string[];
  notes?: string;
  source: ContactSource;
  createdAt: string;
  importedAt?: string;
  conversationId?: string;
}

export type LandingPageTheme =
  | 'obsidian_violet'
  | 'emerald_trade'
  | 'amber_craft'
  | 'crisp_light';

export type LandingPageGoal =
  | 'instant_quote'
  | 'direct_booking'
  | 'missed_call_callback';

export interface LandingPageHighlight {
  id: string;
  title: string;
  detail: string;
}

export interface LandingPageStep {
  id: string;
  stepNumber: string;
  title: string;
  description: string;
}

export interface LandingPageFaq {
  id: string;
  question: string;
  answer: string;
}

export type PageElementType =
  | 'headline'
  | 'text'
  | 'image'
  | 'video'
  | 'list'
  | 'icon_row'
  | 'button'
  | 'form'
  | 'custom_form'
  | 'custom_survey'
  | 'booking'
  | 'services_grid'
  | 'reviews_grid'
  | 'faq_list';

export interface PageElement {
  id: string;
  type: PageElementType;
  label?: string;
  content: string;
  subtext?: string;
  mediaUrl?: string;
  items?: string[];
  buttonAction?: 'scroll_quote' | 'scroll_booking' | 'tel_call' | 'external_url';
  buttonUrl?: string;
  align?: 'left' | 'center';
  formId?: string;
  surveyId?: string;
}

export type PageSectionType =
  | 'hero'
  | 'trust_highlights'
  | 'services'
  | 'steps'
  | 'quote_form'
  | 'custom_form'
  | 'custom_survey'
  | 'booking'
  | 'reviews'
  | 'faq'
  | 'cta_banner'
  | 'custom';

export interface PageSection {
  id: string;
  type: PageSectionType;
  title: string;
  visible: boolean;
  badge?: string;
  headline?: string;
  subheadline?: string;
  elements: PageElement[];
}

export interface SiteBuilderStep {
  id: string;
  name: string;
  sections: PageSection[];
}

export interface LandingPageConfig {
  id: string;
  tenantId: string;
  published: boolean;
  theme: LandingPageTheme;
  primaryGoal: LandingPageGoal;
  heroBadge: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  serviceAreaText: string;
  guaranteeBadge: string;
  highlights: LandingPageHighlight[];
  processSteps: LandingPageStep[];
  faqs: LandingPageFaq[];
  showPricing: boolean;
  showReviews: boolean;
  showBookingEmbed: boolean;
  showQuoteForm: boolean;
  seoTitle: string;
  seoDescription: string;
  seoKeywords?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImageUrl?: string;
  canonicalUrl?: string;
  noIndex?: boolean;
  customDomain?: string;
  customDomainVerified?: boolean;
  customDomainStatus?: 'unconfigured' | 'pending_dns' | 'verified';
  pageViews: number;
  quoteSubmissions: number;
  updatedAt: string;
  steps?: SiteBuilderStep[];
  activeStepId?: string;
  aiModelUsed?: string;
  lastAiPrompt?: string;
  attachedFormIds?: string[];
  attachedSurveyIds?: string[];
}

export interface MarketingSiteOverrides {
  announcementBadge?: string;
  heroHeadlineLine1?: string;
  heroHeadlineLine2?: string;
  heroSubticker?: string;
  primaryCtaLabel?: string;
  secondaryCtaLabel?: string;
  closingHeadline?: string;
  closingCtaLabel?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  ogTitle?: string;
  ogDescription?: string;
  starterPriceMonthly?: number;
  growthPriceMonthly?: number;
  landingAddonPriceMonthly?: number;
  updatedAt?: string;
}

export type RolePermissionKey =
  | 'manage_sub_accounts'
  | 'manage_billing'
  | 'manage_settings'
  | 'manage_staff'
  | 'manage_feature_labs'
  | 'manage_outreach'
  | 'manage_contacts'
  | 'delete_contacts'
  | 'manage_calendar'
  | 'manage_landing_pages'
  | 'manage_automations'
  | 'manage_agents'
  | 'view_execution_logs'
  | 'danger_reset';

export type TelephonyMode = 'google_voice_bridge' | 'automated_voip';
export type GoogleVoiceDialerBehavior =
  | 'google_voice_web'
  | 'native_links'
  | 'webrtc_simulator';
export type MeetGenerationRule = 'always' | 'virtual_only' | 'off';
export type TeamMemberRole =
  | 'Super Admin'
  | 'Sales Rep'
  | 'Support'
  | 'AI Ops Engineer'
  | 'Marketing Lead'
  | 'Account Manager'
  | 'AI Agent Seat'
  | 'Owner'
  | 'Crew Lead'
  | 'Tech';

export interface WorkspaceTeamMember {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: TeamMemberRole;
  status: 'active' | 'invited' | 'suspended';
  title?: string;
  department?: string;
  phone?: string;
  bio?: string;
  skills?: string[];
  avatarColor?: string;
  avatarUrl?: string;
  assignedTenantIds?: string[];
  hourlyRate?: number;
  availabilityNote?: string;
  memberType?: 'human' | 'ai_seat';
  attachedAgentId?: string;
  permissions?: Partial<Record<RolePermissionKey, boolean>>;
  invitedAt?: string;
  lastActiveAt?: string;
}

export interface AgencySettings {
  setupCompleted?: boolean;
  agencyName: string;
  legalEntityName?: string;
  taxId?: string;
  businessPhone?: string;
  businessAddress?: string;
  businessCity?: string;
  businessRegion?: string;
  businessPostalCode?: string;
  timezone?: string;
  currency?: string;
  privacyUrl?: string;
  termsUrl?: string;
  socialInstagram?: string;
  socialFacebook?: string;
  socialLinkedin?: string;
  supportEmail: string;
  agencyWebsite: string;
  customDomain: string;
  cnameVerified: boolean;
  logoUrl: string;
  accentTheme: 'violet' | 'emerald' | 'indigo';
  // Founder / personal profile
  founderName?: string;
  founderTitle?: string;
  founderEmail?: string;
  founderPhone?: string;
  founderAvatarUrl?: string;
  founderSignature?: string;
  // Google Workspace & Outreach
  autoAttachMeetToDemos: boolean;
  sendOutreachFromGmail: boolean;
  // Email Integration settings
  emailProvider?: 'resend' | 'gmail_oauth' | 'smtp';
  defaultFromAddress?: string;
  defaultFromName?: string;
  emailSignature?: string;
  sendBookingAndEstimateEmails?: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpUsername?: string;
  unsubscribeFooter?: string;
  // Phone & Telephony settings
  telephonyMode: TelephonyMode;
  googleVoiceNumber: string;
  dedicatedNumber?: string;
  autoSyncGoogleVoiceAlerts: boolean;
  dialerBehavior: GoogleVoiceDialerBehavior;
  ringTimeoutSecs?: 15 | 20 | 30;
  quietHoursEnabled?: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  spamGuardEnabled?: boolean;
  callRecordingEnabled?: boolean;
  transcriptionEnabled?: boolean;
  a2pStatus?: 'not_started' | 'pending' | 'verified';
  twilioAccountSid: string;
  twilioAuthTokenMasked: string;
  telnyxApiKeyMasked: string;
  smsMarkupPct: number;
  aiMarkupPct: number;
  landingPageAddonFee?: number;
  notifyOnMissedCall: boolean;
  notifyOnBooking: boolean;
  notifyOnMagicLinkOpen: boolean;
  notifyPaidInvoiceSms?: boolean;
  routingTargetEmail: string;
  autoSendRoiDigest?: boolean;
  roiDigestFrequency?: 'weekly' | 'monthly';
}

export interface GoogleCalendarBusyWindow {
  start: string;
  end: string;
  summary?: string;
  sourceCalendarId?: string;
  calendarLabel?: string;
}

export interface GoogleCalendarOption {
  id: string;
  label: string;
  primary?: boolean;
}

export interface GoogleCalendarIntegration {
  connected: boolean;
  mode: 'oauth' | 'demo';
  connectedEmail?: string;
  selectedCalendarId: string;
  availableCalendars: string[];
  calendarOptions?: GoogleCalendarOption[];
  busyCalendarIds?: string[];
  dedicatedCalendarId?: string;
  twoWaySync: boolean;
  autoGenerateMeet: MeetGenerationRule;
  busyWindows: GoogleCalendarBusyWindow[];
  lastSyncedAt?: string;
}

export interface GmailIntegration {
  connected: boolean;
  mode: 'oauth' | 'demo';
  connectedEmail?: string;
  fromName: string;
  signature: string;
  sendBookingAndEstimateEmails: boolean;
  lastSyncedAt?: string;
}

export interface TelephonyIntegration {
  mode: TelephonyMode;
  googleVoiceNumber: string;
  dedicatedNumber?: string;
  dialerBehavior: GoogleVoiceDialerBehavior;
  ringTimeoutSecs: 15 | 20 | 30;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  autoSyncGoogleVoiceAlerts: boolean;
  spamGuardEnabled?: boolean;
  notifyMissedCall: boolean;
  notifyNewBooking: boolean;
  notifyPaidInvoice: boolean;
  lastVoiceSyncAt?: string;
}

export interface WorkspaceIntegration {
  tenantId: string;
  googleCalendar: GoogleCalendarIntegration;
  gmail: GmailIntegration;
  telephony: TelephonyIntegration;
}

export interface CallLog {
  id: string;
  tenantId: string;
  conversationId?: string;
  contactName: string;
  direction: 'inbound' | 'outbound';
  fromNumber: string;
  toNumber: string;
  durationSecs: number;
  outcome: 'connected' | 'missed' | 'voicemail' | 'handoff';
  notes: string;
  provider: 'google_voice' | 'twilio' | 'webrtc_sim';
  createdAt: string;
}

export interface DailyBriefingResult {
  summary: string;
  actions: {
    id: string;
    title: string;
    detail: string;
    ctaLabel: string;
    targetView: WorkspaceView;
    targetId?: string;
    urgency: 'high' | 'medium' | 'low';
  }[];
  generatedAt: string;
}

export interface CaseStudyResult {
  socialPost: string;
  outreachHook: string;
  adAngle: string;
}

export type WorkflowNodeCategory = 'triggers' | 'core' | 'logic' | 'actions';

export type WorkflowNodeType =
  | 'trigger'
  | 'ai_agent'
  | 'end'
  | 'note'
  | 'if_else'
  | 'wait'
  | 'approval'
  | 'send_sms'
  | 'send_email'
  | 'assign_tag'
  | 'create_task'
  | 'webhook';

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  category: WorkflowNodeCategory;
  label: string;
  subtitle?: string;
  x: number;
  y: number;
  config: {
    triggerEvent?:
      | 'missed_call'
      | 'quote_submitted'
      | 'appointment_booked'
      | 'tag_added'
      | 'manual';
    promptOrMessage?: string;
    subject?: string;
    waitAmount?: number;
    waitUnit?: 'seconds' | 'minutes' | 'hours' | 'days';
    branches?: string[];
    tagName?: string;
    taskTitle?: string;
    webhookUrl?: string;
    noteText?: string;
  };
}

export interface WorkflowEdge {
  id: string;
  sourceId: string;
  sourceBranch?: string;
  targetId: string;
}

export interface AutomationWorkflow {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  status: 'draft' | 'published';
  source: 'blank' | 'template' | 'ai_prompt';
  aiPrompt?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  runCount: number;
  lastRunAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type SocialPlatform =
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'tiktok'
  | 'youtube_shorts'
  | 'x'
  | 'google_business';

export type SocialPostStatus =
  | 'draft'
  | 'needs_approval'
  | 'scheduled'
  | 'published';

export interface SocialAccount {
  id: string;
  tenantId: string;
  platform: SocialPlatform;
  handle: string;
  displayName: string;
  profileUrl?: string;
  webhookUrl?: string;
  status: 'connected' | 'paused';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocialPostMetrics {
  impressions: number;
  likes: number;
  comments: number;
  clicks: number;
}

export interface SocialPost {
  id: string;
  tenantId: string;
  title?: string;
  caption: string;
  hashtags: string[];
  platforms: SocialPlatform[];
  status: SocialPostStatus;
  scheduledFor?: string;
  publishedAt?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video' | 'carousel' | 'text';
  mediaLabel?: string;
  aiTopic?: string;
  campaignId?: string;
  metrics: SocialPostMetrics;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedSocialDraft {
  title: string;
  caption: string;
  hashtags: string[];
  shotIdea: string;
  bestPostingWindow: string;
  ctaLabel: string;
  aiModelUsed?: string;
}

export type AntigravityAgentRole =
  | 'Missed-Call Qualifier'
  | 'Outreach Closer'
  | 'Review Concierge'
  | 'Dispatch Coordinator'
  | 'Website & Form Router'
  | 'Custom Agent';

export interface AntigravityAgent {
  id: string;
  tenantId: string;
  name: string;
  roleType: AntigravityAgentRole;
  model: 'gemini-2.5-flash' | 'gemini-2.5-pro' | 'antigravity-agent';
  antigravitySkill: string;
  endpointUrl?: string;
  systemPrompt: string;
  toolsEnabled: string[];
  temperature: number;
  autoPilot: boolean;
  status: 'active' | 'paused';
  attachedMemberId?: string;
  runCount: number;
  lastRunAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ExecutionLogCategory =
  | 'ai_agent'
  | 'workflow'
  | 'automation'
  | 'webhook'
  | 'messaging'
  | 'billing'
  | 'landing_page'
  | 'system';

export interface ExecutionLog {
  id: string;
  tenantId: string;
  category: ExecutionLogCategory;
  action: string;
  actor: string;
  agentId?: string;
  status: 'success' | 'warning' | 'error';
  durationMs?: number;
  summary: string;
  payloadJson?: string;
  timestamp: string;
}

export type CustomFormFieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'number'
  | 'date'
  | 'textarea'
  | 'select'
  | 'checkbox';

export interface CustomFormField {
  id: string;
  label: string;
  type: CustomFormFieldType;
  placeholder?: string;
  required: boolean;
  options?: string[];
}

export interface CustomFormDef {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  submitLabel: string;
  successMessage: string;
  routeToInbox: boolean;
  fields: CustomFormField[];
  submissionCount: number;
  createdAt: string;
  updatedAt: string;
}

export type CustomSurveyQuestionType =
  | 'rating_5'
  | 'nps_10'
  | 'multiple_choice'
  | 'yes_no'
  | 'short_text'
  | 'long_text';

export interface CustomSurveyQuestion {
  id: string;
  prompt: string;
  type: CustomSurveyQuestionType;
  required: boolean;
  options?: string[];
}

export interface CustomSurveyDef {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  displayMode: 'single_page' | 'step_by_step';
  submitLabel: string;
  thankYouMessage: string;
  questions: CustomSurveyQuestion[];
  responseCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FormSurveySubmission {
  id: string;
  tenantId: string;
  kind: 'form' | 'survey';
  itemId: string;
  itemName: string;
  respondentName?: string;
  respondentContact?: string;
  answers: Record<string, string>;
  scoreSummary?: string;
  conversationId?: string;
  submittedAt: string;
}

export type PaymentProviderType =
  | 'stripe'
  | 'square'
  | 'paypal'
  | 'interac_etransfer'
  | 'ach_wire'
  | 'custom_link';

export interface PaymentGatewayConfig {
  id: string;
  provider: PaymentProviderType;
  label: string;
  accountIdentifier: string;
  checkoutBaseUrl?: string;
  instructions?: string;
  feePct: number;
  isDefault: boolean;
  status: 'connected' | 'paused';
  supportsRecurring: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaaSRebillingCharge {
  id: string;
  tenantId: string;
  tenantName: string;
  amount: number;
  description: string;
  gatewayId: string;
  gatewayLabel: string;
  checkoutUrl: string;
  status: 'pending_link' | 'paid';
  createdAt: string;
}

export type PipelineStageColor =
  | 'sky'
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'slate';

export type DealStatus = 'open' | 'won' | 'lost';

export interface PipelineStage {
  id: string;
  name: string;
  probability: number;
  color: PipelineStageColor;
  isWonStage?: boolean;
  isLostStage?: boolean;
}

export interface SalesPipeline {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  currency: string;
  stages: PipelineStage[];
  isDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineDeal {
  id: string;
  tenantId: string;
  pipelineId: string;
  stageId: string;
  title: string;
  companyName?: string;
  contactId?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  conversationId?: string;
  value: number;
  status: DealStatus;
  source?: string;
  assignedTo?: string;
  expectedCloseDate?: string;
  tags?: string[];
  notes?: string;
  priority?: 'low' | 'normal' | 'high';
  lostReason?: string;
  stageEnteredAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PocketDeskDatabase {
  schemaVersion?: number;
  tenants: Tenant[];
  featureFlags: FeatureFlagConfig[];
  snapshots: SnapshotBlueprint[];
  hqCampaigns: HQCampaign[];
  conversations: Conversation[];
  messages: Message[];
  notifications: NotificationItem[];
  tasks: TaskItem[];
  availabilityRules: AvailabilityRule[];
  appointments: Appointment[];
  estimates: EstimateInvoice[];
  reactivationContacts: ReactivationContact[];
  crewMembers: CrewMember[];
  maintenanceClubs: MaintenanceClubMember[];
  googleReviews: GoogleReview[];
  textSnippets: TextSnippet[];
  agencySettings: AgencySettings;
  workspaceIntegrations: WorkspaceIntegration[];
  callLogs: CallLog[];
  teamMembers: WorkspaceTeamMember[];
  landingPages: LandingPageConfig[];
  contacts: ContactRecord[];
  workflows: AutomationWorkflow[];
  socialAccounts: SocialAccount[];
  socialPosts: SocialPost[];
  antigravityAgents: AntigravityAgent[];
  executionLogs: ExecutionLog[];
  customForms: CustomFormDef[];
  customSurveys: CustomSurveyDef[];
  formSurveySubmissions: FormSurveySubmission[];
  paymentGateways: PaymentGatewayConfig[];
  saasCharges: SaaSRebillingCharge[];
  inboundEmailRoutes?: InboundEmailRoute[];
  marketingSiteOverrides?: MarketingSiteOverrides;
  salesPipelines?: SalesPipeline[];
  pipelineDeals?: PipelineDeal[];
}

export interface PhotoQuoteResult {
  detectedScope: string;
  suggestedTier: string;
  lowEstimate: number;
  highEstimate: number;
  clarifyingQuestions: string[];
  draftSms: string;
  isFallback?: boolean;
}

export interface VoiceActionResult {
  draft: string;
  suggestedAction?: {
    type: 'attach_estimate' | 'set_eta' | 'none';
    label?: string;
    value?: string | number;
  };
  isFallback?: boolean;
}

export interface PortalData {
  token: string;
  tenant: {
    id: string;
    slug: string;
    name: string;
    vertical: BusinessVertical;
    city: string;
    phone: string;
    email?: string;
    reviewLink: string;
    rescheduleWindowHours: number;
  };
  appointment?: Appointment;
  estimates: EstimateInvoice[];
  paymentLink?: string;
  paymentLabel?: string;
}

