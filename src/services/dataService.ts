import {
  APP_DOMAIN,
  DEFAULT_AGENCY_WEBSITE,
  DEFAULT_SUPPORT_EMAIL,
} from '@/lib/domains';
import {
  AgencySettings,
  AntigravityAgent,
  AntigravityAgentRole,
  Appointment,
  AutomationWorkflow,
  AvailabilityRule,
  BusinessVertical,
  CallLog,
  ContactActivityNote,
  ContactCustomProperty,
  ContactDocument,
  ContactKind,
  ContactRecord,
  ContactSource,
  Conversation,
  CrewMember,
  CustomFormDef,
  CustomFormField,
  CustomSurveyDef,
  CustomSurveyQuestion,
  CustomValues,
  EstimateInvoice,
  EstimateLineItem,
  EstimateTier,
  ExecutionLog,
  ExecutionLogCategory,
  FeatureFlagConfig,
  FeatureFlagKey,
  FeatureStage,
  FormSurveySubmission,
  GoogleCalendarBusyWindow,
  GoogleCalendarOption,
  GoogleReview,
  HQCampaign,
  InboundEmailDepartment,
  InboundEmailRoute,
  LandingPageConfig,
  LandingPageGoal,
  LandingPageTheme,
  MaintenanceClubMember,
  MarketingSiteOverrides,
  Message,
  MessageSender,
  NotificationItem,
  PaymentGatewayConfig,
  PaymentProviderType,
  PlanTier,
  PocketDeskDatabase,
  PortalData,
  DealStatus,
  PipelineDeal,
  PipelineStage,
  ReactivationContact,
  SaaSRebillingCharge,
  SalesPipeline,
  SnapshotBlueprint,
  SocialAccount,
  SocialPlatform,
  SocialPost,
  SocialPostMetrics,
  SocialPostStatus,
  SystemEventType,
  TaskItem,
  Tenant,
  TextSnippet,
  WorkspaceIntegration,
  WorkspaceTeamMember,
  ZeroOnboardingConfig,
} from '@/types/pocketdesk';
import {
  createDefaultAgencySettings,
  createDefaultInboundEmailRoutes,
  createDefaultSalesPipelines,
  createDefaultWeeklyHours,
  createDefaultWorkspaceIntegration,
  createEmptyProductionDatabase,
} from './seedData';
import {
  computeConflictFreeSlots,
  dateHasClusterMatch,
} from '@/lib/bookingSlots';

const STORAGE_KEY = 'pocketdesk_prod_v1';

type Listener = () => void;

let memoryDb: PocketDeskDatabase | null = null;
const listeners = new Set<Listener>();

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'business'
  );
}

const DEFAULT_LOOK_BUSY_PCT = 60;

function clampLookBusyPct(pct?: number): number {
  if (typeof pct !== 'number' || !Number.isFinite(pct)) {
    return DEFAULT_LOOK_BUSY_PCT;
  }
  return Math.max(40, Math.min(100, Math.round(pct)));
}

