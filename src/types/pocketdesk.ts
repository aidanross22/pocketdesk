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
  | 'recurring_maintenance_clubs';

export type FeatureStage = 'GA' | 'Beta' | 'Lab';

export interface FeatureFlagConfig {
  key: FeatureFlagKey;
  name: string;
  description: string;
  stage: FeatureStage;
  tierLabel: string;
  defaultTiers: PlanTier[];
  globalEnabled: boolean;
}

export interface ServiceOffering {
  id: string;
  name: string;
  priceRange: string;
  defaultPrice: number;
  durationMins: number;
  depositAmount?: number;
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
  vertical: BusinessVertical;
  city: string;
  phone: string;
  planTier: PlanTier;
  monthlyFee: number;
  isSandbox?: boolean;
  isMagicConfig?: boolean;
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

export type SystemEventType =
  | 'missed_call'
  | 'magic_link_opened'
  | 'appointment_confirmed'
  | 'payment_link_sent'
  | 'estimate_sent'
  | 'job_booked';

export interface Message {
  id: string;
  tenantId: string;
  conversationId: string;
  sender: MessageSender;
  body: string;
  timestamp: string;
  systemType?: SystemEventType;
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

export interface Conversation {
  id: string;
  tenantId: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  channel: 'SMS' | 'Web' | 'DM';
  status: ClientConversationStatus;
  aiAutopilot: boolean;
  requestedService: string;
  estimatedValue: number;
  bookedRevenue?: number;
  unreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
  prospectAudit?: ProspectAudit;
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

export interface AvailabilityRule {
  tenantId: string;
  timezone: string;
  slotDurationMins: 15 | 30 | 60 | 90;
  bufferMins: 0 | 15 | 30;
  weeklyHours: Record<DayOfWeek, DayAvailability>;
}

export type AppointmentStatus =
  | 'confirmed'
  | 'pending'
  | 'completed'
  | 'no_show'
  | 'cancelled';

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
  notes?: string;
  conversationId?: string;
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
  | 'inbox'
  | 'calendar'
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
  | 'saas_rebilling';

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

export interface PocketDeskDatabase {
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
}