function hashLookBusyKey(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function partitionLookBusySlots<
  T extends { startsAt: string; endsAt: string; label: string }
>(
  tenantId: string,
  dateStr: string,
  slots: T[],
  enabled: boolean,
  visiblePct: number
): { visible: T[]; hidden: T[] } {
  const pct = clampLookBusyPct(visiblePct);
  if (!enabled || pct >= 100 || slots.length <= 2) {
    return { visible: slots, hidden: [] };
  }
  const minVisible = Math.min(2, slots.length);
  const keepCount = Math.min(
    slots.length,
    Math.max(minVisible, Math.round((slots.length * pct) / 100))
  );
  const ranked = slots
    .map((slot) => ({
      startsAt: slot.startsAt,
      score: hashLookBusyKey(`${tenantId}|${dateStr}|${slot.startsAt}`),
    }))
    .sort((a, b) =>
      a.score !== b.score
        ? a.score - b.score
        : a.startsAt.localeCompare(b.startsAt)
    );
  const keepSet = new Set(ranked.slice(0, keepCount).map((r) => r.startsAt));
  const visible: T[] = [];
  const hidden: T[] = [];
  for (const slot of slots) {
    if (keepSet.has(slot.startsAt)) {
      visible.push(slot);
    } else {
      hidden.push(slot);
    }
  }
  return { visible, hidden };
}

export function encodeMagicConfig(config: ZeroOnboardingConfig): string {
  const json = JSON.stringify(config);
  if (isBrowser()) {
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return Buffer.from(json, 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function decodeMagicConfig(encoded: string): ZeroOnboardingConfig | null {
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const b64 = normalized + pad;
    let json = '';
    if (isBrowser()) {
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      json = new TextDecoder().decode(bytes);
    } else {
      json = Buffer.from(b64, 'base64').toString('utf-8');
    }
    const parsed = JSON.parse(json) as ZeroOnboardingConfig;
    if (!parsed || !parsed.businessName) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface LandingSharePayload {
  tenant: Pick<
    Tenant,
    | 'id'
    | 'slug'
    | 'name'
    | 'vertical'
    | 'city'
    | 'phone'
    | 'email'
    | 'brandTone'
    | 'services'
    | 'customValues'
  >;
  page: LandingPageConfig;
  reviews?: GoogleReview[];
  customForms?: CustomFormDef[];
  customSurveys?: CustomSurveyDef[];
}

export function encodeLandingSharePayload(payload: LandingSharePayload): string {
  const json = JSON.stringify(payload);
  if (isBrowser()) {
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return Buffer.from(json, 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function decodeLandingSharePayload(encoded: string): LandingSharePayload | null {
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const b64 = normalized + pad;
    let json = '';
    if (isBrowser()) {
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      json = new TextDecoder().decode(bytes);
    } else {
      json = Buffer.from(b64, 'base64').toString('utf-8');
    }
    const parsed = JSON.parse(json) as LandingSharePayload;
    if (!parsed || !parsed.tenant?.name || !parsed.page?.headline) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function interpolateCustomValues(text: string, customValues?: CustomValues): string {
  if (!customValues) return text;
  return text.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
    return customValues[key] ?? `{{${key}}}`;
  });
}

function normalizeDatabase(raw: PocketDeskDatabase): PocketDeskDatabase {
  const base = createEmptyProductionDatabase();

  const mergedFlags: FeatureFlagConfig[] = (() => {
    if (!Array.isArray(raw.featureFlags) || raw.featureFlags.length === 0) {
      return base.featureFlags;
    }
    const byKey = new Map<string, FeatureFlagConfig>();
    for (const f of base.featureFlags) byKey.set(f.key, f);
    const out: FeatureFlagConfig[] = raw.featureFlags.map((existing) => {
      const seeded = byKey.get(existing.key);
      if (seeded) byKey.delete(existing.key);
      return seeded
        ? {
            ...seeded,
            ...existing,
            audience: existing.audience || seeded.audience,
            category: existing.category || seeded.category,
            releaseNotes: existing.releaseNotes || seeded.releaseNotes,
          }
        : existing;
    });
    for (const missing of byKey.values()) out.push(missing);
    return out;
  })();

  return {
    ...base,
    ...raw,
    schemaVersion: 2,
    tenants:
      Array.isArray(raw.tenants) && raw.tenants.length > 0
        ? raw.tenants
        : base.tenants,
    featureFlags: mergedFlags,
    snapshots:
      Array.isArray(raw.snapshots) && raw.snapshots.length > 0
        ? raw.snapshots
        : base.snapshots,
    // Keep only Pocket Desk-booked appointments; personal Google Calendar events belong strictly in busyWindows
    appointments: Array.isArray(raw.appointments)
      ? raw.appointments.filter((a) => a.serviceId !== 'google_calendar')
      : [],
    agencySettings: raw.agencySettings
      ? {
          ...base.agencySettings,
          ...raw.agencySettings,
          supportEmail:
            !raw.agencySettings.supportEmail ||
            raw.agencySettings.supportEmail === 'support@getpocketdesk.cloud.run'
              ? DEFAULT_SUPPORT_EMAIL
              : raw.agencySettings.supportEmail,
          agencyWebsite:
            !raw.agencySettings.agencyWebsite ||
            raw.agencySettings.agencyWebsite === 'https://getpocketdesk.cloud.run'
              ? DEFAULT_AGENCY_WEBSITE
              : raw.agencySettings.agencyWebsite,
          customDomain:
            !raw.agencySettings.customDomain
              ? APP_DOMAIN
              : raw.agencySettings.customDomain,
        }
      : base.agencySettings,
    workspaceIntegrations:
      Array.isArray(raw.workspaceIntegrations) && raw.workspaceIntegrations.length > 0
        ? raw.workspaceIntegrations
        : base.workspaceIntegrations,
    callLogs: Array.isArray(raw.callLogs) ? raw.callLogs : [],
    teamMembers: Array.isArray(raw.teamMembers) ? raw.teamMembers : [],
    landingPages: Array.isArray(raw.landingPages) ? raw.landingPages : [],
    contacts: Array.isArray(raw.contacts) ? raw.contacts : [],
    workflows: Array.isArray(raw.workflows) ? raw.workflows : [],
    socialAccounts: Array.isArray(raw.socialAccounts) ? raw.socialAccounts : [],
    socialPosts: Array.isArray(raw.socialPosts) ? raw.socialPosts : [],
    antigravityAgents: Array.isArray(raw.antigravityAgents)
      ? raw.antigravityAgents
      : [],
    executionLogs: Array.isArray(raw.executionLogs) ? raw.executionLogs : [],
    customForms: Array.isArray(raw.customForms) ? raw.customForms : [],
    customSurveys: Array.isArray(raw.customSurveys) ? raw.customSurveys : [],
    formSurveySubmissions: Array.isArray(raw.formSurveySubmissions)
      ? raw.formSurveySubmissions
      : [],
    paymentGateways: Array.isArray(raw.paymentGateways)
      ? raw.paymentGateways
      : [],
    saasCharges: Array.isArray(raw.saasCharges) ? raw.saasCharges : [],
    inboundEmailRoutes: Array.isArray(raw.inboundEmailRoutes)
      ? raw.inboundEmailRoutes
      : createDefaultInboundEmailRoutes(
          raw.agencySettings?.routingTargetEmail || 'direct.aidanross@gmail.com'
        ),
    salesPipelines:
      Array.isArray(raw.salesPipelines) && raw.salesPipelines.length > 0
        ? raw.salesPipelines
        : createDefaultSalesPipelines('hq'),
    pipelineDeals: Array.isArray(raw.pipelineDeals) ? raw.pipelineDeals : [],
  };
}

function normalizePhoneDigits(phone?: string): string {
  return (phone || '').replace(/\D+/g, '');
}

function normalizeTag(tag: string): string {
  return tag.trim().replace(/\s+/g, ' ');
}

function mergeTags(existing: string[], incoming: string[]): string[] {
  const seen = new Map<string, string>();
  [...existing, ...incoming].forEach((raw) => {
    const clean = normalizeTag(raw);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) seen.set(key, clean);
  });
  return Array.from(seen.values());
}

function upsertContactInList(
  contacts: ContactRecord[],
  tenantId: string,
  input: {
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
    tags?: string[];
    notes?: string;
    source: ContactSource;
    createdAt?: string;
    importedAt?: string;
    conversationId?: string;
  }
): { contacts: ContactRecord[]; record: ContactRecord } {
  const phoneDigits = normalizePhoneDigits(input.phone);
  const emailLower = (input.email || '').trim().toLowerCase();
  const cleanName = input.name.trim();
  const existingIdx = contacts.findIndex((c) => {
    if (c.tenantId !== tenantId) return false;
    if (phoneDigits.length >= 7 && normalizePhoneDigits(c.phone) === phoneDigits) {
      return true;
    }
    if (emailLower && (c.email || '').trim().toLowerCase() === emailLower) {
      return true;
    }
    return (
      !phoneDigits &&
      !emailLower &&
      c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
  });

  const now = new Date().toISOString();
  if (existingIdx >= 0) {
    const prev = contacts[existingIdx];
    const updated: ContactRecord = {
      ...prev,
      name: cleanName || prev.name,
      phone: input.phone.trim() || prev.phone,
      email: input.email?.trim() || prev.email,
      contactType: input.contactType || prev.contactType,
      companyOrCity: input.companyOrCity?.trim() || prev.companyOrCity,
      address: input.address?.trim() || prev.address,
      assignedTo: input.assignedTo?.trim() || prev.assignedTo,
      statusLabel: input.statusLabel?.trim() || prev.statusLabel,
      customProperties:
        input.customProperties && input.customProperties.length > 0
          ? [...(prev.customProperties || []), ...input.customProperties]
          : prev.customProperties,
      documents:
        input.documents && input.documents.length > 0
          ? [...(prev.documents || []), ...input.documents]
          : prev.documents,
      activityNotes:
        input.activityNotes && input.activityNotes.length > 0
          ? [...input.activityNotes, ...(prev.activityNotes || [])]
          : prev.activityNotes,
      notes: input.notes?.trim() || prev.notes,
      tags: mergeTags(prev.tags, input.tags || []),
      importedAt: input.importedAt || prev.importedAt,
      conversationId: input.conversationId || prev.conversationId,
    };
    return {
      contacts: contacts.map((c, idx) => (idx === existingIdx ? updated : c)),
      record: updated,
    };
  }

  const created: ContactRecord = {
    id: `ct-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    tenantId,
    name: cleanName || input.phone.trim() || 'Unnamed Contact',
    phone: input.phone.trim(),
    email: input.email?.trim() || undefined,
    contactType: input.contactType || 'lead',
    companyOrCity: input.companyOrCity?.trim() || undefined,
    address: input.address?.trim() || undefined,
    assignedTo: input.assignedTo?.trim() || undefined,
    statusLabel: input.statusLabel?.trim() || undefined,
    customProperties:
      input.customProperties && input.customProperties.length > 0
        ? input.customProperties
        : undefined,
    documents:
      input.documents && input.documents.length > 0
        ? input.documents
        : undefined,
    activityNotes:
      input.activityNotes && input.activityNotes.length > 0
        ? input.activityNotes
        : undefined,
    tags: mergeTags([], input.tags || []),
    notes: input.notes?.trim() || undefined,
    source: input.source,
    createdAt: input.createdAt || now,
    importedAt: input.importedAt,
    conversationId: input.conversationId,
  };
  return {
    contacts: [created, ...contacts],
    record: created,
  };
}

function loadDatabase(): PocketDeskDatabase {
  if (memoryDb) return memoryDb;
  if (isBrowser()) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PocketDeskDatabase;
        if (
          parsed &&
          parsed.schemaVersion === 2 &&
          Array.isArray(parsed.tenants) &&
          parsed.tenants.length > 0
        ) {
          memoryDb = normalizeDatabase(parsed);
          return memoryDb;
        }
      }
    } catch {
      // ignore corrupted localStorage and initialize empty production shell
    }
  }
  memoryDb = createEmptyProductionDatabase();
  if (isBrowser()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryDb));
    } catch {
      // ignore quota errors
    }
  }
  return memoryDb;
}

type CloudSyncHandler = (db: PocketDeskDatabase) => void;
let cloudSyncHandler: CloudSyncHandler | null = null;

function saveDatabase(nextDb: PocketDeskDatabase, skipCloudSync = false): void {
  const cappedDb: PocketDeskDatabase =
    nextDb.executionLogs.length > 500
      ? { ...nextDb, executionLogs: nextDb.executionLogs.slice(0, 500) }
      : nextDb;
  memoryDb = cappedDb;
  if (isBrowser()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cappedDb));
    } catch {
      // ignore quota errors
    }
  }
  listeners.forEach((fn) => fn());
  if (!skipCloudSync && cloudSyncHandler) {
    cloudSyncHandler(cappedDb);
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const dataService = {
  setCloudSyncHandler(handler: CloudSyncHandler | null): void {
    cloudSyncHandler = handler;
  },

  hydrateFromCloud(cloudDb: PocketDeskDatabase): void {
    if (cloudDb && Array.isArray(cloudDb.tenants) && cloudDb.tenants.length > 0) {
      saveDatabase(normalizeDatabase(cloudDb), true);
    }
  },

  resetToBlankAgency(skipCloudSync = false): PocketDeskDatabase {
    const blank = createEmptyProductionDatabase();
    saveDatabase(blank, skipCloudSync);
    return blank;
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getSnapshot(): PocketDeskDatabase {
    return loadDatabase();
  },

  // --- TENANTS ---
  getTenants(): Tenant[] {
    return loadDatabase().tenants;
  },

  getClientTenants(): Tenant[] {
    return loadDatabase().tenants.filter((t) => t.id !== 'hq');
  },

  getTenantByIdOrSlug(idOrSlug: string): Tenant | undefined {
    const tenants = loadDatabase().tenants;
    return tenants.find((t) => t.id === idOrSlug || t.slug === idOrSlug);
  },

  updateTenant(tenantId: string, updater: (t: Tenant) => Tenant): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      tenants: db.tenants.map((t) => (t.id === tenantId ? updater(t) : t)),
    });
  },

  updateCustomValues(tenantId: string, patch: Partial<CustomValues>): void {
    this.updateTenant(tenantId, (t) => ({
      ...t,
      customValues: { ...t.customValues, ...patch } as CustomValues,
    }));
  },

  toggleAutomation(tenantId: string, automationId: string): boolean {
    let nextValue = false;
    this.updateTenant(tenantId, (t) => ({
      ...t,
      automations: t.automations.map((a) => {
        if (a.id === automationId) {
          nextValue = !a.enabled;
          return { ...a, enabled: nextValue };
        }
        return a;
      }),
    }));
    return nextValue;
  },

  createSubAccountFromConfig(
    config: ZeroOnboardingConfig,
    options?: {
      planTier?: PlanTier;
      snapshotId?: string;
      isMagicConfig?: boolean;
      overrideSlug?: string;
    }
  ): Tenant {
    const db = loadDatabase();
    const baseSlug = options?.overrideSlug || slugify(config.businessName);
    const existing = db.tenants.find((t) => t.slug === baseSlug || t.id === baseSlug);
    if (existing && options?.isMagicConfig) {
      return existing;
    }

    const uniqueSlug = existing ? `${baseSlug}-${Math.random().toString(36).slice(2, 5)}` : baseSlug;
    const planTier: PlanTier = options?.planTier ?? 'full_os';
    const snapshot =
      (options?.snapshotId
        ? db.snapshots.find((s) => s.id === options.snapshotId)
        : undefined) ??
      db.snapshots.find((s) => s.vertical === config.vertical) ??
      db.snapshots[0];

    const newTenant: Tenant = {
      id: uniqueSlug,
      slug: uniqueSlug,
      name: config.businessName,
      vertical: config.vertical,
      city: config.city || 'Calgary, AB',
      phone: config.phone || '+1 (403) 555-0188',
      planTier,
      monthlyFee: planTier === 'wedge' ? 199 : planTier === 'sandbox' ? 0 : 449,
      isMagicConfig: options?.isMagicConfig ?? false,
      accessToken: `pd_${uniqueSlug.replace(/[^a-z0-9]/g, '').slice(0, 8)}_${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      brandTone: config.brandTone || snapshot?.brandTone || 'Friendly, local trade pro',
      missedCallScript:
        config.customMissedCallScript ||
        snapshot?.missedCallScript ||
        'Hey! Sorry we missed your call — how can we help today?',
      services:
        config.topServices.length > 0
          ? config.topServices.map((s, idx) => ({
              id: `${uniqueSlug}-svc-${idx + 1}`,
              name: s.name,
              priceRange: s.priceRange,
              defaultPrice: s.defaultPrice,
              durationMins: s.durationMins || 60,
              depositAmount: Math.round(s.defaultPrice * 0.2),
            }))
          : snapshot?.services ?? [],
      customValues: {
        business_name: config.businessName,
        owner_first_name: 'Owner',
        phone: config.phone || '',
        city: config.city || '',
        review_link: '',
        booking_url: `/book/${uniqueSlug}`,
      },
      automations: [
        {
          id: `${uniqueSlug}-a1`,
          key: 'missed_call_textback',
          title: 'Instant Missed-Call Text-Back',
          description: 'Replies in under 5 seconds when a call goes unanswered.',
          timingLabel: 'Under 5s',
          enabled: true,
          triggeredCount: 0,
        },
        {
          id: `${uniqueSlug}-a2`,
          key: 'quote_followup_48h',
          title: '48-Hour Unanswered Quote Follow-Up',
          description: 'Follows up politely on open estimates after 48 hours.',
          timingLabel: '48h delay',
          enabled: true,
          triggeredCount: 0,
        },
        {
          id: `${uniqueSlug}-a3`,
          key: 'appointment_reminder_2h',
          title: 'Appointment Reminder 2h Before',
          description: 'Sends arrival confirmation text 2 hours prior.',
          timingLabel: '2h before',
          enabled: true,
          triggeredCount: 0,
        },
        {
          id: `${uniqueSlug}-a4`,
          key: 'auto_review_request',
          title: 'Auto-Request 5-Star Review After Completion',
          description: 'Texts your Google Review link when a job finishes.',
          timingLabel: 'Instant on done',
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
        rebillingMarkup: 25,
      },
      createdAt: new Date().toISOString(),
    };

    const newRule: AvailabilityRule = {
      tenantId: uniqueSlug,
      timezone: 'America/Edmonton',
      slotDurationMins: 60,
      bufferMins: 15,
      weeklyHours: createDefaultWeeklyHours(),
    };

    const nextSnapshots = options?.snapshotId
      ? db.snapshots.map((s) =>
          s.id === options.snapshotId ? { ...s, deployedCount: s.deployedCount + 1 } : s
        )
      : db.snapshots;

    saveDatabase({
      ...db,
      tenants: [...db.tenants, newTenant],
      snapshots: nextSnapshots,
      availabilityRules: [...db.availabilityRules, newRule],
      workspaceIntegrations: [
        ...db.workspaceIntegrations,
        createDefaultWorkspaceIntegration({
          id: uniqueSlug,
          name: newTenant.name,
          phone: newTenant.phone,
        }),
      ],
      textSnippets: [
        ...db.textSnippets,
        {
          id: uid('snip'),
          tenantId: uniqueSlug,
          shortcut: '/quote',
          title: 'Quick Estimate Reply',
          body: `Thanks for reaching out to ${newTenant.name}! Based on what you described, we estimate $${newTenant.services[0]?.defaultPrice ?? 250}. Want to lock in a slot?`,
        },
        {
          id: uid('snip'),
          tenantId: uniqueSlug,
          shortcut: '/review',
          title: '1-Tap 5-Star Review',
          body: `Thanks for choosing ${newTenant.name}! Could you tap this quick 10-second link for a 5-star review? {{review_link}}`,
        },
      ],
    });

    return newTenant;
  },

  deploySnapshotToTenant(snapshotId: string, tenantId: string): void {
    const db = loadDatabase();
    const snapshot = db.snapshots.find((s) => s.id === snapshotId);
    if (!snapshot) return;

    saveDatabase({
      ...db,
      snapshots: db.snapshots.map((s) =>
        s.id === snapshotId ? { ...s, deployedCount: s.deployedCount + 1 } : s
      ),
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              vertical: snapshot.vertical,
              brandTone: snapshot.brandTone,
              missedCallScript: snapshot.missedCallScript,
              services: snapshot.services,
            }
          : t
      ),
    });
  },

  saveSnapshot(snapshot: Omit<SnapshotBlueprint, 'id' | 'deployedCount'>): SnapshotBlueprint {
    const db = loadDatabase();
    const created: SnapshotBlueprint = {
      ...snapshot,
      id: uid('snap'),
      deployedCount: 0,
    };
    saveDatabase({
      ...db,
      snapshots: [created, ...db.snapshots],
    });
    return created;
  },

  // --- FEATURE FLAGS ---
  getFeatureFlags(): FeatureFlagConfig[] {
    return loadDatabase().featureFlags;
  },

  isFeatureEnabled(tenantId: string, key: FeatureFlagKey): boolean {
    const db = loadDatabase();
    const flag = db.featureFlags.find((f) => f.key === key);
    if (tenantId === 'hq') {
      if (flag && (flag.audience === 'agency' || flag.audience === 'both')) {
        return flag.globalEnabled;
      }
      return true;
    }
    const tenant = db.tenants.find((t) => t.id === tenantId);
    if (!tenant) return false;
    const override = tenant.featureOverrides?.[key];
    if (typeof override === 'boolean') return override;
    if (!flag) return false;
    if (flag.defaultTiers.includes(tenant.planTier)) return true;
    return flag.globalEnabled;
  },

  setGlobalFeatureFlag(key: FeatureFlagKey, enabled: boolean): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const target = db.featureFlags.find((f) => f.key === key);
    saveDatabase({
      ...db,
      featureFlags: db.featureFlags.map((f) =>
        f.key === key ? { ...f, globalEnabled: enabled, updatedAt: now } : f
      ),
      executionLogs: [
        {
          id: uid('log'),
          tenantId: 'hq',
          category: 'system',
          action: 'Feature Flag Toggled',
          actor: db.agencySettings.founderName || 'Founder HQ',
          status: 'success',
          summary: `${target?.name || key} set to Global ${enabled ? 'ON' : 'OFF'}.`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
  },

  setTierFeatureFlag(key: FeatureFlagKey, tier: PlanTier, enabled: boolean): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const target = db.featureFlags.find((f) => f.key === key);
    saveDatabase({
      ...db,
      featureFlags: db.featureFlags.map((f) => {
        if (f.key !== key) return f;
        const tiers = new Set(f.defaultTiers);
        if (enabled) tiers.add(tier);
        else tiers.delete(tier);
        return { ...f, defaultTiers: Array.from(tiers), updatedAt: now };
      }),
      executionLogs: [
        {
          id: uid('log'),
          tenantId: 'hq',
          category: 'system',
          action: 'Feature Tier Updated',
          actor: db.agencySettings.founderName || 'Founder HQ',
          status: 'success',
          summary: `${target?.name || key} ${enabled ? 'enabled' : 'disabled'} for tier "${tier}".`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
  },

  setTenantFeatureOverride(tenantId: string, key: FeatureFlagKey, value: boolean | null): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const target = db.featureFlags.find((f) => f.key === key);
    const tenant = db.tenants.find((t) => t.id === tenantId);
    saveDatabase({
      ...db,
      tenants: db.tenants.map((t) => {
        if (t.id !== tenantId) return t;
        const nextOverrides = { ...t.featureOverrides };
        if (value === null) {
          delete nextOverrides[key];
        } else {
          nextOverrides[key] = value;
        }
        return { ...t, featureOverrides: nextOverrides };
      }),
      executionLogs: [
        {
          id: uid('log'),
          tenantId: 'hq',
          category: 'system',
          action: 'Tenant Feature Override',
          actor: db.agencySettings.founderName || 'Founder HQ',
          status: 'success',
          summary: `${target?.name || key} for ${tenant?.name || tenantId}: ${
            value === null ? 'Reset to tier default' : value ? 'Forced ON' : 'Forced OFF'
          }.`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
  },

  createCustomFeatureFlag(input: {
    name: string;
    key?: string;
    description: string;
    stage: FeatureStage;
    audience: 'client' | 'agency' | 'both';
    category?: string;
    releaseNotes?: string;
    globalEnabled?: boolean;
  }): FeatureFlagConfig {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const slugKey = (input.key || input.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    const finalKey = db.featureFlags.some((f) => f.key === slugKey)
      ? `${slugKey}_${Date.now().toString(36).slice(-4)}`
      : slugKey || `custom_${Date.now().toString(36)}`;
    const flag: FeatureFlagConfig = {
      key: finalKey,
      name: input.name.trim(),
      description: input.description.trim() || 'Custom agency experiment flag.',
      stage: input.stage,
      tierLabel:
        input.audience === 'agency'
          ? 'Agency HQ'
          : input.audience === 'both'
          ? 'Agency + Clients'
          : input.stage === 'GA'
          ? 'Core — All Plans'
          : 'Custom Lab',
      defaultTiers:
        input.audience === 'agency'
          ? ['hq']
          : input.audience === 'both'
          ? ['hq', 'sandbox']
          : ['sandbox'],
      globalEnabled: Boolean(input.globalEnabled),
      audience: input.audience,
      category: input.category?.trim() || 'Custom',
      rolloutPct: input.globalEnabled ? 100 : 0,
      releaseNotes: input.releaseNotes?.trim() || undefined,
      updatedAt: now,
      isCustom: true,
    };
    saveDatabase({
      ...db,
      featureFlags: [flag, ...db.featureFlags],
      executionLogs: [
        {
          id: uid('log'),
          tenantId: 'hq',
          category: 'system',
          action: 'Custom Flag Created',
          actor: db.agencySettings.founderName || 'Founder HQ',
          status: 'success',
          summary: `Created ${flag.audience} flag "${flag.name}" (${flag.key}).`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
    return flag;
  },

  updateFeatureFlagMeta(
    key: FeatureFlagKey,
    patch: Partial<
      Pick<
        FeatureFlagConfig,
        'stage' | 'rolloutPct' | 'releaseNotes' | 'description' | 'category' | 'audience'
      >
    >
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      featureFlags: db.featureFlags.map((f) =>
        f.key === key ? { ...f, ...patch, updatedAt: now } : f
      ),
    });
  },

  deleteCustomFeatureFlag(key: FeatureFlagKey): void {
    const db = loadDatabase();
    const target = db.featureFlags.find((f) => f.key === key);
    if (!target?.isCustom) return;
    saveDatabase({
      ...db,
      featureFlags: db.featureFlags.filter((f) => f.key !== key),
    });
  },

  // --- CONVERSATIONS & MESSAGES ---
  getConversations(tenantId: string): Conversation[] {
    return loadDatabase()
      .conversations.filter((c) => c.tenantId === tenantId)
      .sort((a, b) => (a.lastMessageAt < b.lastMessageAt ? 1 : -1));
  },

  getMessages(tenantId: string, conversationId: string): Message[] {
    return loadDatabase().messages.filter(
      (m) => m.tenantId === tenantId && m.conversationId === conversationId
    );
  },

  markConversationRead(tenantId: string, conversationId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      conversations: db.conversations.map((c) =>
        c.tenantId === tenantId && c.id === conversationId ? { ...c, unreadCount: 0 } : c
      ),
    });
  },

  markConversationUnread(tenantId: string, conversationId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      conversations: db.conversations.map((c) =>
        c.tenantId === tenantId && c.id === conversationId
          ? { ...c, unreadCount: Math.max(1, c.unreadCount) }
          : c
      ),
    });
  },

  bulkMarkConversationsReadState(
    tenantId: string,
    conversationIds: string[],
    unread: boolean
  ): void {
    if (conversationIds.length === 0) return;
    const idSet = new Set(conversationIds);
    const db = loadDatabase();
    saveDatabase({
      ...db,
      conversations: db.conversations.map((c) =>
        c.tenantId === tenantId && idSet.has(c.id)
          ? { ...c, unreadCount: unread ? Math.max(1, c.unreadCount) : 0 }
          : c
      ),
    });
  },

  sendMessage(
    tenantId: string,
    conversationId: string,
    sender: MessageSender,
    body: string,
    systemType?: SystemEventType,
    imageUrl?: string,
    options?: Partial<
      Pick<
        Message,
        | 'channel'
        | 'deliveryState'
        | 'deliveryStatus'
        | 'scheduledFor'
        | 'quotedMessageId'
        | 'estimateId'
        | 'recordingUrl'
        | 'durationSecs'
        | 'transcriptSummary'
        | 'actionItems'
        | 'mentions'
      >
    >
  ): Message {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const isScheduled = Boolean(options?.scheduledFor);
    const msg: Message = {
      id: uid('msg'),
      tenantId,
      conversationId,
      sender,
      body,
      timestamp: now,
      systemType,
      imageUrl,
      deliveryState:
        options?.deliveryState ||
        (isScheduled ? 'queued' : sender === 'inbound' ? 'delivered' : 'sent'),
      ...options,
    };

    const nextConvs = db.conversations.map((c) => {
      if (c.tenantId !== tenantId || c.id !== conversationId) return c;
      const nextStatus =
        sender === 'inbound'
          ? 'needs_owner'
          : sender === 'ai' && c.status === 'needs_owner'
          ? 'ai_handling'
          : c.status;
      return {
        ...c,
        status: nextStatus,
        unreadCount: sender === 'inbound' ? c.unreadCount + 1 : 0,
        lastMessageAt: now,
        lastMessagePreview: isScheduled
          ? `Scheduled: ${body}`
          : sender === 'ai'
          ? `Pocket Desk AI: ${body}`
          : body,
        ...(sender === 'inbound' ? { resolved: false, snoozedUntil: undefined } : {}),
      };
    });

    saveDatabase({
      ...db,
      conversations: nextConvs,
      messages: [...db.messages, msg],
    });

    return msg;
  },

  updateMessage(
    messageId: string,
    patch: Partial<Message>
  ): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      messages: db.messages.map((m) =>
        m.id === messageId ? { ...m, ...patch } : m
      ),
    });
  },

  editMessage(
    tenantId: string,
    conversationId: string,
    messageId: string,
    nextBody: string
  ): void {
    const trimmed = nextBody.trim();
    if (!trimmed) return;
    const db = loadDatabase();
    const now = new Date().toISOString();
    const convMessages = db.messages.filter(
      (m) => m.tenantId === tenantId && m.conversationId === conversationId
    );
    const latestId = convMessages[convMessages.length - 1]?.id;

    saveDatabase({
      ...db,
      messages: db.messages.map((m) =>
        m.tenantId === tenantId &&
        m.conversationId === conversationId &&
        m.id === messageId
          ? { ...m, body: trimmed, editedAt: now }
          : m
      ),
      conversations:
        latestId === messageId
          ? db.conversations.map((c) =>
              c.tenantId === tenantId && c.id === conversationId
                ? { ...c, lastMessagePreview: trimmed }
                : c
            )
          : db.conversations,
    });
  },

  toggleMessagePinned(
    tenantId: string,
    conversationId: string,
    messageId: string
  ): boolean {
    const db = loadDatabase();
    let nextPinned = false;
    saveDatabase({
      ...db,
      messages: db.messages.map((m) => {
        if (
          m.tenantId === tenantId &&
          m.conversationId === conversationId &&
          m.id === messageId
        ) {
          nextPinned = !m.pinned;
          return { ...m, pinned: nextPinned };
        }
        return m;
      }),
    });
    return nextPinned;
  },

  deleteMessage(
    tenantId: string,
    conversationId: string,
    messageId: string
  ): boolean {
    const db = loadDatabase();
    const exists = db.messages.some(
      (m) =>
        m.tenantId === tenantId &&
        m.conversationId === conversationId &&
        m.id === messageId
    );
    if (!exists) return false;
    const nextMessages = db.messages.filter(
      (m) =>
        !(
          m.tenantId === tenantId &&
          m.conversationId === conversationId &&
          m.id === messageId
        )
    );
    const remainingForConv = nextMessages.filter(
      (m) => m.tenantId === tenantId && m.conversationId === conversationId
    );
    const lastMsg = remainingForConv[remainingForConv.length - 1];

    saveDatabase({
      ...db,
      messages: nextMessages,
      conversations: db.conversations.map((c) => {
        if (c.tenantId !== tenantId || c.id !== conversationId) return c;
        if (!lastMsg) {
          return {
            ...c,
            lastMessagePreview: 'No messages yet',
          };
        }
        return {
          ...c,
          lastMessageAt: lastMsg.timestamp,
          lastMessagePreview: lastMsg.scheduledFor
            ? `Scheduled: ${lastMsg.body}`
            : lastMsg.sender === 'ai'
            ? `Pocket Desk AI: ${lastMsg.body}`
            : lastMsg.body,
        };
      }),
    });
    return true;
  },

  updateConversation(
    tenantId: string,
    conversationId: string,
    patch: Partial<Conversation>
  ): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      conversations: db.conversations.map((c) =>
        c.tenantId === tenantId && c.id === conversationId ? { ...c, ...patch } : c
      ),
    });
  },

  bulkUpdateConversations(
    tenantId: string,
    conversationIds: string[],
    patch: Partial<Conversation>
  ): void {
    if (conversationIds.length === 0) return;
    const idSet = new Set(conversationIds);
    const db = loadDatabase();
    saveDatabase({
      ...db,
      conversations: db.conversations.map((c) =>
        c.tenantId === tenantId && idSet.has(c.id) ? { ...c, ...patch } : c
      ),
    });
  },

  deleteConversation(tenantId: string, conversationId: string): boolean {
    const count = this.deleteConversations(tenantId, [conversationId]);
    return count > 0;
  },

  deleteConversations(tenantId: string, conversationIds: string[]): number {
    if (conversationIds.length === 0) return 0;
    const idSet = new Set(conversationIds);
    const db = loadDatabase();
    const removed = db.conversations.filter(
      (c) => c.tenantId === tenantId && idSet.has(c.id)
    ).length;
    if (removed === 0) return 0;
    saveDatabase({
      ...db,
      conversations: db.conversations.filter(
        (c) => !(c.tenantId === tenantId && idSet.has(c.id))
      ),
      messages: db.messages.filter(
        (m) => !(m.tenantId === tenantId && idSet.has(m.conversationId))
      ),
      notifications: db.notifications.filter(
        (n) => !(n.tenantId === tenantId && n.targetId && idSet.has(n.targetId))
      ),
      pipelineDeals: (db.pipelineDeals || []).map((d) =>
        d.tenantId === tenantId && d.conversationId && idSet.has(d.conversationId)
          ? { ...d, conversationId: undefined }
          : d
      ),
    });
    return removed;
  },

  toggleConversationWorkflow(
    tenantId: string,
    conversationId: string,
    workflowId: string
  ): boolean {
    const db = loadDatabase();
    let enrolled = false;
    saveDatabase({
      ...db,
      conversations: db.conversations.map((c) => {
        if (c.tenantId !== tenantId || c.id !== conversationId) return c;
        const current = c.enrolledWorkflowIds || [];
        if (current.includes(workflowId)) {
          enrolled = false;
          return {
            ...c,
            enrolledWorkflowIds: current.filter((id) => id !== workflowId),
          };
        }
        enrolled = true;
        return {
          ...c,
          enrolledWorkflowIds: [...current, workflowId],
        };
      }),
    });
    return enrolled;
  },

  markJobBookedAndLogRevenue(
    tenantId: string,
    conversationId: string,
    revenueAmount: number
  ): void {
    const db = loadDatabase();
    const conv = db.conversations.find(
      (c) => c.tenantId === tenantId && c.id === conversationId
    );
    if (!conv) return;

    const now = new Date().toISOString();
    const sysMsg: Message = {
      id: uid('msg'),
      tenantId,
      conversationId,
      sender: 'system',
      systemType: 'job_booked',
      body: `Booked Job Logged: $${revenueAmount.toLocaleString()} for ${conv.requestedService} (${conv.contactName}).`,
      timestamp: now,
    };

    const notif: NotificationItem = {
      id: uid('not'),
      tenantId,
      category: 'booking',
      title: `Job Booked (+$${revenueAmount.toLocaleString()})`,
      body: `${conv.contactName} booked ${conv.requestedService}.`,
      timestamp: now,
      read: false,
      targetView: 'inbox',
      targetId: conversationId,
    };

    saveDatabase({
      ...db,
      conversations: db.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              status: 'booked',
              bookedRevenue: revenueAmount,
              unreadCount: 0,
              lastMessageAt: now,
              lastMessagePreview: `Booked Job ($${revenueAmount.toLocaleString()})`,
            }
          : c
      ),
      messages: [...db.messages, sysMsg],
      notifications: [notif, ...db.notifications],
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              stats: {
                ...t.stats,
                monthlyGainedRevenue: t.stats.monthlyGainedRevenue + revenueAmount,
                bookedJobsCount: t.stats.bookedJobsCount + 1,
              },
            }
          : t
      ),
    });
  },

  ingestMissedCall(
    tenantId: string,
    params: {
      callerName: string;
      callerPhone: string;
      inquiryText?: string;
      aiReplyOverride?: string;
    }
  ): Conversation {
    const db = loadDatabase();
    const tenant = db.tenants.find((t) => t.id === tenantId) ?? db.tenants[0];
    const now = new Date().toISOString();
    const callerName = params.callerName.trim() || params.callerPhone;
    const callerPhone = params.callerPhone.trim();
    const firstSvc = tenant.services[0];
    const convId = uid('conv');
    const aiText =
      params.aiReplyOverride ||
      interpolateCustomValues(tenant.missedCallScript, tenant.customValues);

    const newConv: Conversation = {
      id: convId,
      tenantId,
      contactName: callerName,
      contactPhone: callerPhone,
      channel: 'SMS',
      status: params.inquiryText ? 'needs_owner' : 'ai_handling',
      aiAutopilot: true,
      requestedService: firstSvc?.name || 'Service Estimate',
      estimatedValue: firstSvc?.defaultPrice || 0,
      unreadCount: 1,
      lastMessageAt: now,
      lastMessagePreview: params.inquiryText || `Pocket Desk AI: ${aiText}`,
    };

    const msgs: Message[] = [
      {
        id: uid('msg'),
        tenantId,
        conversationId: convId,
        sender: 'system',
        systemType: 'missed_call',
        body: `Missed Call Detected from ${callerPhone} (${callerName}) — Auto-text sent`,
        timestamp: now,
      },
      {
        id: uid('msg'),
        tenantId,
        conversationId: convId,
        sender: 'ai',
        body: aiText,
        timestamp: new Date(Date.now() + 1000).toISOString(),
      },
    ];

    if (params.inquiryText) {
      msgs.push({
        id: uid('msg'),
        tenantId,
        conversationId: convId,
        sender: 'inbound',
        body: params.inquiryText,
        timestamp: new Date(Date.now() + 2000).toISOString(),
      });
    }

    const notif: NotificationItem = {
      id: uid('not'),
      tenantId,
      category: 'alert',
      title: `Missed Call Caught: ${callerName}`,
      body: `Pocket Desk AI texted back for ${firstSvc?.name || 'job inquiry'}.`,
      timestamp: now,
      read: false,
      targetView: 'inbox',
      targetId: convId,
    };

    const contactRes = upsertContactInList(db.contacts, tenantId, {
      name: callerName,
      phone: callerPhone,
      tags: ['Missed Call', firstSvc?.name || 'Service Inquiry'],
      source: 'inbox',
      createdAt: now,
      conversationId: convId,
    });

    saveDatabase({
      ...db,
      conversations: [newConv, ...db.conversations],
      messages: [...db.messages, ...msgs],
      notifications: [notif, ...db.notifications],
      contacts: contactRes.contacts,
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              stats: {
                ...t.stats,
                missedCallsCaught: t.stats.missedCallsCaught + 1,
              },
            }
          : t
      ),
    });

    return newConv;
  },

  createConversationRequest(
    tenantId: string,
    input: {
      contactName: string;
      contactPhone: string;
      contactEmail?: string;
      channel?: Conversation['channel'];
      requestedService: string;
      estimatedValue: number;
      initialMessage?: string;
    }
  ): Conversation {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const convId = uid('conv');
    const preview =
      input.initialMessage?.trim() ||
      `New request: ${input.requestedService}`;

    const conv: Conversation = {
      id: convId,
      tenantId,
      contactName: input.contactName.trim(),
      contactPhone: input.contactPhone.trim(),
      contactEmail: input.contactEmail?.trim() || undefined,
      channel: input.channel || 'SMS',
      status: 'needs_owner',
      aiAutopilot: true,
      requestedService: input.requestedService.trim() || 'Service Estimate',
      estimatedValue: input.estimatedValue || 0,
      unreadCount: 1,
      lastMessageAt: now,
      lastMessagePreview: preview,
    };

    const nextMessages = [...db.messages];
    if (input.initialMessage?.trim()) {
      nextMessages.push({
        id: uid('msg'),
        tenantId,
        conversationId: convId,
        sender: 'inbound',
        body: input.initialMessage.trim(),
        timestamp: now,
      });
    }

    const notif: NotificationItem = {
      id: uid('not'),
      tenantId,
      category: 'reply',
      title:
        tenantId === 'hq'
          ? `New Outreach Thread: ${conv.contactName}`
          : `New Job Request: ${conv.contactName}`,
      body: preview,
      timestamp: now,
      read: false,
      targetView: 'inbox',
      targetId: convId,
    };

    const contactRes = upsertContactInList(db.contacts, tenantId, {
      name: conv.contactName,
      phone: conv.contactPhone,
      email: conv.contactEmail,
      tags: [conv.requestedService].filter(Boolean),
      source: conv.channel === 'Web' ? 'website' : 'inbox',
      createdAt: now,
      conversationId: convId,
    });

    saveDatabase({
      ...db,
      conversations: [conv, ...db.conversations],
      messages: nextMessages,
      notifications: [notif, ...db.notifications],
      contacts: contactRes.contacts,
    });

    return conv;
  },

  addHQProspect(input: {
    businessName: string;
    vertical: BusinessVertical;
    city: string;
    phone: string;
    magicConfigUrl: string;
  }): Conversation {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const convId = uid('hq-conv');

    const conv: Conversation = {
      id: convId,
      tenantId: 'hq',
      contactName: input.businessName,
      contactPhone: input.phone || '',
      channel: 'SMS',
      status: 'estimate_sent',
      aiAutopilot: true,
      requestedService: 'Full Pocket Desk OS ($449/mo)',
      estimatedValue: 449,
      unreadCount: 0,
      lastMessageAt: now,
      lastMessagePreview: `Magic Link prepared for ${input.businessName} (${input.city})`,
      prospectAudit: {
        businessName: input.businessName,
        vertical: input.vertical,
        city: input.city,
        googleReviewsCount: 0,
        googleRating: 0,
        estimatedMissedCallsPerWeek: 0,
        responseGapSummary: 'Pending live missed-call & response audit.',
        reviewGapSummary: 'Pending Google Business review audit.',
        magicConfigUrl: input.magicConfigUrl,
        stage: 'magic_link_sent',
      },
    };

    const msg: Message = {
      id: uid('msg'),
      tenantId: 'hq',
      conversationId: convId,
      sender: 'owner',
      body: `Hey ${input.businessName}! Built a live Pocket Desk workspace loaded with your ${input.city} services: ${input.magicConfigUrl}`,
      timestamp: now,
    };

    const notif: NotificationItem = {
      id: uid('not'),
      tenantId: 'hq',
      category: 'alert',
      title: `New Prospect Added: ${input.businessName}`,
      body: `Magic Link ready for ${input.city} (${input.vertical}).`,
      timestamp: now,
      read: false,
      targetView: 'inbox',
      targetId: convId,
    };

    const contactRes = upsertContactInList(db.contacts, 'hq', {
      name: input.businessName,
      phone: input.phone || '',
      companyOrCity: input.city,
      tags: ['Magic Link Sent', input.vertical],
      source: 'inbox',
      createdAt: now,
      conversationId: convId,
    });

    saveDatabase({
      ...db,
      conversations: [conv, ...db.conversations],
      messages: [...db.messages, msg],
      notifications: [notif, ...db.notifications],
      contacts: contactRes.contacts,
    });

    return conv;
  },

  promoteProspectToSubAccount(conversationId: string): Tenant | null {
    const db = loadDatabase();
    const conv = db.conversations.find(
      (c) => c.tenantId === 'hq' && c.id === conversationId
    );
    if (!conv || !conv.prospectAudit) return null;

    if (conv.prospectAudit.promotedTenantId) {
      return (
        db.tenants.find((t) => t.id === conv.prospectAudit?.promotedTenantId) ?? null
      );
    }

    const snap =
      db.snapshots.find((s) => s.vertical === conv.prospectAudit?.vertical) ??
      db.snapshots[0];

    const created = this.createSubAccountFromConfig(
      {
        businessName: conv.prospectAudit.businessName,
        vertical: conv.prospectAudit.vertical,
        city: conv.prospectAudit.city,
        phone: conv.contactPhone,
        brandTone: snap.brandTone,
        topServices: snap.services.map((s) => ({
          name: s.name,
          priceRange: s.priceRange,
          defaultPrice: s.defaultPrice,
          durationMins: s.durationMins,
        })),
        customMissedCallScript: snap.missedCallScript,
        sampleJobRequests: [
          {
            contactName: 'Samira K.',
            contactPhone: '+1 (403) 555-0720',
            service: snap.services[0]?.name || 'Primary Service',
            estimatedValue: snap.services[0]?.defaultPrice || 280,
            inboundMessage: 'Hi! Saw your quick text — do you have any openings tomorrow morning?',
          },
        ],
      },
      { planTier: 'full_os', snapshotId: snap.id }
    );

    const latestDb = loadDatabase();
    saveDatabase({
      ...latestDb,
      conversations: latestDb.conversations.map((c) =>
        c.id === conversationId && c.prospectAudit
          ? {
              ...c,
              status: 'booked',
              prospectAudit: {
                ...c.prospectAudit,
                stage: 'closed_won',
                promotedTenantId: created.id,
              },
            }
          : c
      ),
      notifications: [
        {
          id: uid('not'),
          tenantId: 'hq',
          category: 'booking',
          title: `Promoted to Sub-Account: ${created.name}`,
          body: `Active on Full OS ($449/mo) with ${snap.name}.`,
          timestamp: new Date().toISOString(),
          read: false,
        },
        ...latestDb.notifications,
      ],
    });

    return created;
  },

  // --- NOTIFICATIONS ---
  getNotifications(tenantId: string): NotificationItem[] {
    return loadDatabase()
      .notifications.filter((n) => n.tenantId === tenantId)
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  },

  addNotification(
    tenantId: string,
    item: Omit<NotificationItem, 'id' | 'tenantId' | 'timestamp' | 'read'>
  ): NotificationItem {
    const db = loadDatabase();
    const created: NotificationItem = {
      ...item,
      id: uid('not'),
      tenantId,
      timestamp: new Date().toISOString(),
      read: false,
    };
    saveDatabase({
      ...db,
      notifications: [created, ...db.notifications],
    });
    return created;
  },

  markNotificationRead(notificationId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      notifications: db.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    });
  },

  markAllNotificationsRead(tenantId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      notifications: db.notifications.map((n) =>
        n.tenantId === tenantId ? { ...n, read: true } : n
      ),
    });
  },

  // --- TASKS ---
  getTasks(tenantId: string): TaskItem[] {
    return loadDatabase().tasks.filter((t) => t.tenantId === tenantId);
  },

  addTask(
    tenantId: string,
    input: {
      title: string;
      priority?: 'high' | 'medium' | 'low';
      dueTime?: string;
      group?: 'due_today' | 'upcoming';
      contactName?: string;
      conversationId?: string;
    }
  ): TaskItem {
    const db = loadDatabase();
    const task: TaskItem = {
      id: uid('tsk'),
      tenantId,
      title: input.title,
      group: input.group || 'due_today',
      priority: input.priority || 'medium',
      dueTime: input.dueTime || 'Today',
      contactName: input.contactName,
      conversationId: input.conversationId,
      completed: false,
    };
    saveDatabase({
      ...db,
      tasks: [task, ...db.tasks],
    });
    return task;
  },

  toggleTaskCompleted(taskId: string): TaskItem | undefined {
    const db = loadDatabase();
    let updated: TaskItem | undefined;
    saveDatabase({
      ...db,
      tasks: db.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextCompleted = !t.completed;
        updated = {
          ...t,
          completed: nextCompleted,
          group: nextCompleted ? 'completed' : 'due_today',
        };
        return updated;
      }),
    });
    return updated;
  },

  // --- CALENDAR & BOOKING ---
  getAvailabilityRule(tenantId: string): AvailabilityRule {
    const db = loadDatabase();
    const existing = db.availabilityRules.find((r) => r.tenantId === tenantId);
    if (existing) {
      return {
        ...existing,
        lookBusyEnabled: Boolean(existing.lookBusyEnabled),
        lookBusyVisiblePct: clampLookBusyPct(existing.lookBusyVisiblePct),
      };
    }
    return {
      tenantId,
      timezone: 'America/Edmonton',
      slotDurationMins: 60,
      bufferMins: 15,
      weeklyHours: createDefaultWeeklyHours(),
      lookBusyEnabled: false,
      lookBusyVisiblePct: DEFAULT_LOOK_BUSY_PCT,
    };
  },

  saveAvailabilityRule(rule: AvailabilityRule): void {
    const db = loadDatabase();
    const normalized: AvailabilityRule = {
      ...rule,
      lookBusyEnabled: Boolean(rule.lookBusyEnabled),
      lookBusyVisiblePct: clampLookBusyPct(rule.lookBusyVisiblePct),
    };
    const exists = db.availabilityRules.some(
      (r) => r.tenantId === normalized.tenantId
    );
    saveDatabase({
      ...db,
      availabilityRules: exists
        ? db.availabilityRules.map((r) =>
            r.tenantId === normalized.tenantId ? normalized : r
          )
        : [...db.availabilityRules, normalized],
    });
  },

  getLookBusySettings(tenantId: string): {
    lookBusyEnabled: boolean;
    lookBusyVisiblePct: number;
  } {
    const rule = this.getAvailabilityRule(tenantId);
    return {
      lookBusyEnabled: Boolean(rule.lookBusyEnabled),
      lookBusyVisiblePct: clampLookBusyPct(rule.lookBusyVisiblePct),
    };
  },

  updateLookBusySettings(
    tenantId: string,
    patch: { lookBusyEnabled?: boolean; lookBusyVisiblePct?: number }
  ): AvailabilityRule {
    const current = this.getAvailabilityRule(tenantId);
    const updated: AvailabilityRule = {
      ...current,
      lookBusyEnabled:
        typeof patch.lookBusyEnabled === 'boolean'
          ? patch.lookBusyEnabled
          : Boolean(current.lookBusyEnabled),
      lookBusyVisiblePct:
        typeof patch.lookBusyVisiblePct === 'number'
          ? clampLookBusyPct(patch.lookBusyVisiblePct)
          : clampLookBusyPct(current.lookBusyVisiblePct),
    };
    this.saveAvailabilityRule(updated);
    return updated;
  },

  previewLookBusySlots(
    tenantId: string,
    dateStr: string,
    slots: { startsAt: string; endsAt: string; label: string }[],
    enabled: boolean,
    visiblePct: number
  ): {
    visible: { startsAt: string; endsAt: string; label: string }[];
    hidden: { startsAt: string; endsAt: string; label: string }[];
  } {
    return partitionLookBusySlots(tenantId, dateStr, slots, enabled, visiblePct);
  },

  getAppointments(tenantId: string): Appointment[] {
    return loadDatabase()
      .appointments.filter((a) => a.tenantId === tenantId)
      .sort((a, b) => (a.startsAt > b.startsAt ? 1 : -1));
  },

  getAvailableSlotsForDate(
    tenantId: string,
    dateStr: string,
    durationOverride?: number
  ): { startsAt: string; endsAt: string; label: string }[] {
    const rule = this.getAvailabilityRule(tenantId);
    const appointments = this.getAppointments(tenantId);
    const integration = this.getWorkspaceIntegration(tenantId);
    const busyWindows =
      integration.googleCalendar.connected && integration.googleCalendar.twoWaySync
        ? integration.googleCalendar.busyWindows
        : [];
    return computeConflictFreeSlots(
      rule,
      appointments,
      dateStr,
      durationOverride,
      busyWindows
    );
  },

  getPublicAvailableSlotsForDate(
    tenantId: string,
    dateStr: string,
    durationOverride?: number,
    customerPostal?: string
  ): { startsAt: string; endsAt: string; label: string; clustered?: boolean }[] {
    const rawSlots = this.getAvailableSlotsForDate(
      tenantId,
      dateStr,
      durationOverride
    );
    const rule = this.getAvailabilityRule(tenantId);
    const appointments = this.getAppointments(tenantId);
    const clusterMatch =
      Boolean(rule.clusterModeEnabled) &&
      dateHasClusterMatch(appointments, dateStr, customerPostal);

    if (clusterMatch) {
      return rawSlots.map((slot) => ({ ...slot, clustered: true }));
    }

    if (rule.clusterModeEnabled && customerPostal?.trim()) {
      // Narrow scattered days to keep crews clustered in the same neighborhood
      const narrowed = partitionLookBusySlots(
        tenantId,
        dateStr,
        rawSlots,
        true,
        Math.min(clampLookBusyPct(rule.lookBusyVisiblePct), 40)
      ).visible;
      return narrowed;
    }

    if (!rule.lookBusyEnabled) {
      return rawSlots;
    }
    return partitionLookBusySlots(
      tenantId,
      dateStr,
      rawSlots,
      true,
      clampLookBusyPct(rule.lookBusyVisiblePct)
    ).visible;
  },

  bookAppointment(
    tenantId: string,
    input: {
      serviceId: string;
      serviceName: string;
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      startsAt: string;
      endsAt: string;
      price: number;
      depositPaid?: number;
      location?: string;
      postalCode?: string;
      isOutdoor?: boolean;
      notes?: string;
      status?: 'confirmed' | 'pending';
      conversationId?: string;
      portalToken?: string;
      meetLink?: string;
      googleEventId?: string;
    }
  ): { ok: true; appointment: Appointment } | { ok: false; error: string } {
    const db = loadDatabase();
    const sTime = new Date(input.startsAt).getTime();
    const eTime = new Date(input.endsAt).getTime();
    const rule = this.getAvailabilityRule(tenantId);
    const bufferMs = (rule.bufferMins || 0) * 60 * 1000;

    const conflict = db.appointments.some(
      (a) =>
        a.tenantId === tenantId &&
        a.status !== 'cancelled' &&
        new Date(a.startsAt).getTime() - bufferMs < eTime &&
        new Date(a.endsAt).getTime() + bufferMs > sTime
    );

    if (conflict) {
      return {
        ok: false,
        error: 'That slot overlaps an existing booking or travel buffer. Please pick another open time.',
      };
    }

    const integration = this.getWorkspaceIntegration(tenantId);
    if (integration.googleCalendar.connected && integration.googleCalendar.twoWaySync) {
      const busyConflict = integration.googleCalendar.busyWindows.some((w) => {
        const wStart = new Date(w.start).getTime();
        const wEnd = new Date(w.end).getTime();
        return wStart < eTime && wEnd > sTime;
      });
      if (busyConflict) {
        return {
          ok: false,
          error: 'That slot conflicts with a busy block on your connected Google Calendar.',
        };
      }
    }

    const resolvedMeetLink = input.meetLink || undefined;
    const finalStatus: 'confirmed' | 'pending' = input.status ?? 'confirmed';
    const statusLabel = finalStatus === 'pending' ? 'Pending' : 'Confirmed';

    const now = new Date().toISOString();
    let targetConvId = input.conversationId;
    let nextConversations = db.conversations;
    const nextMessages = [...db.messages];

    if (!targetConvId) {
      const existingConv = db.conversations.find(
        (c) =>
          c.tenantId === tenantId &&
          (c.contactPhone === input.customerPhone ||
            c.contactName.toLowerCase() === input.customerName.toLowerCase())
      );
      if (existingConv) {
        targetConvId = existingConv.id;
      } else {
        targetConvId = uid('conv');
        nextConversations = [
          {
            id: targetConvId,
            tenantId,
            contactName: input.customerName,
            contactPhone: input.customerPhone,
            contactEmail: input.customerEmail,
            channel: 'Web',
            status: 'booked',
            aiAutopilot: true,
            requestedService: input.serviceName,
            estimatedValue: input.price,
            bookedRevenue: input.price,
            unreadCount: 0,
            lastMessageAt: now,
            lastMessagePreview: `Appointment ${statusLabel}: ${input.serviceName}`,
          },
          ...nextConversations,
        ];
      }
    }

    const aptPortalToken = input.portalToken || uid('pt');
    const apt: Appointment = {
      id: uid('apt'),
      tenantId,
      title: `${input.serviceName} — ${input.customerName}`,
      serviceId: input.serviceId,
      serviceName: input.serviceName,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      status: finalStatus,
      price: input.price,
      depositPaid: input.depositPaid,
      location: input.location?.trim() || undefined,
      postalCode: input.postalCode?.trim().toUpperCase() || undefined,
      isOutdoor: input.isOutdoor ?? false,
      notes: input.notes,
      conversationId: targetConvId,
      portalToken: aptPortalToken,
      meetLink: resolvedMeetLink,
      googleEventId: input.googleEventId || undefined,
    };

    const formattedSlot = new Date(input.startsAt).toLocaleString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    nextConversations = nextConversations.map((c) =>
      c.id === targetConvId
        ? {
            ...c,
            status: 'booked',
            bookedRevenue: input.price,
            lastMessageAt: now,
            lastMessagePreview: `Appointment ${statusLabel} for ${formattedSlot}`,
          }
        : c
    );

    nextMessages.push({
      id: uid('msg'),
      tenantId,
      conversationId: targetConvId,
      sender: 'system',
      systemType: 'appointment_confirmed',
      body: `Appointment ${statusLabel}: ${input.serviceName} on ${formattedSlot}${
        input.location?.trim() ? ` @ ${input.location.trim()}` : ''
      }${
        input.depositPaid ? ` ($${input.depositPaid} deposit)` : ''
      }.${resolvedMeetLink ? ' Google Meet attached.' : ''}`,
      timestamp: now,
      meetLink: resolvedMeetLink,
    });

    const notif: NotificationItem = {
      id: uid('not'),
      tenantId,
      category: 'booking',
      title: `New Booking: ${input.customerName}`,
      body: `${input.serviceName} (${statusLabel.toLowerCase()}) for ${formattedSlot}.`,
      timestamp: now,
      read: false,
      targetView: 'calendar',
    };

    const prepTask: TaskItem = {
      id: uid('tsk'),
      tenantId,
      title: `Prep for ${input.customerName} (${input.serviceName})`,
      group: 'due_today',
      priority: 'medium',
      dueTime: formattedSlot,
      contactName: input.customerName,
      conversationId: targetConvId,
      completed: false,
    };

    const contactRes = upsertContactInList(db.contacts, tenantId, {
      name: input.customerName,
      phone: input.customerPhone,
      email: input.customerEmail,
      tags: [input.serviceName, 'Booked Appointment'].filter(Boolean),
      source: 'booking',
      createdAt: now,
      conversationId: targetConvId,
    });

    saveDatabase({
      ...db,
      appointments: [...db.appointments, apt],
      conversations: nextConversations,
      messages: nextMessages,
      notifications: [notif, ...db.notifications],
      tasks: [prepTask, ...db.tasks],
      contacts: contactRes.contacts,
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              stats: {
                ...t.stats,
                bookedJobsCount: t.stats.bookedJobsCount + 1,
                monthlyGainedRevenue: t.stats.monthlyGainedRevenue + input.price,
              },
            }
          : t
      ),
    });

    return { ok: true, appointment: apt };
  },

  removeAppointment(appointmentId: string): void {
    const db = loadDatabase();
    const target = db.appointments.find((a) => a.id === appointmentId);
    if (!target) return;
    saveDatabase({
      ...db,
      appointments: db.appointments.filter((a) => a.id !== appointmentId),
      tenants: db.tenants.map((t) =>
        t.id === target.tenantId
          ? {
              ...t,
              stats: {
                ...t.stats,
                bookedJobsCount: Math.max(0, t.stats.bookedJobsCount - 1),
                monthlyGainedRevenue: Math.max(
                  0,
                  t.stats.monthlyGainedRevenue - target.price
                ),
              },
            }
          : t
      ),
    });
  },

  rescheduleAppointment(
    tenantId: string,
    appointmentId: string,
    newStartsAt: string,
    newEndsAt: string
  ):
    | {
        ok: true;
        appointment: Appointment;
        previousStartsAt: string;
        previousEndsAt: string;
      }
    | { ok: false; error: string } {
    const db = loadDatabase();
    const target = db.appointments.find(
      (a) => a.tenantId === tenantId && a.id === appointmentId
    );
    if (!target) {
      return { ok: false, error: 'Appointment not found.' };
    }

    const sTime = new Date(newStartsAt).getTime();
    const eTime = new Date(newEndsAt).getTime();
    if (!Number.isFinite(sTime) || !Number.isFinite(eTime) || eTime <= sTime) {
      return { ok: false, error: 'Invalid time range selected.' };
    }

    const rule = this.getAvailabilityRule(tenantId);
    const bufferMs = (rule.bufferMins || 0) * 60 * 1000;

    const aptConflict = db.appointments.some(
      (a) =>
        a.tenantId === tenantId &&
        a.id !== appointmentId &&
        a.status !== 'cancelled' &&
        new Date(a.startsAt).getTime() - bufferMs < eTime &&
        new Date(a.endsAt).getTime() + bufferMs > sTime
    );

    if (aptConflict) {
      return {
        ok: false,
        error: 'That window conflicts with another booking or travel buffer.',
      };
    }

    const integration = this.getWorkspaceIntegration(tenantId);
    if (
      integration.googleCalendar.connected &&
      integration.googleCalendar.twoWaySync
    ) {
      const gCalConflict = integration.googleCalendar.busyWindows.some((w) => {
        const wStart = new Date(w.start).getTime();
        const wEnd = new Date(w.end).getTime();
        return wStart < eTime && wEnd > sTime;
      });
      if (gCalConflict) {
        return {
          ok: false,
          error: 'That window overlaps a busy block in Google Calendar.',
        };
      }
    }

    const previousStartsAt = target.startsAt;
    const previousEndsAt = target.endsAt;
    const updated: Appointment = {
      ...target,
      startsAt: newStartsAt,
      endsAt: newEndsAt,
    };

    const now = new Date().toISOString();
    const formattedSlot = new Date(newStartsAt).toLocaleString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    const nextMessages = [...db.messages];
    let nextConversations = db.conversations;
    if (target.conversationId) {
      nextMessages.push({
        id: uid('msg'),
        tenantId,
        conversationId: target.conversationId,
        sender: 'system',
        systemType: 'appointment_confirmed',
        body: `Booking Rescheduled: ${target.serviceName} moved to ${formattedSlot}.`,
        timestamp: now,
        meetLink: target.meetLink,
      });
      nextConversations = db.conversations.map((c) =>
        c.id === target.conversationId
          ? {
              ...c,
              lastMessageAt: now,
              lastMessagePreview: `Rescheduled to ${formattedSlot}`,
            }
          : c
      );
    }

    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId ? updated : a
      ),
      messages: nextMessages,
      conversations: nextConversations,
      notifications: [
        {
          id: uid('not'),
          tenantId,
          category: 'booking',
          title: `Rescheduled: ${target.customerName}`,
          body: `${target.serviceName} moved to ${formattedSlot}.`,
          timestamp: now,
          read: false,
          targetView: 'calendar',
        },
        ...db.notifications,
      ],
    });

    return {
      ok: true,
      appointment: updated,
      previousStartsAt,
      previousEndsAt,
    };
  },

  updateAppointmentStatus(
    appointmentId: string,
    status: Appointment['status']
  ): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId ? { ...a, status } : a
      ),
    });
  },

  initStandardAppointmentPrep(appointmentId: string, isHQ: boolean): void {
    const db = loadDatabase();
    const defaults = isHQ
      ? [
          { id: uid('prep'), text: 'Review prospect business & service vertical', done: false },
          { id: uid('prep'), text: 'Verify Google Meet / call link & audio', done: false },
          { id: uid('prep'), text: 'Prepare custom Magic Link & pricing tier', done: false },
          { id: uid('prep'), text: 'Send 2-hour reminder message', done: false },
        ]
      : [
          { id: uid('prep'), text: 'Confirm customer address, parking, or meeting link', done: false },
          { id: uid('prep'), text: 'Verify tools, supplies, & crew assignment', done: false },
          { id: uid('prep'), text: 'Review quoted service scope & deposit status', done: false },
          { id: uid('prep'), text: 'Send arrival / reminder message before start', done: false },
        ];
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId ? { ...a, prepChecklist: defaults } : a
      ),
    });
  },

  addAppointmentPrepItem(appointmentId: string, text: string): void {
    const trimmed = text.trim();
    if (!trimmed) return;
    const db = loadDatabase();
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              prepChecklist: [
                ...(a.prepChecklist ?? []),
                { id: uid('prep'), text: trimmed, done: false },
              ],
            }
          : a
      ),
    });
  },

  toggleAppointmentPrepItem(appointmentId: string, itemId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              prepChecklist: (a.prepChecklist ?? []).map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item
              ),
            }
          : a
      ),
    });
  },

  removeAppointmentPrepItem(appointmentId: string, itemId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              prepChecklist: (a.prepChecklist ?? []).filter(
                (item) => item.id !== itemId
              ),
            }
          : a
      ),
    });
  },

  updateAppointmentPrepNotes(appointmentId: string, prepNotes: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId ? { ...a, prepNotes } : a
      ),
    });
  },

  updateAppointmentPrepBrief(appointmentId: string, prepBrief: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId ? { ...a, prepBrief } : a
      ),
    });
  },

  // --- ESTIMATES & TEXT-TO-PAY ---
  getEstimates(tenantId: string): EstimateInvoice[] {
    return loadDatabase().estimates.filter((e) => e.tenantId === tenantId);
  },

  createAndSendEstimate(
    tenantId: string,
    input: {
      conversationId: string;
      customerName: string;
      serviceName: string;
      amount: number;
      lineItems?: EstimateLineItem[];
      tiers?: EstimateTier[];
      isDeposit?: boolean;
      depositPct?: number;
      paymentLink?: string;
      appointmentId?: string;
      photoQuoteSummary?: string;
      portalToken?: string;
    }
  ): EstimateInvoice {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const linkedApt = input.appointmentId
      ? db.appointments.find((a) => a.id === input.appointmentId)
      : undefined;
    const resolvedPortalToken =
      input.portalToken || linkedApt?.portalToken || uid('pt');
    const estimate: EstimateInvoice = {
      id: uid('est'),
      tenantId,
      conversationId: input.conversationId,
      appointmentId: input.appointmentId,
      customerName: input.customerName,
      serviceName: input.serviceName,
      amount: input.amount,
      status: 'sent',
      createdAt: now,
      lineItems: input.lineItems,
      tiers: input.tiers,
      portalToken: resolvedPortalToken,
      isDeposit: input.isDeposit,
      depositPct: input.depositPct,
      paymentLink: input.paymentLink,
      photoQuoteSummary: input.photoQuoteSummary,
    };

    const tierLabel =
      input.tiers && input.tiers.length > 0
        ? ` (${input.tiers.length}-Tier Proposal)`
        : input.isDeposit
        ? ` (${input.depositPct || 20}% Deposit Invoice)`
        : '';

    const sysMsg: Message = {
      id: uid('msg'),
      tenantId,
      conversationId: input.conversationId,
      sender: 'system',
      systemType: 'payment_link_sent',
      estimateId: estimate.id,
      body: `Text-to-Pay Estimate Sent${tierLabel}: $${input.amount.toLocaleString()} for ${input.serviceName} (${input.customerName}).`,
      timestamp: now,
    };

    saveDatabase({
      ...db,
      estimates: [estimate, ...db.estimates],
      messages: input.conversationId ? [...db.messages, sysMsg] : db.messages,
      conversations: input.conversationId
        ? db.conversations.map((c) =>
            c.id === input.conversationId
              ? {
                  ...c,
                  status: 'estimate_sent',
                  estimatedValue: input.amount,
                  lastMessageAt: now,
                  lastMessagePreview: `Sent $${input.amount.toLocaleString()} ${
                    input.tiers?.length ? '3-tier proposal' : input.isDeposit ? 'deposit invoice' : 'Text-to-Pay link'
                  }`,
                }
              : c
          )
        : db.conversations,
      appointments: linkedApt
        ? db.appointments.map((a) =>
            a.id === linkedApt.id && !a.portalToken
              ? { ...a, portalToken: resolvedPortalToken }
              : a
          )
        : db.appointments,
    });

    return estimate;
  },

  createDepositInvoice(
    tenantId: string,
    input: {
      appointment: Appointment;
      depositPct: number;
      amount: number;
      paymentLink?: string;
    }
  ): EstimateInvoice {
    return this.createAndSendEstimate(tenantId, {
      conversationId: input.appointment.conversationId || '',
      appointmentId: input.appointment.id,
      customerName: input.appointment.customerName,
      serviceName: `${input.appointment.serviceName} — ${input.depositPct}% Booking Deposit`,
      amount: input.amount,
      isDeposit: true,
      depositPct: input.depositPct,
      paymentLink: input.paymentLink,
      portalToken: input.appointment.portalToken || uid('pt'),
    });
  },

  ensureAppointmentPortalToken(appointmentId: string): string | undefined {
    const db = loadDatabase();
    const apt = db.appointments.find((a) => a.id === appointmentId);
    if (!apt) return undefined;
    if (apt.portalToken) return apt.portalToken;
    const token = uid('pt');
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId ? { ...a, portalToken: token } : a
      ),
    });
    return token;
  },

  getPortalDataByToken(token: string): PortalData | null {
    if (!token) return null;
    const db = loadDatabase();
    const appointment = db.appointments.find((a) => a.portalToken === token);
    const matchingEstimates = db.estimates.filter(
      (e) =>
        e.portalToken === token ||
        (appointment && e.appointmentId === appointment.id)
    );
    const tenantId = appointment?.tenantId || matchingEstimates[0]?.tenantId;
    if (!tenantId) return null;
    const tenant = db.tenants.find((t) => t.id === tenantId);
    if (!tenant) return null;
    const rule = this.getAvailabilityRule(tenantId);
    const defaultGateway =
      db.paymentGateways.find((g) => g.isDefault && g.status === 'connected') ||
      db.paymentGateways.find((g) => g.status === 'connected');
    const paymentLink =
      matchingEstimates.find((e) => e.paymentLink)?.paymentLink ||
      defaultGateway?.checkoutBaseUrl ||
      undefined;

    return {
      token,
      tenant: {
        id: tenant.id,
        slug: tenant.slug,
        name: tenant.name,
        vertical: tenant.vertical,
        city: tenant.city,
        phone: tenant.phone,
        email: tenant.customValues.email || db.agencySettings.supportEmail,
        reviewLink: tenant.customValues.review_link || '',
        rescheduleWindowHours: rule.rescheduleWindowHours ?? 24,
      },
      appointment,
      estimates: matchingEstimates,
      paymentLink,
      paymentLabel: defaultGateway?.label || 'Pay Securely',
    };
  },

  approveEstimateViaPortal(
    token: string,
    estimateId: string,
    tierId: string | undefined,
    signerName: string
  ): { ok: true; estimate: EstimateInvoice } | { ok: false; error: string } {
    const db = loadDatabase();
    const target = db.estimates.find(
      (e) => e.id === estimateId && (e.portalToken === token || (e.appointmentId && db.appointments.some((a) => a.id === e.appointmentId && a.portalToken === token)))
    );
    if (!target) return { ok: false, error: 'Estimate not found for this portal link.' };

    const selectedTier = tierId
      ? target.tiers?.find((t) => t.id === tierId)
      : undefined;
    const approvedAmount = selectedTier ? selectedTier.total : target.amount;
    const now = new Date().toISOString();
    const updatedEstimate: EstimateInvoice = {
      ...target,
      status: 'approved',
      selectedTierId: tierId,
      amount: approvedAmount,
      approvedByName: signerName.trim(),
      approvedAt: now,
    };

    const sysMsg: Message | null = target.conversationId
      ? {
          id: uid('msg'),
          tenantId: target.tenantId,
          conversationId: target.conversationId,
          sender: 'system',
          systemType: 'estimate_approved',
          body: `Estimate Approved & Signed by ${signerName.trim()}${
            selectedTier ? ` — ${selectedTier.name} Option` : ''
          } ($${approvedAmount.toLocaleString()}).`,
          timestamp: now,
        }
      : null;

    saveDatabase({
      ...db,
      estimates: db.estimates.map((e) =>
        e.id === target.id ? updatedEstimate : e
      ),
      messages: sysMsg ? [...db.messages, sysMsg] : db.messages,
      conversations: target.conversationId
        ? db.conversations.map((c) =>
            c.id === target.conversationId
              ? {
                  ...c,
                  estimatedValue: approvedAmount,
                  lastMessageAt: now,
                  lastMessagePreview: `Estimate approved by ${signerName.trim()} ($${approvedAmount.toLocaleString()})`,
                }
              : c
          )
        : db.conversations,
      notifications: [
        {
          id: uid('not'),
          tenantId: target.tenantId,
          category: 'booking',
          title: `Estimate Approved: ${signerName.trim()}`,
          body: `${target.serviceName}${
            selectedTier ? ` (${selectedTier.name})` : ''
          } — $${approvedAmount.toLocaleString()}.`,
          timestamp: now,
          read: false,
          targetView: 'quote_to_cash',
        },
        ...db.notifications,
      ],
    });

    return { ok: true, estimate: updatedEstimate };
  },

  setJobOnMyWay(
    tenantId: string,
    appointmentId: string,
    etaMins: number,
    techName?: string,
    portalUrl?: string
  ): Appointment | undefined {
    const db = loadDatabase();
    const apt = db.appointments.find(
      (a) => a.id === appointmentId && a.tenantId === tenantId
    );
    if (!apt) return undefined;
    const token = apt.portalToken || uid('pt');
    const resolvedTech = techName?.trim() || 'Our crew';
    const updated: Appointment = {
      ...apt,
      status: 'on_my_way',
      etaMins,
      techName: resolvedTech,
      portalToken: token,
    };
    const now = new Date().toISOString();
    const linkText = portalUrl ? ` Track live: ${portalUrl}` : '';
    const smsBody = `Hey ${apt.customerName.split(' ')[0]}! ${resolvedTech} is on the way for your ${apt.serviceName} — ETA ${etaMins} mins.${linkText}`;

    const newMsgs: Message[] = apt.conversationId
      ? [
          {
            id: uid('msg'),
            tenantId,
            conversationId: apt.conversationId,
            sender: 'system',
            systemType: 'on_my_way',
            body: `On My Way sent — ${resolvedTech}, ETA ${etaMins} mins.`,
            timestamp: now,
          },
          {
            id: uid('msg'),
            tenantId,
            conversationId: apt.conversationId,
            sender: 'owner',
            channel: 'SMS',
            body: smsBody,
            timestamp: new Date(Date.now() + 200).toISOString(),
          },
        ]
      : [];

    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId ? updated : a
      ),
      messages: [...db.messages, ...newMsgs],
      conversations: apt.conversationId
        ? db.conversations.map((c) =>
            c.id === apt.conversationId
              ? {
                  ...c,
                  lastMessageAt: now,
                  lastMessagePreview: `On My Way — ETA ${etaMins} mins`,
                }
              : c
          )
        : db.conversations,
      notifications: [
        {
          id: uid('not'),
          tenantId,
          category: 'booking',
          title: `On My Way: ${apt.customerName}`,
          body: `${resolvedTech} heading out — ETA ${etaMins} mins.`,
          timestamp: now,
          read: false,
          targetView: 'jobs_reviews',
        },
        ...db.notifications,
      ],
    });

    return updated;
  },

  updateJobPhotos(
    appointmentId: string,
    patch: { beforePhotos?: string[]; afterPhotos?: string[] }
  ): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              beforePhotos: patch.beforePhotos ?? a.beforePhotos,
              afterPhotos: patch.afterPhotos ?? a.afterPhotos,
            }
          : a
      ),
    });
  },

  submitPortalReviewFeedback(
    token: string,
    rating: number,
    comment: string
  ): { ok: true; privateShield: boolean; reviewLink?: string } | { ok: false; error: string } {
    const db = loadDatabase();
    const apt = db.appointments.find((a) => a.portalToken === token);
    if (!apt) return { ok: false, error: 'Job portal record not found.' };
    const tenant = db.tenants.find((t) => t.id === apt.tenantId);
    if (!tenant) return { ok: false, error: 'Business not found.' };
    const safeRating = Math.max(1, Math.min(5, Math.round(rating)));
    const privateShield = safeRating <= 3;
    const now = new Date().toISOString();

    const feedback = {
      rating: safeRating,
      comment: comment.trim(),
      createdAt: now,
      privateShield,
      publishedToSite: false,
    };

    if (privateShield) {
      let convId = apt.conversationId;
      let nextConversations = db.conversations;
      if (!convId) {
        convId = uid('conv');
        nextConversations = [
          {
            id: convId,
            tenantId: apt.tenantId,
            contactName: apt.customerName,
            contactPhone: apt.customerPhone,
            channel: 'Web',
            status: 'needs_owner',
            aiAutopilot: false,
            requestedService: apt.serviceName,
            estimatedValue: apt.price,
            unreadCount: 1,
            lastMessageAt: now,
            lastMessagePreview: `Private Feedback (${safeRating}★): ${comment.trim()}`,
          },
          ...nextConversations,
        ];
      }

      const internalNote: Message = {
        id: uid('msg'),
        tenantId: apt.tenantId,
        conversationId: convId,
        sender: 'owner',
        channel: 'Internal Note',
        systemType: 'private_feedback',
        body: `⚠️ Private Feedback Shield (${safeRating}/5 stars) from ${apt.customerName}: "${comment.trim() || 'No comment provided'}" — Routed privately instead of Google.`,
        timestamp: now,
      };

      saveDatabase({
        ...db,
        appointments: db.appointments.map((a) =>
          a.id === apt.id ? { ...a, reviewFeedback: feedback, conversationId: convId } : a
        ),
        conversations: nextConversations.map((c) =>
          c.id === convId
            ? {
                ...c,
                status: 'needs_owner',
                unreadCount: c.unreadCount + 1,
                lastMessageAt: now,
                lastMessagePreview: `Private Feedback (${safeRating}★) — follow up needed`,
              }
            : c
        ),
        messages: [...db.messages, internalNote],
        notifications: [
          {
            id: uid('not'),
            tenantId: apt.tenantId,
            category: 'alert',
            title: `Private Feedback Shield (${safeRating}★): ${apt.customerName}`,
            body: comment.trim() || 'Customer requested private follow-up before posting publicly.',
            timestamp: now,
            read: false,
            targetView: 'inbox',
            targetId: convId,
          },
          ...db.notifications,
        ],
      });

      return { ok: true, privateShield: true };
    }

    const newReview: GoogleReview = {
      id: uid('rev'),
      tenantId: apt.tenantId,
      authorName: apt.customerName,
      rating: safeRating,
      comment:
        comment.trim() ||
        `Great ${apt.serviceName} experience with ${tenant.name}!`,
      date: now.split('T')[0],
      replied: false,
      publishedToSite: false,
    };

    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === apt.id ? { ...a, reviewFeedback: feedback } : a
      ),
      googleReviews: [newReview, ...db.googleReviews],
      tenants: db.tenants.map((t) =>
        t.id === apt.tenantId
          ? {
              ...t,
              stats: {
                ...t.stats,
                fiveStarReviewsCount:
                  safeRating === 5
                    ? t.stats.fiveStarReviewsCount + 1
                    : t.stats.fiveStarReviewsCount,
              },
            }
          : t
      ),
      notifications: [
        {
          id: uid('not'),
          tenantId: apt.tenantId,
          category: 'booking',
          title: `${safeRating}-Star Feedback: ${apt.customerName}`,
          body: `Prompted to post on Google Review link.`,
          timestamp: now,
          read: false,
          targetView: 'jobs_reviews',
        },
        ...db.notifications,
      ],
    });

    return {
      ok: true,
      privateShield: false,
      reviewLink: tenant.customValues.review_link,
    };
  },

  toggleReviewPublishToSite(reviewId: string, published: boolean): void {
    const db = loadDatabase();
    const review = db.googleReviews.find((r) => r.id === reviewId);
    if (!review) return;
    saveDatabase({
      ...db,
      googleReviews: db.googleReviews.map((r) =>
        r.id === reviewId ? { ...r, publishedToSite: published } : r
      ),
      landingPages: published
        ? db.landingPages.map((p) =>
            p.tenantId === review.tenantId ? { ...p, showReviews: true } : p
          )
        : db.landingPages,
    });
  },

  updateMessageTranslation(
    messageId: string,
    translatedText: string,
    originalLanguage?: string
  ): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      messages: db.messages.map((m) =>
        m.id === messageId
          ? { ...m, translatedText, originalLanguage: originalLanguage || m.originalLanguage }
          : m
      ),
    });
  },

  logBlockedSpamCall(tenantId: string, phone: string, reason: string): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      executionLogs: [
        {
          id: uid('log'),
          tenantId,
          category: 'automation',
          action: 'Spam Guard Blocked Missed Call',
          actor: 'AI Spam Guard',
          status: 'warning',
          summary: `Blocked SMS text-back to ${phone} — ${reason}`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
  },

  logRainoutSmsQueue(
    tenantId: string,
    items: { appointmentId: string; message: string }[]
  ): { createdMessageIds: string[]; previousStatuses: Record<string, Appointment['status']> } {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const createdMessageIds: string[] = [];
    const previousStatuses: Record<string, Appointment['status']> = {};
    const nextMessages = [...db.messages];
    const nextConversations = [...db.conversations];

    for (const item of items) {
      const apt = db.appointments.find(
        (a) => a.id === item.appointmentId && a.tenantId === tenantId
      );
      if (!apt) continue;
      previousStatuses[apt.id] = apt.status;
      if (apt.conversationId) {
        const msgId = uid('msg');
        createdMessageIds.push(msgId);
        nextMessages.push({
          id: msgId,
          tenantId,
          conversationId: apt.conversationId,
          sender: 'owner',
          channel: 'SMS',
          body: item.message,
          timestamp: now,
        });
        const idx = nextConversations.findIndex((c) => c.id === apt.conversationId);
        if (idx >= 0) {
          nextConversations[idx] = {
            ...nextConversations[idx],
            lastMessageAt: now,
            lastMessagePreview: `Rainout reschedule SMS queued`,
          };
        }
      }
    }

    saveDatabase({
      ...db,
      messages: nextMessages,
      conversations: nextConversations,
      notifications: [
        {
          id: uid('not'),
          tenantId,
          category: 'alert',
          title: `Rainout Reschedule Queued (${items.length} job${items.length === 1 ? '' : 's'})`,
          body: `Sent reschedule SMS links to affected outdoor bookings.`,
          timestamp: now,
          read: false,
          targetView: 'calendar',
        },
        ...db.notifications,
      ],
      executionLogs: [
        {
          id: uid('log'),
          tenantId,
          category: 'messaging',
          action: 'Weather Rainout Bulk Reschedule',
          actor: 'Owner',
          status: 'success',
          summary: `Queued reschedule SMS with portal links for ${items.length} outdoor job(s).`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });

    return { createdMessageIds, previousStatuses };
  },

  revertRainoutSmsQueue(createdMessageIds: string[]): void {
    const db = loadDatabase();
    const removeSet = new Set(createdMessageIds);
    saveDatabase({
      ...db,
      messages: db.messages.filter((m) => !removeSet.has(m.id)),
    });
  },

  markEstimatePaid(tenantId: string, estimateId: string): void {
    const db = loadDatabase();
    const target = db.estimates.find((e) => e.id === estimateId);
    if (!target || target.status === 'paid') return;
    const now = new Date().toISOString();

    saveDatabase({
      ...db,
      estimates: db.estimates.map((e) =>
        e.id === estimateId ? { ...e, status: 'paid', paidAt: now } : e
      ),
      appointments: target.appointmentId && target.isDeposit
        ? db.appointments.map((a) =>
            a.id === target.appointmentId
              ? { ...a, depositPaid: target.amount, status: a.status === 'pending' ? 'confirmed' : a.status }
              : a
          )
        : db.appointments,
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              stats: {
                ...t.stats,
                monthlyGainedRevenue: t.stats.monthlyGainedRevenue + target.amount,
                bookedJobsCount: target.isDeposit
                  ? t.stats.bookedJobsCount
                  : t.stats.bookedJobsCount + 1,
              },
            }
          : t
      ),
      notifications: [
        {
          id: uid('not'),
          tenantId,
          category: 'booking',
          title: `Text-to-Pay Paid (+$${target.amount.toLocaleString()})`,
          body: `${target.customerName} paid for ${target.serviceName}.`,
          timestamp: now,
          read: false,
          targetView: 'quote_to_cash',
        },
        ...db.notifications,
      ],
    });
  },

  // --- QUICK QUOTE SUBMISSION ---
  submitQuickQuote(
    tenantId: string,
    input: {
      customerName: string;
      customerPhone: string;
      serviceName: string;
      estimatedValue: number;
      notes: string;
      aiConfirmationText: string;
    }
  ): Conversation {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const convId = uid('conv');
    const conv: Conversation = {
      id: convId,
      tenantId,
      contactName: input.customerName,
      contactPhone: input.customerPhone,
      channel: 'Web',
      status: 'needs_owner',
      aiAutopilot: true,
      requestedService: input.serviceName,
      estimatedValue: input.estimatedValue,
      unreadCount: 1,
      lastMessageAt: now,
      lastMessagePreview: `Quick Quote: ${input.serviceName} — ${input.notes}`,
    };

    const msgs: Message[] = [
      {
        id: uid('msg'),
        tenantId,
        conversationId: convId,
        sender: 'inbound',
        body: `Quick Quote Request (${input.serviceName} · Est. $${input.estimatedValue}): ${input.notes}`,
        timestamp: now,
      },
      {
        id: uid('msg'),
        tenantId,
        conversationId: convId,
        sender: 'ai',
        body: input.aiConfirmationText,
        timestamp: new Date(Date.now() + 1000).toISOString(),
      },
    ];

    const notif: NotificationItem = {
      id: uid('not'),
      tenantId,
      category: 'reply',
      title: `New Job Request: ${input.customerName}`,
      body: `${input.serviceName} (~$${input.estimatedValue}) via Quick Quote Form.`,
      timestamp: now,
      read: false,
      targetView: 'inbox',
      targetId: convId,
    };

    const contactRes = upsertContactInList(db.contacts, tenantId, {
      name: input.customerName,
      phone: input.customerPhone,
      tags: [input.serviceName, 'Quote Request'].filter(Boolean),
      source: 'website',
      createdAt: now,
      conversationId: convId,
    });

    saveDatabase({
      ...db,
      conversations: [conv, ...db.conversations],
      messages: [...db.messages, ...msgs],
      notifications: [notif, ...db.notifications],
      contacts: contactRes.contacts,
    });

    return conv;
  },

  // --- REACTIVATION, CREW, CLUBS, REVIEWS, SNIPPETS, CAMPAIGNS ---
  getReactivationContacts(tenantId: string): ReactivationContact[] {
    return loadDatabase().reactivationContacts.filter((r) => r.tenantId === tenantId);
  },

  addReactivationContact(
    tenantId: string,
    input: Omit<ReactivationContact, 'id' | 'tenantId' | 'status'>
  ): ReactivationContact {
    const db = loadDatabase();
    const created: ReactivationContact = {
      ...input,
      id: uid('react'),
      tenantId,
      status: 'idle',
    };
    saveDatabase({
      ...db,
      reactivationContacts: [created, ...db.reactivationContacts],
    });
    return created;
  },

  runReactivationBlast(tenantId: string): number {
    const db = loadDatabase();
    let count = 0;
    const nextContacts = db.reactivationContacts.map((r) => {
      if (r.tenantId === tenantId && r.status === 'idle') {
        count++;
        return { ...r, status: 'messaged' as const };
      }
      return r;
    });
    saveDatabase({
      ...db,
      reactivationContacts: nextContacts,
      notifications: [
        {
          id: uid('not'),
          tenantId,
          category: 'alert',
          title: `Win-Back SMS Blast Sent (${count} past customers)`,
          body: 'Seasonal reactivation offer dispatched.',
          timestamp: new Date().toISOString(),
          read: false,
          targetView: 'reactivation',
        },
        ...db.notifications,
      ],
    });
    return count;
  },

  markReactivationRebooked(tenantId: string, contactId: string): void {
    const db = loadDatabase();
    const target = db.reactivationContacts.find((r) => r.id === contactId);
    if (!target) return;
    saveDatabase({
      ...db,
      reactivationContacts: db.reactivationContacts.map((r) =>
        r.id === contactId ? { ...r, status: 'rebooked' } : r
      ),
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              stats: {
                ...t.stats,
                monthlyGainedRevenue:
                  t.stats.monthlyGainedRevenue + target.estimatedValue,
                bookedJobsCount: t.stats.bookedJobsCount + 1,
              },
            }
          : t
      ),
    });
  },

  getCrewMembers(tenantId: string): CrewMember[] {
    return loadDatabase().crewMembers.filter((c) => c.tenantId === tenantId);
  },

  cycleCrewStatus(crewId: string): void {
    const db = loadDatabase();
    const order: CrewMember['status'][] = ['available', 'en_route', 'on_job'];
    saveDatabase({
      ...db,
      crewMembers: db.crewMembers.map((c) => {
        if (c.id !== crewId) return c;
        const nextStatus = order[(order.indexOf(c.status) + 1) % order.length];
        return {
          ...c,
          status: nextStatus,
          eta:
            nextStatus === 'available'
              ? 'Available now'
              : nextStatus === 'en_route'
              ? '14 mins out'
              : 'On site now',
        };
      }),
    });
  },

  getMaintenanceClubs(tenantId: string): MaintenanceClubMember[] {
    return loadDatabase().maintenanceClubs.filter((m) => m.tenantId === tenantId);
  },

  addMaintenanceClubMember(
    tenantId: string,
    input: Omit<MaintenanceClubMember, 'id' | 'tenantId' | 'status'>
  ): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      maintenanceClubs: [
        { ...input, id: uid('club'), tenantId, status: 'active' },
        ...db.maintenanceClubs,
      ],
    });
  },

  getGoogleReviews(tenantId: string): GoogleReview[] {
    return loadDatabase().googleReviews.filter((r) => r.tenantId === tenantId);
  },

  saveReviewReply(reviewId: string, replyText: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      googleReviews: db.googleReviews.map((r) =>
        r.id === reviewId ? { ...r, aiReplyDraft: replyText, replied: true } : r
      ),
    });
  },

  incrementFiveStarReview(tenantId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              stats: {
                ...t.stats,
                fiveStarReviewsCount: t.stats.fiveStarReviewsCount + 1,
              },
            }
          : t
      ),
    });
  },

  getTextSnippets(tenantId: string): TextSnippet[] {
    return loadDatabase().textSnippets.filter((s) => s.tenantId === tenantId);
  },

  saveTextSnippet(
    tenantId: string,
    input: Omit<TextSnippet, 'id' | 'tenantId'>
  ): TextSnippet {
    const db = loadDatabase();
    const snippet: TextSnippet = {
      ...input,
      id: uid('snip'),
      tenantId,
      shortcut: input.shortcut.startsWith('/') ? input.shortcut : `/${input.shortcut}`,
    };
    saveDatabase({
      ...db,
      textSnippets: [snippet, ...db.textSnippets],
    });
    return snippet;
  },

  getHQCampaigns(): HQCampaign[] {
    return loadDatabase().hqCampaigns;
  },

  addHQCampaign(input: Omit<HQCampaign, 'id'>): HQCampaign {
    const db = loadDatabase();
    const camp: HQCampaign = { ...input, id: uid('camp') };
    saveDatabase({
      ...db,
      hqCampaigns: [camp, ...db.hqCampaigns],
    });
    return camp;
  },

  updateHQCampaign(id: string, patch: Partial<HQCampaign>): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      hqCampaigns: db.hqCampaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  },

  deleteHQCampaign(id: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      hqCampaigns: db.hqCampaigns.filter((c) => c.id !== id),
    });
  },

  getSnapshots(): SnapshotBlueprint[] {
    return loadDatabase().snapshots;
  },

  // --- AGENCY SETTINGS (FOUNDER HQ) ---
  getAgencySettings(): AgencySettings {
    return loadDatabase().agencySettings ?? createDefaultAgencySettings();
  },

  completeAgencySetup(input: {
    agencyName: string;
    supportEmail: string;
    agencyWebsite?: string;
    customDomain?: string;
    phone?: string;
    city?: string;
    ownerFirstName?: string;
    founderName?: string;
    founderEmail: string;
    telephonyMode: AgencySettings['telephonyMode'];
    googleVoiceNumber?: string;
    autoAttachMeetToDemos: boolean;
    sendOutreachFromGmail: boolean;
  }): AgencySettings {
    const db = loadDatabase();
    const next: AgencySettings = {
      ...(db.agencySettings ?? createDefaultAgencySettings()),
      setupCompleted: true,
      agencyName: input.agencyName.trim() || 'Pocket Desk',
      supportEmail: input.supportEmail.trim(),
      agencyWebsite: input.agencyWebsite?.trim() || DEFAULT_AGENCY_WEBSITE,
      customDomain: input.customDomain?.trim() || '',
      telephonyMode: input.telephonyMode,
      googleVoiceNumber: input.googleVoiceNumber?.trim() || input.phone?.trim() || '',
      autoAttachMeetToDemos: input.autoAttachMeetToDemos,
      sendOutreachFromGmail: input.sendOutreachFromGmail,
      routingTargetEmail: input.founderEmail.trim(),
    };

    const existingTeam = db.teamMembers.some(
      (m) => m.tenantId === 'hq' && m.email.toLowerCase() === input.founderEmail.toLowerCase()
    );
    const nextTeamMembers: WorkspaceTeamMember[] = existingTeam
      ? db.teamMembers
      : [
          {
            id: uid('tm'),
            tenantId: 'hq',
            name: input.founderName?.trim() || 'Founder',
            email: input.founderEmail.trim(),
            role: 'Super Admin',
            status: 'active',
          },
          ...db.teamMembers,
        ];

    const phone = input.phone?.trim() || next.googleVoiceNumber || '';
    const city = input.city?.trim() || '';
    const ownerFirst = input.ownerFirstName?.trim() || input.founderName?.trim().split(' ')[0] || 'Founder';

    saveDatabase({
      ...db,
      agencySettings: next,
      teamMembers: nextTeamMembers,
      tenants: db.tenants.map((t) =>
        t.id === 'hq'
          ? {
              ...t,
              ownerFirstName: ownerFirst,
              city,
              phone,
              email: input.supportEmail.trim() || input.founderEmail.trim(),
              customValues: {
                ...t.customValues,
                business_name: next.agencyName,
                owner_first_name: ownerFirst,
                phone,
                city,
              },
            }
          : t
      ),
      workspaceIntegrations: db.workspaceIntegrations.map((wi) =>
        wi.tenantId === 'hq'
          ? {
              ...wi,
              googleCalendar: {
                ...wi.googleCalendar,
                autoGenerateMeet: next.autoAttachMeetToDemos ? 'always' : 'off',
              },
              gmail: {
                ...wi.gmail,
                fromName: next.agencyName,
                sendBookingAndEstimateEmails: next.sendOutreachFromGmail,
              },
              telephony: {
                ...wi.telephony,
                mode: next.telephonyMode,
                googleVoiceNumber: next.googleVoiceNumber,
                dedicatedNumber: phone,
                dialerBehavior: next.dialerBehavior,
              },
            }
          : wi
      ),
    });
    return next;
  },

  updateAgencySettings(patch: Partial<AgencySettings>): AgencySettings {
    const db = loadDatabase();
    const next: AgencySettings = {
      ...(db.agencySettings ?? createDefaultAgencySettings()),
      ...patch,
    };
    saveDatabase({
      ...db,
      agencySettings: next,
      workspaceIntegrations: db.workspaceIntegrations.map((wi) =>
        wi.tenantId === 'hq'
          ? {
              ...wi,
              googleCalendar: {
                ...wi.googleCalendar,
                autoGenerateMeet: next.autoAttachMeetToDemos ? 'always' : 'off',
              },
              gmail: {
                ...wi.gmail,
                sendBookingAndEstimateEmails: next.sendOutreachFromGmail,
              },
              telephony: {
                ...wi.telephony,
                mode: next.telephonyMode,
                googleVoiceNumber: next.googleVoiceNumber,
                autoSyncGoogleVoiceAlerts: next.autoSyncGoogleVoiceAlerts,
                dialerBehavior: next.dialerBehavior,
              },
            }
          : wi
      ),
    });
    return next;
  },

  // --- WORKSPACE INTEGRATIONS (CALENDAR, MEET, GMAIL, TELEPHONY) ---
  getWorkspaceIntegration(tenantId: string): WorkspaceIntegration {
    const db = loadDatabase();
    const found = db.workspaceIntegrations.find((w) => w.tenantId === tenantId);
    if (found) return found;
    const t = db.tenants.find((item) => item.id === tenantId);
    return createDefaultWorkspaceIntegration({
      id: tenantId,
      name: t?.name || 'Pocket Desk',
      phone: t?.phone || '',
      email: t?.email,
    });
  },

  updateWorkspaceIntegration(
    tenantId: string,
    updater: (prev: WorkspaceIntegration) => WorkspaceIntegration
  ): WorkspaceIntegration {
    const db = loadDatabase();
    const current = this.getWorkspaceIntegration(tenantId);
    const updated = updater(current);
    const exists = db.workspaceIntegrations.some((w) => w.tenantId === tenantId);
    saveDatabase({
      ...db,
      workspaceIntegrations: exists
        ? db.workspaceIntegrations.map((w) =>
            w.tenantId === tenantId ? updated : w
          )
        : [...db.workspaceIntegrations, updated],
    });
    return updated;
  },

  connectGoogleWorkspace(
    tenantId: string,
    options?: {
      email?: string;
      mode?: 'oauth';
      scope?: 'all' | 'calendar' | 'gmail';
    }
  ): WorkspaceIntegration {
    const db = loadDatabase();
    const tenant = db.tenants.find((t) => t.id === tenantId);
    const connectedEmail = options?.email || tenant?.email;
    const mode = options?.mode ?? 'oauth';
    const scope = options?.scope ?? 'all';
    const now = new Date().toISOString();

    return this.updateWorkspaceIntegration(tenantId, (prev) => ({
      ...prev,
      googleCalendar:
        scope === 'all' || scope === 'calendar'
          ? {
              ...prev.googleCalendar,
              connected: true,
              mode,
              connectedEmail,
              twoWaySync: true,
              lastSyncedAt: now,
            }
          : prev.googleCalendar,
      gmail:
        scope === 'all' || scope === 'gmail'
          ? {
              ...prev.gmail,
              connected: true,
              mode,
              connectedEmail,
              lastSyncedAt: now,
            }
          : prev.gmail,
    }));
  },

  disconnectGoogleWorkspace(
    tenantId: string,
    scope: 'all' | 'calendar' | 'gmail' = 'all'
  ): void {
    this.updateWorkspaceIntegration(tenantId, (prev) => ({
      ...prev,
      googleCalendar:
        scope === 'all' || scope === 'calendar'
          ? {
              ...prev.googleCalendar,
              connected: false,
              connectedEmail: undefined,
              twoWaySync: false,
            }
          : prev.googleCalendar,
      gmail:
        scope === 'all' || scope === 'gmail'
          ? {
              ...prev.gmail,
              connected: false,
              connectedEmail: undefined,
            }
          : prev.gmail,
    }));
  },

  syncGoogleCalendarBusyWindows(
    tenantId: string,
    busyWindows: GoogleCalendarBusyWindow[]
  ): void {
    this.updateWorkspaceIntegration(tenantId, (prev) => ({
      ...prev,
      googleCalendar: {
        ...prev.googleCalendar,
        busyWindows,
        lastSyncedAt: new Date().toISOString(),
      },
    }));
  },

  reconcileGoogleCalendarSync(
    tenantId: string,
    remoteEvents: {
      id: string;
      summary: string;
      description?: string;
      location?: string;
      startsAt?: string;
      endsAt?: string;
      status: 'confirmed' | 'tentative' | 'cancelled';
      meetLink?: string;
      attendeeName?: string;
      attendeeEmail?: string;
    }[],
    busyWindows: GoogleCalendarBusyWindow[],
    availableCalendars?: string[],
    calendarOptions?: GoogleCalendarOption[]
  ): { imported: number; updated: number; cancelled: number; busyCount: number } {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const imported = 0;
    let updated = 0;
    let cancelled = 0;

    // Remove any legacy imported personal calendar events from appointments
    let nextAppointments = db.appointments.filter(
      (a) => !(a.tenantId === tenantId && a.serviceId === 'google_calendar')
    );

    const externalBusyWindows: GoogleCalendarBusyWindow[] = [];

    for (const ev of remoteEvents) {
      const existingIdx = nextAppointments.findIndex(
        (a) =>
          a.tenantId === tenantId &&
          a.serviceId !== 'google_calendar' &&
          a.googleEventId === ev.id
      );

      if (ev.status === 'cancelled') {
        if (existingIdx >= 0) {
          const existing = nextAppointments[existingIdx];
          if (
            existing.status !== 'cancelled' &&
            existing.status !== 'completed'
          ) {
            nextAppointments[existingIdx] = {
              ...existing,
              status: 'cancelled',
            };
            cancelled += 1;
          }
        }
        continue;
      }

      if (!ev.startsAt || !ev.endsAt) continue;
      const startMs = new Date(ev.startsAt).getTime();
      const endMs = new Date(ev.endsAt).getTime();
      if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
        continue;
      }

      const normStart = new Date(startMs).toISOString();
      const normEnd = new Date(endMs).toISOString();

      if (existingIdx >= 0) {
        const existing = nextAppointments[existingIdx];
        const nextStatus: Appointment['status'] =
          ev.status === 'tentative'
            ? existing.status === 'completed' || existing.status === 'no_show'
              ? existing.status
              : 'pending'
            : existing.status === 'completed' ||
              existing.status === 'no_show' ||
              existing.status === 'cancelled'
            ? existing.status
            : 'confirmed';

        const changed =
          existing.startsAt !== normStart ||
          existing.endsAt !== normEnd ||
          existing.title !== (ev.summary || existing.title) ||
          (ev.location !== undefined && existing.location !== ev.location) ||
          (ev.description !== undefined && existing.notes !== ev.description) ||
          (ev.meetLink !== undefined && existing.meetLink !== ev.meetLink) ||
          existing.status !== nextStatus;

        if (changed) {
          nextAppointments[existingIdx] = {
            ...existing,
            title: ev.summary || existing.title,
            startsAt: normStart,
            endsAt: normEnd,
            location: ev.location !== undefined ? ev.location : existing.location,
            notes: ev.description !== undefined ? ev.description : existing.notes,
            meetLink: ev.meetLink !== undefined ? ev.meetLink : existing.meetLink,
            status: nextStatus,
          };
          updated += 1;
        }
      } else {
        // Personal/external Google Calendar events NEVER become booked appointments;
        // store them purely as greyed-out "Busy" time blocks.
        externalBusyWindows.push({
          start: normStart,
          end: normEnd,
          summary: 'Busy',
        });
      }
    }

    // Merge freeBusy windows + external non-app events and deduplicate
    const activeTenantBooked = nextAppointments.filter(
      (a) => a.tenantId === tenantId && a.status !== 'cancelled' && a.googleEventId
    );
    const mergedRawBusy = [...busyWindows, ...externalBusyWindows];
    const seenBusy = new Set<string>();
    const filteredBusy: GoogleCalendarBusyWindow[] = [];
    for (const w of mergedRawBusy) {
      const ws = new Date(w.start).getTime();
      const we = new Date(w.end).getTime();
      if (Number.isNaN(ws) || Number.isNaN(we) || we <= ws) continue;
      const overlapsAppBooking = activeTenantBooked.some((a) => {
        const as = new Date(a.startsAt).getTime();
        const ae = new Date(a.endsAt).getTime();
        return Math.abs(ws - as) < 60_000 && Math.abs(we - ae) < 60_000;
      });
      if (overlapsAppBooking) continue;
      const dedupeKey = `${new Date(ws).toISOString()}_${new Date(we).toISOString()}`;
      if (seenBusy.has(dedupeKey)) continue;
      seenBusy.add(dedupeKey);
      filteredBusy.push({
        start: new Date(ws).toISOString(),
        end: new Date(we).toISOString(),
        summary: 'Busy',
        sourceCalendarId: w.sourceCalendarId,
        calendarLabel: w.calendarLabel,
      });
    }

    const existingInteg =
      db.workspaceIntegrations.find((i) => i.tenantId === tenantId) ??
      createDefaultWorkspaceIntegration({
        id: tenantId,
        name:
          db.tenants.find((t) => t.id === tenantId)?.name || 'Pocket Desk',
        phone: db.tenants.find((t) => t.id === tenantId)?.phone || '',
      });

    const updatedInteg: WorkspaceIntegration = {
      ...existingInteg,
      googleCalendar: {
        ...existingInteg.googleCalendar,
        busyWindows: filteredBusy,
        ...(availableCalendars && availableCalendars.length > 0
          ? { availableCalendars }
          : {}),
        ...(calendarOptions && calendarOptions.length > 0
          ? { calendarOptions }
          : {}),
        lastSyncedAt: now,
      },
    };

    const hasInteg = db.workspaceIntegrations.some(
      (i) => i.tenantId === tenantId
    );
    const nextIntegrations = hasInteg
      ? db.workspaceIntegrations.map((i) =>
          i.tenantId === tenantId ? updatedInteg : i
        )
      : [...db.workspaceIntegrations, updatedInteg];

    const hasChanges = updated > 0 || cancelled > 0 || filteredBusy.length !== existingInteg.googleCalendar.busyWindows.length;
    const nextLogs = hasChanges
      ? [
          {
            id: uid('log'),
            tenantId,
            category: 'system' as ExecutionLogCategory,
            action: 'Google Calendar 2-Way Sync',
            actor: existingInteg.googleCalendar.connectedEmail || 'Google Calendar',
            status: 'success' as const,
            summary: `Updated ${updated}, cancelled ${cancelled}, ${filteredBusy.length} personal Busy block(s).`,
            timestamp: now,
          },
          ...db.executionLogs,
        ]
      : db.executionLogs;

    saveDatabase({
      ...db,
      appointments: nextAppointments,
      workspaceIntegrations: nextIntegrations,
      executionLogs: nextLogs,
    });

    return {
      imported,
      updated,
      cancelled,
      busyCount: filteredBusy.length,
    };
  },

  updateAppointmentMeet(
    appointmentId: string,
    meetLink: string,
    googleEventId?: string
  ): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId ? { ...a, meetLink, googleEventId } : a
      ),
    });
  },

  markAppointmentEmailSent(appointmentId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      appointments: db.appointments.map((a) =>
        a.id === appointmentId ? { ...a, gmailConfirmationSent: true } : a
      ),
    });
  },

  // --- EMAIL & INTERNAL NOTES IN 3-PANE CHAT ---
  sendEmailMessage(
    tenantId: string,
    conversationId: string,
    input: {
      subject: string;
      body: string;
      fromEmail: string;
      deliveryStatus?: string;
    }
  ): Message {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const msg: Message = {
      id: uid('msg'),
      tenantId,
      conversationId,
      sender: 'owner',
      channel: 'Email',
      subject: input.subject,
      emailFrom: input.fromEmail,
      deliveryStatus: input.deliveryStatus || 'Sent via Gmail',
      body: input.body,
      timestamp: now,
    };

    saveDatabase({
      ...db,
      conversations: db.conversations.map((c) =>
        c.tenantId === tenantId && c.id === conversationId
          ? {
              ...c,
              unreadCount: 0,
              lastMessageAt: now,
              lastMessagePreview: `Email: ${input.subject}`,
            }
          : c
      ),
      messages: [...db.messages, msg],
    });
    return msg;
  },

  sendInternalNote(
    tenantId: string,
    conversationId: string,
    body: string,
    mentions?: string[]
  ): Message {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const msg: Message = {
      id: uid('msg'),
      tenantId,
      conversationId,
      sender: 'owner',
      channel: 'Internal Note',
      body,
      timestamp: now,
      ...(mentions && mentions.length > 0 ? { mentions } : {}),
    };
    saveDatabase({
      ...db,
      messages: [...db.messages, msg],
    });
    return msg;
  },

  // --- PHONE DIALER & GOOGLE VOICE BRIDGE ---
  getCallLogs(tenantId: string): CallLog[] {
    return loadDatabase()
      .callLogs.filter((c) => c.tenantId === tenantId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },

  logCall(
    tenantId: string,
    input: {
      conversationId?: string;
      contactName: string;
      direction: 'inbound' | 'outbound';
      fromNumber: string;
      toNumber: string;
      durationSecs: number;
      outcome: CallLog['outcome'];
      notes: string;
      provider: CallLog['provider'];
    }
  ): CallLog {
    const db = loadDatabase();
    const now = new Date().toISOString();

    let targetConvId = input.conversationId;
    let nextConversations = db.conversations;
    if (!targetConvId) {
      const normalize = (p: string) => p.replace(/\D/g, '').slice(-10);
      const targetDigits = normalize(
        input.direction === 'outbound' ? input.toNumber : input.fromNumber
      );
      const matched = db.conversations.find(
        (c) =>
          c.tenantId === tenantId &&
          ((targetDigits && normalize(c.contactPhone) === targetDigits) ||
            c.contactName.toLowerCase() === input.contactName.toLowerCase())
      );
      if (matched) {
        targetConvId = matched.id;
      } else {
        targetConvId = uid('conv');
        const dialNum =
          input.direction === 'outbound' ? input.toNumber : input.fromNumber;
        nextConversations = [
          {
            id: targetConvId,
            tenantId,
            contactName: input.contactName,
            contactPhone: dialNum,
            channel: 'SMS',
            status: 'needs_owner',
            aiAutopilot: true,
            requestedService: 'Phone Call Follow-Up',
            estimatedValue: 250,
            unreadCount: 0,
            lastMessageAt: now,
            lastMessagePreview: `Call Logged (${input.outcome})`,
          },
          ...nextConversations,
        ];
      }
    }

    const log: CallLog = {
      id: uid('call'),
      tenantId,
      conversationId: targetConvId,
      contactName: input.contactName,
      direction: input.direction,
      fromNumber: input.fromNumber,
      toNumber: input.toNumber,
      durationSecs: input.durationSecs,
      outcome: input.outcome,
      notes: input.notes,
      provider: input.provider,
      createdAt: now,
    };

    const nextMessages = [...db.messages];
    if (targetConvId) {
      const mins = Math.floor(input.durationSecs / 60);
      const secs = input.durationSecs % 60;
      const durText =
        input.durationSecs > 0
          ? `${mins > 0 ? `${mins}m ` : ''}${secs}s`
          : input.outcome;
      const summary = `${
        input.direction === 'outbound' ? 'Outbound' : 'Inbound'
      } Call (${durText} · ${
        input.provider === 'google_voice'
          ? 'Google Voice'
          : input.provider === 'twilio'
          ? 'Twilio'
          : 'Pocket Desk Dialer'
      })${input.notes ? ` — "${input.notes}"` : ''}`;

      nextMessages.push({
        id: uid('msg'),
        tenantId,
        conversationId: targetConvId,
        sender: 'system',
        systemType: 'call_logged',
        body: summary,
        timestamp: now,
      });

      nextConversations = nextConversations.map((c) =>
        c.id === targetConvId
          ? {
              ...c,
              lastMessageAt: now,
              lastMessagePreview: summary,
            }
          : c
      );
    }

    saveDatabase({
      ...db,
      callLogs: [log, ...db.callLogs],
      messages: nextMessages,
      conversations: nextConversations,
      notifications: [
        {
          id: uid('not'),
          tenantId,
          category: 'alert',
          title: `Call Logged: ${input.contactName}`,
          body: input.notes || `${input.direction} call (${input.outcome})`,
          timestamp: now,
          read: false,
          targetView: 'inbox',
          targetId: targetConvId,
        },
        ...db.notifications,
      ],
    });

    return log;
  },

  syncGoogleVoiceAlerts(
    tenantId: string,
    alerts: {
      fromPhone: string;
      contactName: string;
      kind: 'missed_call' | 'sms';
      body: string;
      timestamp?: string;
    }[]
  ): Conversation[] {
    const createdConvs: Conversation[] = [];
    for (const alert of alerts) {
      if (alert.kind === 'missed_call') {
        const conv = this.ingestMissedCall(tenantId, {
          callerName: alert.contactName,
          callerPhone: alert.fromPhone,
          inquiryText: alert.body || undefined,
        });
        createdConvs.push(conv);
      } else {
        const db = loadDatabase();
        const existing = db.conversations.find(
          (c) =>
            c.tenantId === tenantId &&
            c.contactPhone.replace(/\D/g, '').slice(-10) ===
              alert.fromPhone.replace(/\D/g, '').slice(-10)
        );
        if (existing) {
          this.sendMessage(tenantId, existing.id, 'inbound', alert.body);
          this.addNotification(tenantId, {
            category: 'reply',
            title: `Google Voice SMS: ${existing.contactName}`,
            body: alert.body,
            targetView: 'inbox',
            targetId: existing.id,
          });
          createdConvs.push(existing);
        } else {
          const conv = this.ingestMissedCall(tenantId, {
            callerName: alert.contactName,
            callerPhone: alert.fromPhone,
            inquiryText: alert.body,
          });
          createdConvs.push(conv);
        }
      }
    }

    this.updateWorkspaceIntegration(tenantId, (prev) => ({
      ...prev,
      telephony: {
        ...prev.telephony,
        lastVoiceSyncAt: new Date().toISOString(),
      },
    }));

    return createdConvs;
  },

  // --- TEAM MEMBERS & PROFILE SETTINGS ---
  getTeamMembers(tenantId: string): WorkspaceTeamMember[] {
    return loadDatabase().teamMembers.filter((m) => m.tenantId === tenantId);
  },

  addTeamMember(
    tenantId: string,
    input: Omit<WorkspaceTeamMember, 'id' | 'tenantId'>
  ): WorkspaceTeamMember {
    const db = loadDatabase();
    const member: WorkspaceTeamMember = {
      ...input,
      id: uid('tm'),
      tenantId,
    };
    saveDatabase({
      ...db,
      teamMembers: [...db.teamMembers, member],
    });
    return member;
  },

  removeTeamMember(memberId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      teamMembers: db.teamMembers.filter((m) => m.id !== memberId),
    });
  },

  updateTenantProfileAndValues(
    tenantId: string,
    patch: {
      name?: string;
      ownerFirstName?: string;
      vertical?: BusinessVertical;
      city?: string;
      phone?: string;
      email?: string;
      timezone?: string;
      reviewLink?: string;
      missedCallScript?: string;
      services?: Tenant['services'];
    }
  ): void {
    this.updateTenant(tenantId, (t) => {
      const nextCustomValues: CustomValues = {
        ...t.customValues,
        business_name: patch.name ?? t.customValues.business_name,
        owner_first_name:
          patch.ownerFirstName ?? t.customValues.owner_first_name,
        phone: patch.phone ?? t.customValues.phone,
        city: patch.city ?? t.customValues.city,
        review_link: patch.reviewLink ?? t.customValues.review_link,
      };
      return {
        ...t,
        name: patch.name ?? t.name,
        ownerFirstName: patch.ownerFirstName ?? t.ownerFirstName,
        vertical: patch.vertical ?? t.vertical,
        city: patch.city ?? t.city,
        phone: patch.phone ?? t.phone,
        email: patch.email ?? t.email,
        timezone: patch.timezone ?? t.timezone,
        missedCallScript: patch.missedCallScript ?? t.missedCallScript,
        services: patch.services ?? t.services,
        customValues: nextCustomValues,
      };
    });

    if (patch.timezone) {
      const rule = this.getAvailabilityRule(tenantId);
      this.saveAvailabilityRule({ ...rule, timezone: patch.timezone });
    }
  },

  // --- SERVICE WEBSITE / LANDING PAGE BUILDER ---
  getLandingPage(tenantId: string): LandingPageConfig | undefined {
    return loadDatabase().landingPages.find((p) => p.tenantId === tenantId);
  },

  getAllLandingPages(): LandingPageConfig[] {
    return loadDatabase().landingPages;
  },

  upsertLandingPage(
    tenantId: string,
    patch: Omit<Partial<LandingPageConfig>, 'id' | 'tenantId'> & {
      theme?: LandingPageTheme;
      primaryGoal?: LandingPageGoal;
    }
  ): LandingPageConfig {
    const db = loadDatabase();
    const existing = db.landingPages.find((p) => p.tenantId === tenantId);
    const tenant = db.tenants.find((t) => t.id === tenantId);
    const cityLabel = tenant?.city || 'Your Local Area';
    const businessName = tenant?.name || 'Local Service Pro';
    const now = new Date().toISOString();

    const base: LandingPageConfig = existing ?? {
      id: uid('lp'),
      tenantId,
      published: false,
      theme: 'obsidian_violet',
      primaryGoal: 'instant_quote',
      heroBadge: `Trusted Local Team · ${cityLabel}`,
      headline: `${businessName} — Fast Quotes & Booked Jobs Without Phone Tag`,
      subheadline: `Transparent pricing, instant SMS estimates, and online scheduling for homeowners and property managers in ${cityLabel}.`,
      primaryCtaLabel: 'Get an Instant Quote',
      secondaryCtaLabel: 'Book Time Online',
      serviceAreaText: `${cityLabel} & surrounding neighborhoods`,
      guaranteeBadge: 'Upfront pricing before any work starts · Fast local crew',
      highlights: [
        {
          id: 'hl-1',
          title: 'Fast SMS Estimates',
          detail: 'Submit what you need in 30 seconds and get an instant confirmation text.',
        },
        {
          id: 'hl-2',
          title: 'Upfront Package Pricing',
          detail: 'Clear starting ranges and scope details before we ever roll a truck.',
        },
        {
          id: 'hl-3',
          title: 'Live Time-Slot Booking',
          detail: 'Pick the exact window that fits your week without waiting for callbacks.',
        },
      ],
      processSteps: [
        {
          id: 'step-1',
          stepNumber: '01',
          title: 'Pick Your Service',
          description: 'Choose the job you need and share a few quick details.',
        },
        {
          id: 'step-2',
          stepNumber: '02',
          title: 'Get Instant Confirmation',
          description: 'We text your phone immediately with scope & open windows.',
        },
        {
          id: 'step-3',
          stepNumber: '03',
          title: 'Crew Arrives On Time',
          description: 'Automated 2-hour arrival reminders and spotless completion.',
        },
      ],
      faqs: [
        {
          id: 'faq-1',
          question: 'How fast do I receive a quote after submitting?',
          answer:
            'Right away. As soon as you request an estimate or call, our system texts your phone with pricing guidance and open booking times.',
        },
        {
          id: 'faq-2',
          question: 'Do I have to pay up front to lock in a time?',
          answer:
            'You will always see clear upfront pricing and any optional booking deposit before confirming your slot.',
        },
        {
          id: 'faq-3',
          question: `Where does ${businessName} operate?`,
          answer: `We proudly serve ${cityLabel} and nearby neighborhoods with punctual arrival windows.`,
        },
      ],
      showPricing: true,
      showReviews: true,
      showBookingEmbed: true,
      showQuoteForm: true,
      seoTitle: `${businessName} | Instant Quotes & Online Booking in ${cityLabel}`,
      seoDescription: `Request a fast estimate or book online with ${businessName} serving ${cityLabel}.`,
      pageViews: 0,
      quoteSubmissions: 0,
      updatedAt: now,
    };

    const next: LandingPageConfig = {
      ...base,
      ...patch,
      id: base.id,
      tenantId,
      updatedAt: now,
    };

    const existsInDb = Boolean(existing);
    saveDatabase({
      ...db,
      landingPages: existsInDb
        ? db.landingPages.map((p) => (p.tenantId === tenantId ? next : p))
        : [next, ...db.landingPages],
    });
    return next;
  },

  publishLandingPage(tenantId: string, published: boolean): LandingPageConfig {
    const updated = this.upsertLandingPage(tenantId, { published });
    this.addNotification(tenantId, {
      category: 'alert',
      title: published
        ? 'Service Website Published Live'
        : 'Service Website Switched to Draft',
      body: published
        ? 'Your public quote & booking website is live and ready to share.'
        : 'Public site access paused while you edit.',
      targetView: 'landing_page',
    });
    this.recordExecutionLog({
      tenantId,
      category: 'landing_page',
      action: published ? 'Landing Page Published' : 'Landing Page Paused',
      actor: 'Website Studio',
      status: 'success',
      summary: published
        ? `Published "${updated.headline}" live.`
        : 'Switched service website to draft mode.',
    });
    return updated;
  },

  recordLandingPageView(tenantId: string): void {
    const db = loadDatabase();
    const existing = db.landingPages.find((p) => p.tenantId === tenantId);
    if (!existing) return;
    saveDatabase({
      ...db,
      landingPages: db.landingPages.map((p) =>
        p.tenantId === tenantId ? { ...p, pageViews: p.pageViews + 1 } : p
      ),
    });
  },

  submitLandingPageQuote(
    tenantId: string,
    input: {
      customerName: string;
      customerPhone: string;
      serviceName: string;
      estimatedValue: number;
      notes: string;
      aiConfirmationText: string;
    }
  ): Conversation {
    const conv = this.submitQuickQuote(tenantId, input);
    const db = loadDatabase();
    const existing = db.landingPages.find((p) => p.tenantId === tenantId);
    if (existing) {
      saveDatabase({
        ...db,
        landingPages: db.landingPages.map((p) =>
          p.tenantId === tenantId
            ? { ...p, quoteSubmissions: p.quoteSubmissions + 1 }
            : p
        ),
      });
    }
    return conv;
  },

  // --- CONTACTS DIRECTORY & TAGGING ---
  getContacts(tenantId: string): ContactRecord[] {
    return loadDatabase()
      .contacts.filter((c) => c.tenantId === tenantId)
      .sort((a, b) => {
        const dateA = a.importedAt || a.createdAt;
        const dateB = b.importedAt || b.createdAt;
        return dateA < dateB ? 1 : -1;
      });
  },

  getContactTags(tenantId: string): string[] {
    const tagMap = new Map<string, string>();
    loadDatabase()
      .contacts.filter((c) => c.tenantId === tenantId)
      .forEach((c) => {
        c.tags.forEach((t) => {
          const clean = normalizeTag(t);
          if (clean && !tagMap.has(clean.toLowerCase())) {
            tagMap.set(clean.toLowerCase(), clean);
          }
        });
      });
    return Array.from(tagMap.values()).sort((a, b) => a.localeCompare(b));
  },

  createContact(
    tenantId: string,
    input: {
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
      tags?: string[];
      notes?: string;
      source?: ContactSource;
      createdAt?: string;
      importedAt?: string;
      conversationId?: string;
    }
  ): ContactRecord {
    const db = loadDatabase();
    const res = upsertContactInList(db.contacts, tenantId, {
      ...input,
      source: input.source || (input.importedAt ? 'csv_import' : 'manual'),
    });
    saveDatabase({
      ...db,
      contacts: res.contacts,
    });
    return res.record;
  },

  updateContact(
    contactId: string,
    patch: Partial<Omit<ContactRecord, 'id' | 'tenantId'>>
  ): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      contacts: db.contacts.map((c) =>
        c.id === contactId
          ? {
              ...c,
              ...patch,
              tags: patch.tags ? mergeTags([], patch.tags) : c.tags,
            }
          : c
      ),
    });
  },

  deleteContact(contactId: string, tenantId?: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      contacts: db.contacts.filter((c) =>
        tenantId ? !(c.id === contactId && c.tenantId === tenantId) : c.id !== contactId
      ),
    });
  },

  deleteContacts(tenantId: string, contactIds: string[]): number {
    if (contactIds.length === 0) return 0;
    const db = loadDatabase();
    const idSet = new Set(contactIds);
    const nextContacts = db.contacts.filter(
      (c) => !(c.tenantId === tenantId && idSet.has(c.id))
    );
    const removed = db.contacts.length - nextContacts.length;
    if (removed > 0) {
      saveDatabase({ ...db, contacts: nextContacts });
    }
    return removed;
  },

  bulkSetContactType(
    tenantId: string,
    contactIds: string[],
    contactType: ContactKind
  ): number {
    if (contactIds.length === 0) return 0;
    const db = loadDatabase();
    const idSet = new Set(contactIds);
    let updated = 0;
    const nextContacts = db.contacts.map((c) => {
      if (c.tenantId === tenantId && idSet.has(c.id)) {
        updated += 1;
        return { ...c, contactType };
      }
      return c;
    });
    if (updated > 0) {
      saveDatabase({ ...db, contacts: nextContacts });
    }
    return updated;
  },

  addContactCustomProperty(
    contactId: string,
    input: { label: string; value: string }
  ): void {
    if (!input.label.trim()) return;
    const db = loadDatabase();
    const prop: ContactCustomProperty = {
      id: uid('cprop'),
      label: input.label.trim(),
      value: input.value.trim(),
    };
    saveDatabase({
      ...db,
      contacts: db.contacts.map((c) =>
        c.id === contactId
          ? {
              ...c,
              customProperties: [...(c.customProperties || []), prop],
            }
          : c
      ),
    });
  },

  removeContactCustomProperty(contactId: string, propId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      contacts: db.contacts.map((c) =>
        c.id === contactId
          ? {
              ...c,
              customProperties: (c.customProperties || []).filter(
                (p) => p.id !== propId
              ),
            }
          : c
      ),
    });
  },

  addContactDocument(
    contactId: string,
    input: {
      name: string;
      kind: ContactDocument['kind'];
      url?: string;
      content?: string;
    }
  ): ContactDocument | null {
    if (!input.name.trim()) return null;
    const db = loadDatabase();
    const doc: ContactDocument = {
      id: uid('cdoc'),
      name: input.name.trim(),
      kind: input.kind,
      url: input.url?.trim() || undefined,
      content: input.content?.trim() || undefined,
      uploadedAt: new Date().toISOString(),
    };
    saveDatabase({
      ...db,
      contacts: db.contacts.map((c) =>
        c.id === contactId
          ? { ...c, documents: [doc, ...(c.documents || [])] }
          : c
      ),
    });
    return doc;
  },

  removeContactDocument(contactId: string, docId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      contacts: db.contacts.map((c) =>
        c.id === contactId
          ? {
              ...c,
              documents: (c.documents || []).filter((d) => d.id !== docId),
            }
          : c
      ),
    });
  },

  addContactActivityNote(
    contactId: string,
    input: { author: string; body: string }
  ): ContactActivityNote | null {
    if (!input.body.trim()) return null;
    const db = loadDatabase();
    const note: ContactActivityNote = {
      id: uid('cnote'),
      author: input.author.trim() || 'Operator',
      body: input.body.trim(),
      createdAt: new Date().toISOString(),
    };
    saveDatabase({
      ...db,
      contacts: db.contacts.map((c) =>
        c.id === contactId
          ? { ...c, activityNotes: [note, ...(c.activityNotes || [])] }
          : c
      ),
    });
    return note;
  },

  addTagToContact(contactId: string, tag: string): void {
    const clean = normalizeTag(tag);
    if (!clean) return;
    const db = loadDatabase();
    saveDatabase({
      ...db,
      contacts: db.contacts.map((c) =>
        c.id === contactId ? { ...c, tags: mergeTags(c.tags, [clean]) } : c
      ),
    });
  },

  removeTagFromContact(contactId: string, tag: string): void {
    const targetKey = tag.trim().toLowerCase();
    const db = loadDatabase();
    saveDatabase({
      ...db,
      contacts: db.contacts.map((c) =>
        c.id === contactId
          ? {
              ...c,
              tags: c.tags.filter((t) => t.trim().toLowerCase() !== targetKey),
            }
          : c
      ),
    });
  },

  bulkTagContacts(contactIds: string[], tag: string): number {
    const clean = normalizeTag(tag);
    if (!clean || contactIds.length === 0) return 0;
    const idSet = new Set(contactIds);
    const db = loadDatabase();
    let updatedCount = 0;
    const nextContacts = db.contacts.map((c) => {
      if (!idSet.has(c.id)) return c;
      updatedCount += 1;
      return { ...c, tags: mergeTags(c.tags, [clean]) };
    });
    saveDatabase({
      ...db,
      contacts: nextContacts,
    });
    return updatedCount;
  },

  importContactsCsv(
    tenantId: string,
    rows: {
      name: string;
      phone: string;
      email?: string;
      companyOrCity?: string;
      tags?: string[];
      notes?: string;
      importedAt?: string;
    }[]
  ): ContactRecord[] {
    const db = loadDatabase();
    const now = new Date().toISOString();
    let nextContacts = [...db.contacts];
    const imported: ContactRecord[] = [];

    for (const row of rows) {
      if (!row.name.trim() && !row.phone.trim() && !row.email?.trim()) continue;
      const stamp = row.importedAt || now;
      const res = upsertContactInList(nextContacts, tenantId, {
        name: row.name || row.phone || row.email || 'Imported Contact',
        phone: row.phone || '',
        email: row.email,
        companyOrCity: row.companyOrCity,
        tags: row.tags || ['Imported'],
        notes: row.notes,
        source: 'csv_import',
        createdAt: stamp,
        importedAt: stamp,
      });
      nextContacts = res.contacts;
      imported.push(res.record);
    }

    const notif: NotificationItem = {
      id: uid('not'),
      tenantId,
      category: 'alert',
      title: `Imported ${imported.length} Contact${imported.length === 1 ? '' : 's'}`,
      body: 'Tagged and saved to Contacts directory.',
      timestamp: now,
      read: false,
      targetView: 'contacts',
    };

    saveDatabase({
      ...db,
      contacts: nextContacts,
      notifications: imported.length > 0 ? [notif, ...db.notifications] : db.notifications,
    });
    return imported;
  },

  syncContactsFromActivity(tenantId: string): number {
    const db = loadDatabase();
    const startCount = db.contacts.filter((c) => c.tenantId === tenantId).length;
    let nextContacts = [...db.contacts];

    db.conversations
      .filter((c) => c.tenantId === tenantId)
      .forEach((conv) => {
        const autoTags: string[] = [];
        if (conv.requestedService) autoTags.push(conv.requestedService);
        if (conv.status === 'booked') autoTags.push('Booked Job');
        else if (conv.status === 'estimate_sent') autoTags.push('Estimate Sent');
        if (conv.prospectAudit?.vertical) autoTags.push(conv.prospectAudit.vertical);

        const res = upsertContactInList(nextContacts, tenantId, {
          name: conv.contactName,
          phone: conv.contactPhone,
          email: conv.contactEmail,
          companyOrCity: conv.prospectAudit?.city,
          tags: autoTags,
          source: conv.channel === 'Web' ? 'website' : 'inbox',
          createdAt: conv.lastMessageAt,
          conversationId: conv.id,
        });
        nextContacts = res.contacts;
      });

    db.appointments
      .filter((a) => a.tenantId === tenantId)
      .forEach((apt) => {
        const res = upsertContactInList(nextContacts, tenantId, {
          name: apt.customerName,
          phone: apt.customerPhone,
          email: apt.customerEmail,
          tags: [apt.serviceName, 'Booked Appointment'].filter(Boolean),
          source: 'booking',
          createdAt: apt.startsAt,
          conversationId: apt.conversationId,
        });
        nextContacts = res.contacts;
      });

    saveDatabase({
      ...db,
      contacts: nextContacts,
    });
    const endCount = nextContacts.filter((c) => c.tenantId === tenantId).length;
    return Math.max(0, endCount - startCount);
  },

  openOrCreateConversationForContact(
    tenantId: string,
    contactId: string
  ): Conversation | null {
    const db = loadDatabase();
    const contact = db.contacts.find(
      (c) => c.id === contactId && c.tenantId === tenantId
    );
    if (!contact) return null;

    if (contact.conversationId) {
      const existing = db.conversations.find(
        (c) => c.id === contact.conversationId && c.tenantId === tenantId
      );
      if (existing) return existing;
    }

    const tenant = db.tenants.find((t) => t.id === tenantId) ?? db.tenants[0];
    const conv = this.createConversationRequest(tenantId, {
      contactName: contact.name,
      contactPhone: contact.phone,
      contactEmail: contact.email,
      requestedService:
        tenant.services[0]?.name ||
        (tenantId === 'hq' ? 'Pocket Desk Walkthrough' : 'Service Estimate'),
      estimatedValue: tenant.services[0]?.defaultPrice || 0,
      initialMessage: contact.notes || undefined,
    });

    const latest = loadDatabase();
    saveDatabase({
      ...latest,
      contacts: latest.contacts.map((c) =>
        c.id === contactId ? { ...c, conversationId: conv.id } : c
      ),
    });

    return conv;
  },

  // --- AUTOMATION WORKFLOWS BUILDER ---
  getWorkflows(tenantId: string): AutomationWorkflow[] {
    return loadDatabase()
      .workflows.filter((w) => w.tenantId === tenantId)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  },

  createWorkflow(
    tenantId: string,
    input: {
      name: string;
      description?: string;
      source: AutomationWorkflow['source'];
      aiPrompt?: string;
      nodes: AutomationWorkflow['nodes'];
      edges: AutomationWorkflow['edges'];
      status?: 'draft' | 'published';
    }
  ): AutomationWorkflow {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const created: AutomationWorkflow = {
      id: uid('wf'),
      tenantId,
      name: input.name.trim() || 'Untitled Workflow',
      description: input.description,
      status: input.status || 'draft',
      source: input.source,
      aiPrompt: input.aiPrompt,
      nodes: input.nodes,
      edges: input.edges,
      runCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    saveDatabase({
      ...db,
      workflows: [created, ...db.workflows],
    });
    return created;
  },

  updateWorkflow(
    workflowId: string,
    patch: Partial<Omit<AutomationWorkflow, 'id' | 'tenantId' | 'createdAt'>>
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      workflows: db.workflows.map((w) =>
        w.id === workflowId ? { ...w, ...patch, updatedAt: now } : w
      ),
    });
  },

  publishWorkflow(workflowId: string, published: boolean): void {
    const db = loadDatabase();
    const target = db.workflows.find((w) => w.id === workflowId);
    if (!target) return;
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      workflows: db.workflows.map((w) =>
        w.id === workflowId
          ? {
              ...w,
              status: published ? 'published' : 'draft',
              updatedAt: now,
            }
          : w
      ),
      notifications: [
        {
          id: uid('not'),
          tenantId: target.tenantId,
          category: 'alert',
          title: published
            ? `Workflow Published: ${target.name}`
            : `Workflow Paused: ${target.name}`,
          body: published
            ? 'Automation workflow is active.'
            : 'Workflow returned to Draft mode.',
          timestamp: now,
          read: false,
          targetView: 'automations',
        },
        ...db.notifications,
      ],
    });
  },

  recordWorkflowRun(workflowId: string): void {
    const db = loadDatabase();
    const target = db.workflows.find((w) => w.id === workflowId);
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      workflows: db.workflows.map((w) =>
        w.id === workflowId
          ? { ...w, runCount: w.runCount + 1, lastRunAt: now }
          : w
      ),
      executionLogs: target
        ? [
            {
              id: uid('log'),
              tenantId: target.tenantId,
              category: 'workflow',
              action: `Workflow Executed: ${target.name}`,
              actor: 'Automation Engine',
              status: 'success',
              summary: `Executed ${target.nodes.length} nodes (${target.edges.length} connections).`,
              timestamp: now,
            },
            ...db.executionLogs,
          ]
        : db.executionLogs,
    });
  },

  deleteWorkflow(workflowId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      workflows: db.workflows.filter((w) => w.id !== workflowId),
    });
  },

  // --- SOCIAL MEDIA MANAGER (CHANNELS & SCHEDULED POSTS) ---
  getSocialAccounts(tenantId: string): SocialAccount[] {
    return loadDatabase()
      .socialAccounts.filter((a) => a.tenantId === tenantId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },

  addSocialAccount(
    tenantId: string,
    input: {
      platform: SocialPlatform;
      handle: string;
      displayName: string;
      profileUrl?: string;
      webhookUrl?: string;
      notes?: string;
    }
  ): SocialAccount {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const cleanHandle = input.handle.trim().startsWith('@')
      ? input.handle.trim()
      : input.platform === 'linkedin' || input.platform === 'google_business' || input.platform === 'facebook'
      ? input.handle.trim()
      : `@${input.handle.trim().replace(/^@+/, '')}`;
    const created: SocialAccount = {
      id: uid('soc_acc'),
      tenantId,
      platform: input.platform,
      handle: cleanHandle || '@pocketdesk',
      displayName: input.displayName.trim() || cleanHandle || 'Social Channel',
      profileUrl: input.profileUrl?.trim() || undefined,
      webhookUrl: input.webhookUrl?.trim() || undefined,
      status: 'connected',
      notes: input.notes?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };
    saveDatabase({
      ...db,
      socialAccounts: [created, ...db.socialAccounts],
    });
    return created;
  },

  updateSocialAccount(
    accountId: string,
    patch: Partial<Omit<SocialAccount, 'id' | 'tenantId' | 'createdAt'>>
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      socialAccounts: db.socialAccounts.map((acc) =>
        acc.id === accountId ? { ...acc, ...patch, updatedAt: now } : acc
      ),
    });
  },

  deleteSocialAccount(accountId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      socialAccounts: db.socialAccounts.filter((acc) => acc.id !== accountId),
    });
  },

  getSocialPosts(tenantId: string): SocialPost[] {
    return loadDatabase()
      .socialPosts.filter((p) => p.tenantId === tenantId)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  },

  createSocialPost(
    tenantId: string,
    input: {
      title?: string;
      caption: string;
      hashtags?: string[];
      platforms: SocialPlatform[];
      status?: SocialPostStatus;
      scheduledFor?: string;
      ctaLabel?: string;
      ctaUrl?: string;
      mediaUrl?: string;
      mediaType?: SocialPost['mediaType'];
      mediaLabel?: string;
      aiTopic?: string;
      campaignId?: string;
    }
  ): SocialPost {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const status: SocialPostStatus = input.status || 'draft';
    const created: SocialPost = {
      id: uid('soc_post'),
      tenantId,
      title: input.title?.trim() || undefined,
      caption: input.caption.trim(),
      hashtags: (input.hashtags || []).map((h) => (h.startsWith('#') ? h : `#${h}`)),
      platforms: input.platforms.length > 0 ? input.platforms : ['instagram'],
      status,
      scheduledFor: input.scheduledFor || undefined,
      publishedAt: status === 'published' ? now : undefined,
      ctaLabel: input.ctaLabel?.trim() || undefined,
      ctaUrl: input.ctaUrl?.trim() || undefined,
      mediaUrl: input.mediaUrl?.trim() || undefined,
      mediaType: input.mediaType || (input.mediaUrl ? 'image' : 'text'),
      mediaLabel: input.mediaLabel?.trim() || undefined,
      aiTopic: input.aiTopic?.trim() || undefined,
      campaignId: input.campaignId || undefined,
      metrics: { impressions: 0, likes: 0, comments: 0, clicks: 0 },
      createdAt: now,
      updatedAt: now,
    };

    const nextNotifications =
      status === 'published'
        ? [
            {
              id: uid('not'),
              tenantId,
              category: 'alert' as const,
              title: `Social Post Published (${created.platforms.join(', ')})`,
              body: created.title || created.caption.slice(0, 90),
              timestamp: now,
              read: false,
              targetView: 'marketing_hub' as const,
            },
            ...db.notifications,
          ]
        : db.notifications;

    saveDatabase({
      ...db,
      socialPosts: [created, ...db.socialPosts],
      notifications: nextNotifications,
    });
    return created;
  },

  updateSocialPost(
    postId: string,
    patch: Partial<
      Omit<SocialPost, 'id' | 'tenantId' | 'createdAt' | 'metrics'>
    > & { metrics?: Partial<SocialPostMetrics> }
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      socialPosts: db.socialPosts.map((p) => {
        if (p.id !== postId) return p;
        const nextMetrics = patch.metrics
          ? { ...p.metrics, ...patch.metrics }
          : p.metrics;
        const nextStatus = patch.status ?? p.status;
        return {
          ...p,
          ...patch,
          status: nextStatus,
          publishedAt:
            nextStatus === 'published' && !p.publishedAt
              ? now
              : patch.publishedAt ?? p.publishedAt,
          metrics: nextMetrics,
          updatedAt: now,
        };
      }),
    });
  },

  publishSocialPost(postId: string): void {
    const db = loadDatabase();
    const target = db.socialPosts.find((p) => p.id === postId);
    if (!target) return;
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      socialPosts: db.socialPosts.map((p) =>
        p.id === postId
          ? { ...p, status: 'published', publishedAt: now, updatedAt: now }
          : p
      ),
      notifications: [
        {
          id: uid('not'),
          tenantId: target.tenantId,
          category: 'alert',
          title: `Social Post Published (${target.platforms.join(', ')})`,
          body: target.title || target.caption.slice(0, 90),
          timestamp: now,
          read: false,
          targetView: 'marketing_hub',
        },
        ...db.notifications,
      ],
      executionLogs: [
        {
          id: uid('log'),
          tenantId: target.tenantId,
          category: 'messaging',
          action: 'Social Post Published',
          actor: 'Marketing Manager',
          status: 'success',
          summary: `Published "${target.title || 'Social Post'}" to ${target.platforms.join(', ')}.`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
  },

  deleteSocialPost(postId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      socialPosts: db.socialPosts.filter((p) => p.id !== postId),
    });
  },

  // --- LANDING PAGE ADD-ON PRICING ---
  getEffectiveMonthlyFee(tenant: Tenant): number {
    if (tenant.id === 'hq' || tenant.isSandbox) return 0;
    const settings = loadDatabase().agencySettings;
    const addonFee = tenant.landingPageFee ?? settings.landingPageAddonFee ?? 99;
    return tenant.monthlyFee + (tenant.landingPageAddon ? addonFee : 0);
  },

  toggleTenantLandingPageAddon(
    tenantId: string,
    enabled: boolean,
    customFee?: number
  ): void {
    const db = loadDatabase();
    const defaultFee = db.agencySettings.landingPageAddonFee ?? 99;
    const nextFee =
      customFee !== undefined ? Math.max(0, customFee) : defaultFee;
    const now = new Date().toISOString();
    const target = db.tenants.find((t) => t.id === tenantId);
    saveDatabase({
      ...db,
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              landingPageAddon: enabled,
              landingPageFee: enabled ? t.landingPageFee ?? nextFee : nextFee,
            }
          : t
      ),
      executionLogs: [
        {
          id: uid('log'),
          tenantId,
          category: 'billing',
          action: enabled
            ? 'Landing Page Add-On Enabled'
            : 'Landing Page Add-On Disabled',
          actor: 'Founder HQ',
          status: 'success',
          summary: `${target?.name || tenantId}: Website & Forms Add-On (${
            enabled ? `+$${nextFee}/mo` : 'off'
          }).`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
  },

  // --- TEAM PROFILE MANAGEMENT ---
  updateTeamMember(
    memberId: string,
    patch: Partial<Omit<WorkspaceTeamMember, 'id' | 'tenantId'>>
  ): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      teamMembers: db.teamMembers.map((m) =>
        m.id === memberId ? { ...m, ...patch } : m
      ),
    });
  },

  attachAgentToMember(memberId: string, agentId: string | null): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const member = db.teamMembers.find((m) => m.id === memberId);
    const agent = agentId
      ? db.antigravityAgents.find((a) => a.id === agentId)
      : null;

    saveDatabase({
      ...db,
      teamMembers: db.teamMembers.map((m) =>
        m.id === memberId
          ? { ...m, attachedAgentId: agentId || undefined }
          : agentId && m.attachedAgentId === agentId
          ? { ...m, attachedAgentId: undefined }
          : m
      ),
      antigravityAgents: db.antigravityAgents.map((a) => {
        if (agentId && a.id === agentId) {
          return { ...a, attachedMemberId: memberId, updatedAt: now };
        }
        if (a.attachedMemberId === memberId && a.id !== agentId) {
          return { ...a, attachedMemberId: undefined, updatedAt: now };
        }
        return a;
      }),
      executionLogs: [
        {
          id: uid('log'),
          tenantId: member?.tenantId || 'hq',
          category: 'ai_agent',
          action: agent
            ? 'Antigravity Agent Attached to Team Member'
            : 'Antigravity Agent Detached',
          actor: 'Founder HQ',
          agentId: agent?.id,
          status: 'success',
          summary: agent
            ? `Attached "${agent.name}" to ${member?.name || memberId}.`
            : `Detached AI agent from ${member?.name || memberId}.`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
  },

  // --- ANTIGRAVITY AI AGENTS ---
  getAntigravityAgents(tenantId = 'hq'): AntigravityAgent[] {
    return loadDatabase()
      .antigravityAgents.filter((a) => a.tenantId === tenantId)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  },

  createAntigravityAgent(
    tenantId: string,
    input: {
      name: string;
      roleType: AntigravityAgentRole;
      model: AntigravityAgent['model'];
      antigravitySkill: string;
      endpointUrl?: string;
      systemPrompt: string;
      toolsEnabled: string[];
      temperature?: number;
      autoPilot?: boolean;
      attachedMemberId?: string;
    }
  ): AntigravityAgent {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const created: AntigravityAgent = {
      id: uid('ag_agent'),
      tenantId,
      name: input.name.trim() || 'Antigravity Agent',
      roleType: input.roleType,
      model: input.model,
      antigravitySkill: input.antigravitySkill.trim() || 'pocketdesk/custom-agent',
      endpointUrl: input.endpointUrl?.trim() || undefined,
      systemPrompt: input.systemPrompt.trim(),
      toolsEnabled: input.toolsEnabled,
      temperature: input.temperature ?? 0.35,
      autoPilot: input.autoPilot ?? true,
      status: 'active',
      attachedMemberId: input.attachedMemberId || undefined,
      runCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const nextTeam = input.attachedMemberId
      ? db.teamMembers.map((m) =>
          m.id === input.attachedMemberId
            ? { ...m, attachedAgentId: created.id }
            : m
        )
      : db.teamMembers;

    saveDatabase({
      ...db,
      antigravityAgents: [created, ...db.antigravityAgents],
      teamMembers: nextTeam,
      executionLogs: [
        {
          id: uid('log'),
          tenantId,
          category: 'ai_agent',
          action: 'Antigravity AI Agent Created',
          actor: created.name,
          agentId: created.id,
          status: 'success',
          summary: `Provisioned ${created.roleType} (${created.model}) using skill "${created.antigravitySkill}".`,
          payloadJson: JSON.stringify({
            tools: created.toolsEnabled,
            attachedMemberId: created.attachedMemberId || null,
          }),
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
    return created;
  },

  updateAntigravityAgent(
    agentId: string,
    patch: Partial<Omit<AntigravityAgent, 'id' | 'tenantId' | 'createdAt'>>
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      antigravityAgents: db.antigravityAgents.map((a) =>
        a.id === agentId ? { ...a, ...patch, updatedAt: now } : a
      ),
    });
  },

  recordAgentRun(
    agentId: string,
    summary: string,
    payloadJson?: string,
    durationMs?: number,
    status: ExecutionLog['status'] = 'success'
  ): void {
    const db = loadDatabase();
    const target = db.antigravityAgents.find((a) => a.id === agentId);
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      antigravityAgents: db.antigravityAgents.map((a) =>
        a.id === agentId
          ? { ...a, runCount: a.runCount + 1, lastRunAt: now }
          : a
      ),
      executionLogs: [
        {
          id: uid('log'),
          tenantId: target?.tenantId || 'hq',
          category: 'ai_agent',
          action: `Agent Executed: ${target?.name || agentId}`,
          actor: target?.name || 'Antigravity Agent',
          agentId,
          status,
          durationMs,
          summary,
          payloadJson,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
  },

  deleteAntigravityAgent(agentId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      antigravityAgents: db.antigravityAgents.filter((a) => a.id !== agentId),
      teamMembers: db.teamMembers.map((m) =>
        m.attachedAgentId === agentId ? { ...m, attachedAgentId: undefined } : m
      ),
    });
  },

  // --- EXECUTION LOGS ---
  getExecutionLogs(tenantId?: string): ExecutionLog[] {
    const logs = loadDatabase().executionLogs;
    const filtered = tenantId
      ? logs.filter((l) => l.tenantId === tenantId)
      : logs;
    return [...filtered].sort((a, b) =>
      a.timestamp < b.timestamp ? 1 : -1
    );
  },

  recordExecutionLog(input: {
    tenantId: string;
    category: ExecutionLogCategory;
    action: string;
    actor: string;
    agentId?: string;
    status?: ExecutionLog['status'];
    durationMs?: number;
    summary: string;
    payloadJson?: string;
  }): ExecutionLog {
    const db = loadDatabase();
    const created: ExecutionLog = {
      id: uid('log'),
      tenantId: input.tenantId,
      category: input.category,
      action: input.action,
      actor: input.actor,
      agentId: input.agentId,
      status: input.status || 'success',
      durationMs: input.durationMs,
      summary: input.summary,
      payloadJson: input.payloadJson,
      timestamp: new Date().toISOString(),
    };
    saveDatabase({
      ...db,
      executionLogs: [created, ...db.executionLogs],
    });
    return created;
  },

  clearExecutionLogs(tenantId?: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      executionLogs: tenantId
        ? db.executionLogs.filter((l) => l.tenantId !== tenantId)
        : [],
    });
  },

  // --- LANDING PAGE CUSTOM FORMS & CUSTOM SURVEYS ---
  getCustomForms(tenantId: string): CustomFormDef[] {
    return loadDatabase()
      .customForms.filter((f) => f.tenantId === tenantId)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  },

  createCustomForm(
    tenantId: string,
    input: {
      name: string;
      description?: string;
      submitLabel?: string;
      successMessage?: string;
      routeToInbox?: boolean;
      fields: CustomFormField[];
    }
  ): CustomFormDef {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const created: CustomFormDef = {
      id: uid('form'),
      tenantId,
      name: input.name.trim() || 'Custom Lead Form',
      description: input.description?.trim() || undefined,
      submitLabel: input.submitLabel?.trim() || 'Submit Request',
      successMessage:
        input.successMessage?.trim() ||
        'Thanks! Your submission was received and our team will text you shortly.',
      routeToInbox: input.routeToInbox ?? true,
      fields: input.fields,
      submissionCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    saveDatabase({
      ...db,
      customForms: [created, ...db.customForms],
    });
    return created;
  },

  updateCustomForm(
    formId: string,
    patch: Partial<Omit<CustomFormDef, 'id' | 'tenantId' | 'createdAt'>>
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      customForms: db.customForms.map((f) =>
        f.id === formId ? { ...f, ...patch, updatedAt: now } : f
      ),
    });
  },

  deleteCustomForm(formId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      customForms: db.customForms.filter((f) => f.id !== formId),
    });
  },

  getCustomSurveys(tenantId: string): CustomSurveyDef[] {
    return loadDatabase()
      .customSurveys.filter((s) => s.tenantId === tenantId)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  },

  createCustomSurvey(
    tenantId: string,
    input: {
      name: string;
      description?: string;
      displayMode?: CustomSurveyDef['displayMode'];
      submitLabel?: string;
      thankYouMessage?: string;
      questions: CustomSurveyQuestion[];
    }
  ): CustomSurveyDef {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const created: CustomSurveyDef = {
      id: uid('survey'),
      tenantId,
      name: input.name.trim() || 'Customer Satisfaction Survey',
      description: input.description?.trim() || undefined,
      displayMode: input.displayMode || 'step_by_step',
      submitLabel: input.submitLabel?.trim() || 'Submit Survey',
      thankYouMessage:
        input.thankYouMessage?.trim() ||
        'Thank you for sharing your feedback with us!',
      questions: input.questions,
      responseCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    saveDatabase({
      ...db,
      customSurveys: [created, ...db.customSurveys],
    });
    return created;
  },

  updateCustomSurvey(
    surveyId: string,
    patch: Partial<Omit<CustomSurveyDef, 'id' | 'tenantId' | 'createdAt'>>
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      customSurveys: db.customSurveys.map((s) =>
        s.id === surveyId ? { ...s, ...patch, updatedAt: now } : s
      ),
    });
  },

  deleteCustomSurvey(surveyId: string): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      customSurveys: db.customSurveys.filter((s) => s.id !== surveyId),
    });
  },

  getFormSurveySubmissions(tenantId: string): FormSurveySubmission[] {
    return loadDatabase()
      .formSurveySubmissions.filter((sub) => sub.tenantId === tenantId)
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
  },

  submitCustomFormOrSurvey(
    tenantId: string,
    input: {
      kind: 'form' | 'survey';
      itemId: string;
      itemName: string;
      respondentName?: string;
      respondentContact?: string;
      answers: Record<string, string>;
      scoreSummary?: string;
      routeToInbox?: boolean;
    }
  ): FormSurveySubmission {
    let conversationId: string | undefined;
    const answerLines = Object.entries(input.answers)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' | ');

    if (input.routeToInbox !== false && (input.respondentName || input.respondentContact)) {
      const conv = this.createConversationRequest(tenantId, {
        contactName: input.respondentName?.trim() || 'Website Respondent',
        contactPhone: input.respondentContact?.includes('@')
          ? ''
          : input.respondentContact?.trim() || '',
        contactEmail: input.respondentContact?.includes('@')
          ? input.respondentContact?.trim()
          : undefined,
        channel: 'Web',
        requestedService: `${
          input.kind === 'survey' ? 'Survey' : 'Form'
        }: ${input.itemName}`,
        estimatedValue: 0,
        initialMessage: answerLines || `Submitted ${input.itemName}`,
      });
      conversationId = conv.id;
    }

    const db = loadDatabase();
    const now = new Date().toISOString();
    const record: FormSurveySubmission = {
      id: uid('sub'),
      tenantId,
      kind: input.kind,
      itemId: input.itemId,
      itemName: input.itemName,
      respondentName: input.respondentName?.trim() || undefined,
      respondentContact: input.respondentContact?.trim() || undefined,
      answers: input.answers,
      scoreSummary: input.scoreSummary,
      conversationId,
      submittedAt: now,
    };

    saveDatabase({
      ...db,
      formSurveySubmissions: [record, ...db.formSurveySubmissions],
      customForms:
        input.kind === 'form'
          ? db.customForms.map((f) =>
              f.id === input.itemId
                ? { ...f, submissionCount: f.submissionCount + 1 }
                : f
            )
          : db.customForms,
      customSurveys:
        input.kind === 'survey'
          ? db.customSurveys.map((s) =>
              s.id === input.itemId
                ? { ...s, responseCount: s.responseCount + 1 }
                : s
            )
          : db.customSurveys,
      notifications: [
        {
          id: uid('not'),
          tenantId,
          category: 'reply',
          title: `New ${input.kind === 'survey' ? 'Survey Response' : 'Form Submission'}: ${input.itemName}`,
          body: `${input.respondentName || 'Visitor'}${
            input.scoreSummary ? ` · ${input.scoreSummary}` : ''
          }`,
          timestamp: now,
          read: false,
          targetView: 'landing_page',
          targetId: conversationId,
        },
        ...db.notifications,
      ],
      executionLogs: [
        {
          id: uid('log'),
          tenantId,
          category: 'landing_page',
          action: `${input.kind === 'survey' ? 'Survey' : 'Form'} Submitted`,
          actor: input.respondentName || 'Website Visitor',
          status: 'success',
          summary: `"${input.itemName}" completed${
            conversationId ? ' and routed to Inbox.' : '.'
          }`,
          payloadJson: JSON.stringify(input.answers),
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });

    return record;
  },

  deleteFormSurveySubmission(tenantId: string, submissionId: string): void {
    const db = loadDatabase();
    const target = db.formSurveySubmissions.find(
      (s) => s.tenantId === tenantId && s.id === submissionId
    );
    if (!target) return;
    saveDatabase({
      ...db,
      formSurveySubmissions: db.formSurveySubmissions.filter(
        (s) => !(s.tenantId === tenantId && s.id === submissionId)
      ),
      customForms:
        target.kind === 'form'
          ? db.customForms.map((f) =>
              f.id === target.itemId
                ? { ...f, submissionCount: Math.max(0, f.submissionCount - 1) }
                : f
            )
          : db.customForms,
      customSurveys:
        target.kind === 'survey'
          ? db.customSurveys.map((s) =>
              s.id === target.itemId
                ? { ...s, responseCount: Math.max(0, s.responseCount - 1) }
                : s
            )
          : db.customSurveys,
    });
  },

  duplicateCustomForm(tenantId: string, formId: string): CustomFormDef | null {
    const db = loadDatabase();
    const src = db.customForms.find(
      (f) => f.tenantId === tenantId && f.id === formId
    );
    if (!src) return null;
    const now = new Date().toISOString();
    const copy: CustomFormDef = {
      ...src,
      id: uid('frm'),
      name: `${src.name} (Copy)`,
      fields: src.fields.map((fld) => ({ ...fld, id: uid('fld') })),
      submissionCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    saveDatabase({
      ...db,
      customForms: [copy, ...db.customForms],
    });
    return copy;
  },

  duplicateCustomSurvey(tenantId: string, surveyId: string): CustomSurveyDef | null {
    const db = loadDatabase();
    const src = db.customSurveys.find(
      (s) => s.tenantId === tenantId && s.id === surveyId
    );
    if (!src) return null;
    const now = new Date().toISOString();
    const copy: CustomSurveyDef = {
      ...src,
      id: uid('srv'),
      name: `${src.name} (Copy)`,
      questions: src.questions.map((q) => ({ ...q, id: uid('sq') })),
      responseCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    saveDatabase({
      ...db,
      customSurveys: [copy, ...db.customSurveys],
    });
    return copy;
  },

  // --- SUB-ACCOUNT CUSTOM DOMAINS & GETPOCKETDESK.CA OVERRIDES ---
  updateTenantCustomDomain(
    tenantId: string,
    customDomain: string,
    verified = false
  ): void {
    const clean = customDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              customDomain: clean || undefined,
              customDomainVerified: clean ? verified : false,
            }
          : t
      ),
      landingPages: db.landingPages.map((p) =>
        p.tenantId === tenantId
          ? {
              ...p,
              customDomain: clean || undefined,
              customDomainVerified: clean ? verified : false,
              customDomainStatus: !clean
                ? 'unconfigured'
                : verified
                ? 'verified'
                : 'pending_dns',
              updatedAt: now,
            }
          : p
      ),
    });
  },

  getMarketingSiteOverrides(): MarketingSiteOverrides {
    return loadDatabase().marketingSiteOverrides || {};
  },

  saveMarketingSiteOverrides(patch: MarketingSiteOverrides): MarketingSiteOverrides {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const next: MarketingSiteOverrides = {
      ...(db.marketingSiteOverrides || {}),
      ...patch,
      updatedAt: now,
    };
    saveDatabase({
      ...db,
      marketingSiteOverrides: next,
      executionLogs: [
        {
          id: uid('log'),
          tenantId: 'hq',
          category: 'landing_page',
          action: 'Marketing Site Updated',
          actor: db.agencySettings.founderName || 'Founder HQ',
          status: 'success',
          summary: 'Published updates to getpocketdesk.ca hero/SEO/pricing overrides.',
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
    return next;
  },

  resetMarketingSiteOverrides(): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      marketingSiteOverrides: undefined,
    });
  },

  // --- SAAS REBILLING PAYMENT GATEWAYS & CHARGES ---
  getPaymentGateways(): PaymentGatewayConfig[] {
    return [...loadDatabase().paymentGateways].sort((a, b) =>
      a.isDefault === b.isDefault
        ? a.createdAt < b.createdAt
          ? 1
          : -1
        : a.isDefault
        ? -1
        : 1
    );
  },

  addPaymentGateway(input: {
    provider: PaymentProviderType;
    label: string;
    accountIdentifier: string;
    checkoutBaseUrl?: string;
    instructions?: string;
    feePct?: number;
    supportsRecurring?: boolean;
  }): PaymentGatewayConfig {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const isFirst = db.paymentGateways.length === 0;
    const created: PaymentGatewayConfig = {
      id: uid('pgw'),
      provider: input.provider,
      label: input.label.trim() || 'Payment Gateway',
      accountIdentifier: input.accountIdentifier.trim(),
      checkoutBaseUrl: input.checkoutBaseUrl?.trim() || undefined,
      instructions: input.instructions?.trim() || undefined,
      feePct: input.feePct ?? (input.provider === 'interac_etransfer' ? 0 : 2.9),
      isDefault: isFirst,
      status: 'connected',
      supportsRecurring: input.supportsRecurring ?? true,
      createdAt: now,
      updatedAt: now,
    };

    saveDatabase({
      ...db,
      paymentGateways: [created, ...db.paymentGateways],
      executionLogs: [
        {
          id: uid('log'),
          tenantId: 'hq',
          category: 'billing',
          action: 'Payment Gateway Connected',
          actor: 'Founder HQ',
          status: 'success',
          summary: `Connected ${created.label} (${created.provider}) for SaaS rebilling.`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
    return created;
  },

  updatePaymentGateway(
    gatewayId: string,
    patch: Partial<Omit<PaymentGatewayConfig, 'id' | 'createdAt'>>
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      paymentGateways: db.paymentGateways.map((g) =>
        g.id === gatewayId ? { ...g, ...patch, updatedAt: now } : g
      ),
    });
  },

  setDefaultPaymentGateway(gatewayId: string): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      paymentGateways: db.paymentGateways.map((g) => ({
        ...g,
        isDefault: g.id === gatewayId,
        updatedAt: now,
      })),
    });
  },

  deletePaymentGateway(gatewayId: string): void {
    const db = loadDatabase();
    const remaining = db.paymentGateways.filter((g) => g.id !== gatewayId);
    if (remaining.length > 0 && !remaining.some((g) => g.isDefault)) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    saveDatabase({
      ...db,
      paymentGateways: remaining,
    });
  },

  getSaaSCharges(): SaaSRebillingCharge[] {
    return [...loadDatabase().saasCharges].sort((a, b) =>
      a.createdAt < b.createdAt ? 1 : -1
    );
  },

  createSaaSCharge(input: {
    tenantId: string;
    tenantName: string;
    amount: number;
    description: string;
    gatewayId: string;
    gatewayLabel: string;
    checkoutUrl: string;
  }): SaaSRebillingCharge {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const created: SaaSRebillingCharge = {
      id: uid('chg'),
      ...input,
      status: 'pending_link',
      createdAt: now,
    };
    saveDatabase({
      ...db,
      saasCharges: [created, ...db.saasCharges],
      executionLogs: [
        {
          id: uid('log'),
          tenantId: input.tenantId,
          category: 'billing',
          action: 'SaaS Rebilling Payment Link Created',
          actor: 'Founder HQ',
          status: 'success',
          summary: `Created $${input.amount.toFixed(2)} checkout via ${input.gatewayLabel} for ${input.tenantName}.`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });
    return created;
  },

  toggleSaaSChargePaid(chargeId: string): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const target = db.saasCharges.find((c) => c.id === chargeId);
    const nextStatus: SaaSRebillingCharge['status'] =
      target?.status === 'paid' ? 'pending_link' : 'paid';
    saveDatabase({
      ...db,
      saasCharges: db.saasCharges.map((c) =>
        c.id === chargeId ? { ...c, status: nextStatus } : c
      ),
      executionLogs: target
        ? [
            {
              id: uid('log'),
              tenantId: target.tenantId,
              category: 'billing',
              action:
                nextStatus === 'paid'
                  ? 'SaaS Rebilling Charge Marked Paid'
                  : 'SaaS Rebilling Charge Reopened',
              actor: 'Founder HQ',
              status: 'success',
              summary: `${target.tenantName} · $${target.amount.toFixed(2)} (${target.gatewayLabel}).`,
              timestamp: now,
            },
            ...db.executionLogs,
          ]
        : db.executionLogs,
    });
  },

  // --- INBOUND EMAIL ROUTING (SUPPORT / SALES / BILLING / GENERAL -> INBOX) ---
  getInboundEmailRoutes(tenantId = 'hq'): InboundEmailRoute[] {
    const db = loadDatabase();
    const routes = db.inboundEmailRoutes ?? createDefaultInboundEmailRoutes(
      db.agencySettings?.routingTargetEmail || 'direct.aidanross@gmail.com'
    );
    return routes.filter((r) => r.tenantId === tenantId);
  },

  addInboundEmailRoute(
    tenantId: string,
    input: {
      address: string;
      department: InboundEmailDepartment;
      label: string;
      autoCreateContact?: boolean;
      autoAssignTo?: string;
      defaultTags?: string[];
      forwardToEmail?: string;
      priority?: 'normal' | 'high' | 'urgent';
      enabled?: boolean;
    }
  ): { ok: true; route: InboundEmailRoute } | { ok: false; error: string } {
    const cleanAddress = input.address.trim().toLowerCase();
    if (!cleanAddress || !cleanAddress.includes('@')) {
      return { ok: false, error: 'Enter a valid email address (e.g. support@getpocketdesk.ca).' };
    }
    const db = loadDatabase();
    const current = db.inboundEmailRoutes ?? createDefaultInboundEmailRoutes(
      db.agencySettings?.routingTargetEmail || 'direct.aidanross@gmail.com'
    );
    if (
      current.some(
        (r) => r.tenantId === tenantId && r.address.toLowerCase() === cleanAddress
      )
    ) {
      return { ok: false, error: `${cleanAddress} is already in your routing list.` };
    }
    const deptLabel =
      input.label.trim() ||
      input.department.charAt(0).toUpperCase() + input.department.slice(1);
    const route: InboundEmailRoute = {
      id: uid('er'),
      tenantId,
      address: cleanAddress,
      department: input.department,
      label: deptLabel,
      enabled: input.enabled ?? true,
      autoCreateContact: input.autoCreateContact ?? true,
      autoAssignTo: input.autoAssignTo?.trim() || undefined,
      defaultTags:
        input.defaultTags && input.defaultTags.length > 0
          ? input.defaultTags
          : [deptLabel, 'Email'],
      forwardToEmail: input.forwardToEmail?.trim() || undefined,
      priority: input.priority || (input.department === 'support' ? 'high' : 'normal'),
      receivedCount: 0,
      createdAt: new Date().toISOString(),
    };
    saveDatabase({
      ...db,
      inboundEmailRoutes: [...current, route],
    });
    return { ok: true, route };
  },

  updateInboundEmailRoute(
    routeId: string,
    patch: Partial<
      Pick<
        InboundEmailRoute,
        | 'address'
        | 'department'
        | 'label'
        | 'enabled'
        | 'autoCreateContact'
        | 'autoAssignTo'
        | 'defaultTags'
        | 'forwardToEmail'
        | 'priority'
      >
    >
  ): InboundEmailRoute | null {
    const db = loadDatabase();
    const current = db.inboundEmailRoutes ?? createDefaultInboundEmailRoutes(
      db.agencySettings?.routingTargetEmail || 'direct.aidanross@gmail.com'
    );
    let updated: InboundEmailRoute | null = null;
    const nextRoutes = current.map((r) => {
      if (r.id !== routeId) return r;
      updated = {
        ...r,
        ...patch,
        address:
          patch.address !== undefined
            ? patch.address.trim().toLowerCase()
            : r.address,
      };
      return updated;
    });
    if (!updated) return null;
    saveDatabase({
      ...db,
      inboundEmailRoutes: nextRoutes,
    });
    return updated;
  },

  deleteInboundEmailRoute(routeId: string): void {
    const db = loadDatabase();
    const current = db.inboundEmailRoutes ?? createDefaultInboundEmailRoutes(
      db.agencySettings?.routingTargetEmail || 'direct.aidanross@gmail.com'
    );
    saveDatabase({
      ...db,
      inboundEmailRoutes: current.filter((r) => r.id !== routeId),
    });
  },

  ingestInboundEmail(
    tenantId: string,
    input: {
      toAddress: string;
      fromEmail: string;
      fromName?: string;
      subject: string;
      body: string;
      externalMessageId?: string;
      timestamp?: string;
    }
  ): {
    ok: boolean;
    duplicate?: boolean;
    unmatched?: boolean;
    conversation?: Conversation;
    route?: InboundEmailRoute;
  } {
    const db = loadDatabase();
    const now = input.timestamp || new Date().toISOString();

    if (
      input.externalMessageId &&
      db.messages.some(
        (m) =>
          m.tenantId === tenantId &&
          m.externalMessageId === input.externalMessageId
      )
    ) {
      return { ok: true, duplicate: true };
    }

    const extractAddr = (raw: string): string => {
      const match = raw.match(/<([^>]+)>/);
      return (match ? match[1] : raw).trim().toLowerCase();
    };
    const stripPlus = (addr: string): string => {
      const [local, domain] = addr.split('@');
      if (!domain) return addr;
      return `${local.split('+')[0]}@${domain}`;
    };

    const candidateTargets = input.toAddress
      .split(',')
      .map((part) => extractAddr(part))
      .filter(Boolean);
    const routes = db.inboundEmailRoutes ?? createDefaultInboundEmailRoutes(
      db.agencySettings?.routingTargetEmail || 'direct.aidanross@gmail.com'
    );
    const tenantRoutes = routes.filter(
      (r) => r.tenantId === tenantId && r.enabled
    );
    const matchedRoute = tenantRoutes.find((r) => {
      const target = r.address.toLowerCase();
      return candidateTargets.some(
        (c) => c === target || stripPlus(c) === stripPlus(target)
      );
    });

    if (!matchedRoute) {
      return { ok: false, unmatched: true };
    }

    const cleanFrom = extractAddr(input.fromEmail);
    const cleanName =
      input.fromName?.trim() ||
      (input.fromEmail.includes('<')
        ? input.fromEmail.split('<')[0].replace(/["']/g, '').trim()
        : cleanFrom.split('@')[0]) ||
      cleanFrom;
    const cleanSubject = input.subject.trim() || `(No subject) — ${matchedRoute.label}`;
    const cleanBody = input.body.trim() || '(Empty email body)';

    const existingConv = db.conversations.find(
      (c) =>
        c.tenantId === tenantId &&
        c.contactEmail?.toLowerCase() === cleanFrom &&
        c.requestedService.toLowerCase() === matchedRoute.label.toLowerCase()
    );

    let conv: Conversation;
    let nextConversations: Conversation[];

    if (existingConv) {
      conv = {
        ...existingConv,
        unreadCount: existingConv.unreadCount + 1,
        status: 'needs_owner',
        assignedTo: existingConv.assignedTo || matchedRoute.autoAssignTo,
        priority: matchedRoute.priority,
        lastMessageAt: now,
        lastMessagePreview: `Email (${matchedRoute.label}): ${cleanSubject}`,
      };
      nextConversations = db.conversations.map((c) =>
        c.id === existingConv.id ? conv : c
      );
    } else {
      conv = {
        id: uid('conv'),
        tenantId,
        contactName: cleanName,
        contactPhone: '',
        contactEmail: cleanFrom,
        channel: 'Email',
        status: 'needs_owner',
        aiAutopilot: false,
        assignedTo: matchedRoute.autoAssignTo,
        priority: matchedRoute.priority,
        requestedService: matchedRoute.label,
        estimatedValue: matchedRoute.department === 'sales' ? 449 : 0,
        unreadCount: 1,
        lastMessageAt: now,
        lastMessagePreview: `Email (${matchedRoute.label}): ${cleanSubject}`,
      };
      nextConversations = [conv, ...db.conversations];
    }

    const msg: Message = {
      id: uid('msg'),
      tenantId,
      conversationId: conv.id,
      sender: 'inbound',
      channel: 'Email',
      subject: cleanSubject,
      emailFrom: cleanFrom,
      emailTo: matchedRoute.address,
      externalMessageId: input.externalMessageId,
      deliveryStatus: `Routed to ${matchedRoute.label}`,
      body: cleanBody,
      timestamp: now,
    };

    const existingContact = db.contacts.find(
      (c) =>
        c.tenantId === tenantId && c.email?.toLowerCase() === cleanFrom
    );
    let nextContacts = db.contacts;
    if (matchedRoute.autoCreateContact) {
      if (existingContact) {
        const mergedTags = Array.from(
          new Set([...existingContact.tags, ...matchedRoute.defaultTags])
        );
        nextContacts = db.contacts.map((c) =>
          c.id === existingContact.id
            ? {
                ...c,
                tags: mergedTags,
                assignedTo: c.assignedTo || matchedRoute.autoAssignTo,
                conversationId: conv.id,
              }
            : c
        );
      } else {
        nextContacts = [
          {
            id: uid('cnt'),
            tenantId,
            name: cleanName,
            email: cleanFrom,
            phone: '',
            tags: [...matchedRoute.defaultTags],
            source: 'inbox',
            createdAt: now,
            assignedTo: matchedRoute.autoAssignTo,
            conversationId: conv.id,
            statusLabel: matchedRoute.label,
            notes: `Created automatically from inbound email to ${matchedRoute.address}.`,
          },
          ...db.contacts,
        ];
      }
    }

    const notif: NotificationItem = {
      id: uid('notif'),
      tenantId,
      category: 'reply',
      title: `${matchedRoute.label} Email · ${cleanName}`,
      body: cleanSubject,
      timestamp: now,
      read: false,
      targetView: 'inbox',
      targetId: conv.id,
    };

    const updatedRoute: InboundEmailRoute = {
      ...matchedRoute,
      receivedCount: matchedRoute.receivedCount + 1,
      lastReceivedAt: now,
    };

    saveDatabase({
      ...db,
      conversations: nextConversations,
      messages: [...db.messages, msg],
      contacts: nextContacts,
      notifications: [notif, ...db.notifications],
      inboundEmailRoutes: routes.map((r) =>
        r.id === matchedRoute.id ? updatedRoute : r
      ),
      executionLogs: [
        {
          id: uid('log'),
          tenantId,
          category: 'messaging',
          action: `Inbound Email Routed (${matchedRoute.label})`,
          actor: matchedRoute.address,
          status: 'success',
          summary: `From ${cleanFrom} → ${matchedRoute.address} ("${cleanSubject}")`,
          timestamp: now,
        },
        ...db.executionLogs,
      ],
    });

    return { ok: true, conversation: conv, route: updatedRoute };
  },

  mergeServerBookingsAndLeads(
    tenantId: string,
    bookings: {
      id: string;
      serviceId: string;
      serviceName: string;
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      startsAt: string;
      endsAt: string;
      status: 'confirmed' | 'pending';
      price: number;
      depositPaid?: number;
      location?: string;
      postalCode?: string;
      notes?: string;
      portalToken?: string;
      meetLink?: string;
      googleEventId?: string;
      createdAt?: string;
    }[],
    leads: {
      id: string;
      businessName: string;
      city: string;
      vertical: string;
      contactPhone: string;
      magicLinkUrl: string;
      createdAt?: string;
    }[]
  ): { addedBookings: number; addedLeads: number } {
    const db = loadDatabase();
    let changed = false;
    let addedBookings = 0;
    let addedLeads = 0;
    const nextAppointments = [...db.appointments];
    const nextConversations = [...db.conversations];
    const nextMessages = [...db.messages];
    const nextNotifications = [...db.notifications];

    for (const b of bookings) {
      const exists = nextAppointments.some(
        (a) =>
          a.id === b.id ||
          (a.tenantId === tenantId &&
            a.startsAt === b.startsAt &&
            a.customerPhone === b.customerPhone)
      );
      if (exists) continue;
      changed = true;
      addedBookings += 1;

      const convId = `conv-srv-${b.id}`;
      const existingConv = nextConversations.find(
        (c) =>
          c.tenantId === tenantId &&
          (c.id === convId ||
            (b.customerPhone && c.contactPhone === b.customerPhone))
      );
      const targetConvId = existingConv?.id || convId;
      if (!existingConv) {
        nextConversations.unshift({
          id: targetConvId,
          tenantId,
          contactName: b.customerName,
          contactPhone: b.customerPhone,
          contactEmail: b.customerEmail,
          channel: 'Web',
          status: 'booked',
          aiAutopilot: true,
          requestedService: b.serviceName,
          estimatedValue: b.price,
          bookedRevenue: b.price,
          unreadCount: 1,
          lastMessageAt: b.createdAt || new Date().toISOString(),
          lastMessagePreview: `Online booking (${b.status}): ${b.serviceName}`,
        });
      }

      nextAppointments.unshift({
        id: b.id,
        tenantId,
        title: `${b.serviceName} — ${b.customerName}`,
        serviceId: b.serviceId || 'svc-1',
        serviceName: b.serviceName,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        customerEmail: b.customerEmail,
        startsAt: b.startsAt,
        endsAt: b.endsAt,
        status: b.status,
        price: b.price,
        depositPaid: b.depositPaid,
        location: b.location,
        postalCode: b.postalCode,
        notes: b.notes,
        conversationId: targetConvId,
        portalToken: b.portalToken,
        meetLink: b.meetLink,
        googleEventId: b.googleEventId,
      });

      nextMessages.push({
        id: `msg-srv-${b.id}`,
        tenantId,
        conversationId: targetConvId,
        sender: 'system',
        systemType: 'appointment_confirmed',
        body: `Synced Online Booking from getpocketdesk.ca: ${b.serviceName} (${b.customerName})`,
        timestamp: b.createdAt || new Date().toISOString(),
        meetLink: b.meetLink,
      });

      nextNotifications.unshift({
        id: `notif-srv-${b.id}`,
        tenantId,
        category: 'booking',
        title: `Online Booking: ${b.customerName}`,
        body: `${b.serviceName} · ${new Date(b.startsAt).toLocaleString()}`,
        timestamp: b.createdAt || new Date().toISOString(),
        read: false,
        targetView: 'calendar',
        targetId: b.id,
      });
    }

    if (tenantId === 'hq') {
      for (const lead of leads) {
        const convId = `conv-lead-${lead.id}`;
        const exists = nextConversations.some(
          (c) => c.id === convId || (c.tenantId === 'hq' && c.contactPhone === lead.contactPhone && c.requestedService.includes(lead.businessName))
        );
        if (exists) continue;
        changed = true;
        addedLeads += 1;

        const ts = lead.createdAt || new Date().toISOString();
        nextConversations.unshift({
          id: convId,
          tenantId: 'hq',
          contactName: lead.businessName,
          contactPhone: lead.contactPhone,
          channel: 'SMS',
          status: 'needs_owner',
          aiAutopilot: true,
          requestedService: `Demo Link (${lead.city})`,
          estimatedValue: 199,
          unreadCount: 1,
          lastMessageAt: ts,
          lastMessagePreview: `Requested live demo SMS for ${lead.businessName}`,
          prospectAudit: {
            businessName: lead.businessName,
            vertical:
              (['detailing', 'cleaning', 'plumbing', 'landscaping', 'trades'].includes(
                lead.vertical
              )
                ? lead.vertical
                : 'trades') as BusinessVertical,
            city: lead.city || 'Canada',
            googleReviewsCount: 0,
            googleRating: 0,
            estimatedMissedCallsPerWeek: 5,
            responseGapSummary: 'Requested live interactive SMS demo link from getpocketdesk.ca.',
            reviewGapSummary: 'Check Google review volume before walkthrough.',
            magicConfigUrl: lead.magicLinkUrl,
            stage: 'magic_link_sent',
          },
        });

        nextMessages.push({
          id: `msg-lead-${lead.id}`,
          tenantId: 'hq',
          conversationId: convId,
          sender: 'system',
          systemType: 'magic_link_opened',
          body: `Visitor requested live demo texted to ${lead.contactPhone}: ${lead.magicLinkUrl}`,
          timestamp: ts,
        });

        nextNotifications.unshift({
          id: `notif-lead-${lead.id}`,
          tenantId: 'hq',
          category: 'reply',
          title: `Warm Demo Request: ${lead.businessName}`,
          body: `${lead.contactPhone} (${lead.city})`,
          timestamp: ts,
          read: false,
          targetView: 'inbox',
          targetId: convId,
        });
      }
    }

    if (changed) {
      saveDatabase({
        ...db,
        appointments: nextAppointments,
        conversations: nextConversations,
        messages: nextMessages,
        notifications: nextNotifications,
      });
    }

    return { addedBookings, addedLeads };
  },

  // --- MULTI-PIPELINE SALES PIPELINES & DEALS (Tenant-Scoped) ---
  getSalesPipelines(tenantId: string): SalesPipeline[] {
    const list = (loadDatabase().salesPipelines || []).filter(
      (p) => p.tenantId === tenantId
    );
    return list;
  },

  createSalesPipeline(
    tenantId: string,
    input: {
      name: string;
      description?: string;
      currency?: string;
      stages?: PipelineStage[];
      isDefault?: boolean;
    }
  ): SalesPipeline {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const existing = (db.salesPipelines || []).filter(
      (p) => p.tenantId === tenantId
    );
    const defaultStages: PipelineStage[] =
      input.stages && input.stages.length > 0
        ? input.stages
        : [
            { id: uid('stg'), name: 'New Prospect', probability: 15, color: 'slate' },
            { id: uid('stg'), name: 'Qualified', probability: 40, color: 'sky' },
            { id: uid('stg'), name: 'Proposal Sent', probability: 75, color: 'amber' },
            { id: uid('stg'), name: 'Closed Won', probability: 100, color: 'emerald', isWonStage: true },
            { id: uid('stg'), name: 'Closed Lost', probability: 0, color: 'rose', isLostStage: true },
          ];

    const created: SalesPipeline = {
      id: uid('pipe'),
      tenantId,
      name: input.name.trim() || 'New Sales Pipeline',
      description: input.description?.trim() || undefined,
      currency: input.currency || 'CAD',
      stages: defaultStages,
      isDefault: input.isDefault ?? existing.length === 0,
      createdAt: now,
      updatedAt: now,
    };

    const nextPipelines = input.isDefault
      ? (db.salesPipelines || []).map((p) =>
          p.tenantId === tenantId ? { ...p, isDefault: false } : p
        )
      : [...(db.salesPipelines || [])];

    saveDatabase({
      ...db,
      salesPipelines: [...nextPipelines, created],
    });
    return created;
  },

  updateSalesPipeline(
    tenantId: string,
    pipelineId: string,
    patch: Partial<
      Pick<
        SalesPipeline,
        'name' | 'description' | 'currency' | 'stages' | 'isDefault'
      >
    >
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const nextPipelines = (db.salesPipelines || []).map((p) => {
      if (p.tenantId !== tenantId) return p;
      if (p.id === pipelineId) {
        return {
          ...p,
          ...patch,
          updatedAt: now,
        };
      }
      if (patch.isDefault) {
        return { ...p, isDefault: false };
      }
      return p;
    });

    // If stages were updated, move any orphaned deals to the first available stage
    const targetPipeline = nextPipelines.find(
      (p) => p.tenantId === tenantId && p.id === pipelineId
    );
    const validStageIds = new Set(
      (targetPipeline?.stages || []).map((s) => s.id)
    );
    const fallbackStageId = targetPipeline?.stages[0]?.id;

    const nextDeals =
      patch.stages && fallbackStageId
        ? (db.pipelineDeals || []).map((d) => {
            if (
              d.tenantId === tenantId &&
              d.pipelineId === pipelineId &&
              !validStageIds.has(d.stageId)
            ) {
              const stage = targetPipeline?.stages[0];
              return {
                ...d,
                stageId: fallbackStageId,
                status: stage?.isWonStage
                  ? ('won' as DealStatus)
                  : stage?.isLostStage
                  ? ('lost' as DealStatus)
                  : d.status,
                stageEnteredAt: now,
                updatedAt: now,
              };
            }
            return d;
          })
        : db.pipelineDeals || [];

    saveDatabase({
      ...db,
      salesPipelines: nextPipelines,
      pipelineDeals: nextDeals,
    });
  },

  deleteSalesPipeline(tenantId: string, pipelineId: string): boolean {
    const db = loadDatabase();
    const tenantPipelines = (db.salesPipelines || []).filter(
      (p) => p.tenantId === tenantId
    );
    if (!tenantPipelines.some((p) => p.id === pipelineId)) return false;

    const remaining = (db.salesPipelines || []).filter(
      (p) => !(p.tenantId === tenantId && p.id === pipelineId)
    );
    const hasDefault = remaining.some(
      (p) => p.tenantId === tenantId && p.isDefault
    );
    let promoted = false;
    const normalizedRemaining = remaining.map((p) => {
      if (!hasDefault && !promoted && p.tenantId === tenantId) {
        promoted = true;
        return { ...p, isDefault: true };
      }
      return p;
    });

    saveDatabase({
      ...db,
      salesPipelines: normalizedRemaining,
      pipelineDeals: (db.pipelineDeals || []).filter(
        (d) => !(d.tenantId === tenantId && d.pipelineId === pipelineId)
      ),
    });
    return true;
  },

  getPipelineDeals(tenantId: string, pipelineId?: string): PipelineDeal[] {
    return (loadDatabase().pipelineDeals || [])
      .filter(
        (d) =>
          d.tenantId === tenantId && (!pipelineId || d.pipelineId === pipelineId)
      )
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  },

  createPipelineDeal(
    tenantId: string,
    input: {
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
      status?: DealStatus;
      source?: string;
      assignedTo?: string;
      expectedCloseDate?: string;
      tags?: string[];
      notes?: string;
      priority?: 'low' | 'normal' | 'high';
    }
  ): PipelineDeal {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const pipeline = (db.salesPipelines || []).find(
      (p) => p.tenantId === tenantId && p.id === input.pipelineId
    );
    const stage = pipeline?.stages.find((s) => s.id === input.stageId);
    const derivedStatus: DealStatus =
      input.status ||
      (stage?.isWonStage ? 'won' : stage?.isLostStage ? 'lost' : 'open');

    const deal: PipelineDeal = {
      id: uid('deal'),
      tenantId,
      pipelineId: input.pipelineId,
      stageId: input.stageId,
      title: input.title.trim() || 'Untitled Deal',
      companyName: input.companyName?.trim() || undefined,
      contactId: input.contactId || undefined,
      contactName: input.contactName?.trim() || undefined,
      contactPhone: input.contactPhone?.trim() || undefined,
      contactEmail: input.contactEmail?.trim() || undefined,
      conversationId: input.conversationId || undefined,
      value: Math.max(0, Number(input.value) || 0),
      status: derivedStatus,
      source: input.source?.trim() || 'Outbound',
      assignedTo: input.assignedTo?.trim() || undefined,
      expectedCloseDate: input.expectedCloseDate || undefined,
      tags: input.tags || [],
      notes: input.notes?.trim() || undefined,
      priority: input.priority || 'normal',
      stageEnteredAt: now,
      createdAt: now,
      updatedAt: now,
    };

    saveDatabase({
      ...db,
      pipelineDeals: [deal, ...(db.pipelineDeals || [])],
    });
    return deal;
  },

  updatePipelineDeal(
    tenantId: string,
    dealId: string,
    patch: Partial<PipelineDeal>
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    saveDatabase({
      ...db,
      pipelineDeals: (db.pipelineDeals || []).map((d) => {
        if (d.tenantId !== tenantId || d.id !== dealId) return d;
        const stageChanged = patch.stageId && patch.stageId !== d.stageId;
        return {
          ...d,
          ...patch,
          stageEnteredAt: stageChanged ? now : d.stageEnteredAt,
          updatedAt: now,
        };
      }),
    });
  },

  movePipelineDeal(
    tenantId: string,
    dealId: string,
    targetStageId: string,
    targetPipelineId?: string
  ): void {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const existing = (db.pipelineDeals || []).find(
      (d) => d.tenantId === tenantId && d.id === dealId
    );
    if (!existing) return;
    const nextPipelineId = targetPipelineId || existing.pipelineId;
    const pipeline = (db.salesPipelines || []).find(
      (p) => p.tenantId === tenantId && p.id === nextPipelineId
    );
    const stage = pipeline?.stages.find((s) => s.id === targetStageId);
    const nextStatus: DealStatus = stage?.isWonStage
      ? 'won'
      : stage?.isLostStage
      ? 'lost'
      : 'open';

    saveDatabase({
      ...db,
      pipelineDeals: (db.pipelineDeals || []).map((d) =>
        d.tenantId === tenantId && d.id === dealId
          ? {
              ...d,
              pipelineId: nextPipelineId,
              stageId: targetStageId,
              status: nextStatus,
              lostReason: nextStatus === 'lost' ? d.lostReason : undefined,
              stageEnteredAt: now,
              updatedAt: now,
            }
          : d
      ),
    });
  },

  deletePipelineDeal(tenantId: string, dealId: string): boolean {
    return this.deletePipelineDeals(tenantId, [dealId]) > 0;
  },

  deletePipelineDeals(tenantId: string, dealIds: string[]): number {
    if (dealIds.length === 0) return 0;
    const idSet = new Set(dealIds);
    const db = loadDatabase();
    const before = (db.pipelineDeals || []).length;
    const next = (db.pipelineDeals || []).filter(
      (d) => !(d.tenantId === tenantId && idSet.has(d.id))
    );
    const removed = before - next.length;
    if (removed > 0) {
      saveDatabase({ ...db, pipelineDeals: next });
    }
    return removed;
  },
};
