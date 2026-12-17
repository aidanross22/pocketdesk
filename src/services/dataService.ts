import {
  Appointment,
  AvailabilityRule,
  BusinessVertical,
  Conversation,
  CrewMember,
  CustomValues,
  DayOfWeek,
  EstimateInvoice,
  FeatureFlagConfig,
  FeatureFlagKey,
  GoogleReview,
  HQCampaign,
  MaintenanceClubMember,
  Message,
  MessageSender,
  NotificationItem,
  PlanTier,
  PocketDeskDatabase,
  ReactivationContact,
  SnapshotBlueprint,
  SystemEventType,
  TaskItem,
  Tenant,
  TextSnippet,
  ZeroOnboardingConfig,
} from '@/types/pocketdesk';
import { createDefaultWeeklyHours, createInitialDatabase } from './seedData';

const STORAGE_KEY = 'pocketdesk_os_v1';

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

export function interpolateCustomValues(text: string, customValues?: CustomValues): string {
  if (!customValues) return text;
  return text.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
    return customValues[key] ?? `{{${key}}}`;
  });
}

function loadDatabase(): PocketDeskDatabase {
  if (memoryDb) return memoryDb;
  if (isBrowser()) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PocketDeskDatabase;
        if (parsed && Array.isArray(parsed.tenants) && parsed.tenants.length > 0) {
          memoryDb = parsed;
          return memoryDb;
        }
      }
    } catch {
      // ignore corrupted localStorage and reseed
    }
  }
  memoryDb = createInitialDatabase();
  if (isBrowser()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryDb));
    } catch {
      // ignore quota errors
    }
  }
  return memoryDb;
}

function saveDatabase(nextDb: PocketDeskDatabase): void {
  memoryDb = nextDb;
  if (isBrowser()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDb));
    } catch {
      // ignore quota errors
    }
  }
  listeners.forEach((fn) => fn());
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const dataService = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getSnapshot(): PocketDeskDatabase {
    return loadDatabase();
  },

  resetDemoData(): PocketDeskDatabase {
    const fresh = createInitialDatabase();
    saveDatabase(fresh);
    return fresh;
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
        phone: config.phone || '+1 (403) 555-0188',
        city: config.city || 'Calgary, AB',
        review_link: `https://g.page/r/${uniqueSlug}/review`,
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
          triggeredCount: 3,
        },
        {
          id: `${uniqueSlug}-a2`,
          key: 'quote_followup_48h',
          title: '48-Hour Unanswered Quote Follow-Up',
          description: 'Follows up politely on open estimates after 48 hours.',
          timingLabel: '48h delay',
          enabled: true,
          triggeredCount: 1,
        },
        {
          id: `${uniqueSlug}-a3`,
          key: 'appointment_reminder_2h',
          title: 'Appointment Reminder 2h Before',
          description: 'Sends arrival confirmation text 2 hours prior.',
          timingLabel: '2h before',
          enabled: true,
          triggeredCount: 2,
        },
        {
          id: `${uniqueSlug}-a4`,
          key: 'auto_review_request',
          title: 'Auto-Request 5-Star Review After Completion',
          description: 'Texts your Google Review link when a job finishes.',
          timingLabel: 'Instant on done',
          enabled: true,
          triggeredCount: 1,
        },
      ],
      featureOverrides:
        planTier === 'full_os' ? { quote_to_cash_text_to_pay: true } : {},
      stats: {
        monthlyGainedRevenue: config.sampleJobRequests.reduce(
          (acc, r) => acc + Math.round(r.estimatedValue * 0.5),
          640
        ),
        missedCallsCaught: Math.max(2, config.sampleJobRequests.length),
        avgResponseSeconds: 12,
        bookedJobsCount: 2,
        fiveStarReviewsCount: 3,
        smsUsageCost: 4.5,
        aiUsageCost: 2.1,
        rebillingMarkup: 25,
      },
      createdAt: new Date().toISOString(),
    };

    const sampleConvs: Conversation[] = [];
    const sampleMsgs: Message[] = [];
    const sampleNotifs: NotificationItem[] = [];
    const sampleTasks: TaskItem[] = [];

    config.sampleJobRequests.forEach((req, idx) => {
      const convId = uid(`conv-${uniqueSlug}`);
      const nowIso = new Date(Date.now() - idx * 18 * 60 * 1000).toISOString();
      sampleConvs.push({
        id: convId,
        tenantId: uniqueSlug,
        contactName: req.contactName,
        contactPhone: req.contactPhone,
        channel: 'SMS',
        status: idx === 0 ? 'needs_owner' : 'ai_handling',
        aiAutopilot: true,
        requestedService: req.service,
        estimatedValue: req.estimatedValue,
        unreadCount: idx === 0 ? 1 : 0,
        lastMessageAt: nowIso,
        lastMessagePreview: req.inboundMessage,
      });

      sampleMsgs.push(
        {
          id: uid('msg'),
          tenantId: uniqueSlug,
          conversationId: convId,
          sender: 'system',
          systemType: 'missed_call',
          body: `Missed Call Detected from ${req.contactPhone} (${req.contactName}) — Auto-text sent in 3.9s`,
          timestamp: new Date(Date.now() - (idx * 18 + 3) * 60 * 1000).toISOString(),
        },
        {
          id: uid('msg'),
          tenantId: uniqueSlug,
          conversationId: convId,
          sender: 'ai',
          body: interpolateCustomValues(newTenant.missedCallScript, newTenant.customValues),
          timestamp: new Date(Date.now() - (idx * 18 + 2) * 60 * 1000).toISOString(),
        },
        {
          id: uid('msg'),
          tenantId: uniqueSlug,
          conversationId: convId,
          sender: 'inbound',
          body: req.inboundMessage,
          timestamp: nowIso,
        }
      );

      if (idx === 0) {
        sampleNotifs.push({
          id: uid('not'),
          tenantId: uniqueSlug,
          category: 'reply',
          title: `New Job Request: ${req.contactName}`,
          body: `"${req.inboundMessage}"`,
          timestamp: nowIso,
          read: false,
          targetView: 'inbox',
          targetId: convId,
        });
        sampleTasks.push({
          id: uid('tsk'),
          tenantId: uniqueSlug,
          title: `Reply & book ${req.contactName} (${req.service})`,
          group: 'due_today',
          priority: 'high',
          dueTime: 'Today',
          contactName: req.contactName,
          conversationId: convId,
          completed: false,
        });
      }
    });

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
      conversations: [...sampleConvs, ...db.conversations],
      messages: [...sampleMsgs, ...db.messages],
      notifications: [...sampleNotifs, ...db.notifications],
      tasks: [...sampleTasks, ...db.tasks],
      availabilityRules: [...db.availabilityRules, newRule],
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
    if (tenantId === 'hq') return true;
    const tenant = db.tenants.find((t) => t.id === tenantId);
    if (!tenant) return false;
    const override = tenant.featureOverrides?.[key];
    if (typeof override === 'boolean') return override;
    const flag = db.featureFlags.find((f) => f.key === key);
    if (!flag) return false;
    if (flag.defaultTiers.includes(tenant.planTier)) return true;
    return flag.globalEnabled;
  },

  setGlobalFeatureFlag(key: FeatureFlagKey, enabled: boolean): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      featureFlags: db.featureFlags.map((f) =>
        f.key === key ? { ...f, globalEnabled: enabled } : f
      ),
    });
  },

  setTierFeatureFlag(key: FeatureFlagKey, tier: PlanTier, enabled: boolean): void {
    const db = loadDatabase();
    saveDatabase({
      ...db,
      featureFlags: db.featureFlags.map((f) => {
        if (f.key !== key) return f;
        const tiers = new Set(f.defaultTiers);
        if (enabled) tiers.add(tier);
        else tiers.delete(tier);
        return { ...f, defaultTiers: Array.from(tiers) };
      }),
    });
  },

  setTenantFeatureOverride(tenantId: string, key: FeatureFlagKey, value: boolean | null): void {
    const db = loadDatabase();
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

  sendMessage(
    tenantId: string,
    conversationId: string,
    sender: MessageSender,
    body: string,
    systemType?: SystemEventType
  ): Message {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const msg: Message = {
      id: uid('msg'),
      tenantId,
      conversationId,
      sender,
      body,
      timestamp: now,
      systemType,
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
        lastMessagePreview: sender === 'ai' ? `Pocket Desk AI: ${body}` : body,
      };
    });

    saveDatabase({
      ...db,
      conversations: nextConvs,
      messages: [...db.messages, msg],
    });

    return msg;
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

  simulateMissedCall(
    tenantId: string,
    params?: {
      callerName?: string;
      callerPhone?: string;
      inquiryText?: string;
      aiReplyOverride?: string;
    }
  ): Conversation {
    const db = loadDatabase();
    const tenant = db.tenants.find((t) => t.id === tenantId) ?? db.tenants[0];
    const now = new Date().toISOString();
    const sampleNames = [
      'Taylor Morgan',
      'Kendra Scott',
      'Riley Bennett',
      'Austin Clarke',
      'Melissa Tran',
    ];
    const callerName =
      params?.callerName ||
      sampleNames[Math.floor(Math.random() * sampleNames.length)];
    const callerPhone =
      params?.callerPhone ||
      `+1 (403) 555-${Math.floor(1000 + Math.random() * 8999)}`;
    const firstSvc = tenant.services[0];
    const convId = uid('conv');
    const aiText =
      params?.aiReplyOverride ||
      interpolateCustomValues(tenant.missedCallScript, tenant.customValues);

    const newConv: Conversation = {
      id: convId,
      tenantId,
      contactName: callerName,
      contactPhone: callerPhone,
      channel: 'SMS',
      status: params?.inquiryText ? 'needs_owner' : 'ai_handling',
      aiAutopilot: true,
      requestedService: firstSvc?.name || 'Service Estimate',
      estimatedValue: firstSvc?.defaultPrice || 275,
      unreadCount: 1,
      lastMessageAt: now,
      lastMessagePreview: params?.inquiryText || `Pocket Desk AI: ${aiText}`,
    };

    const msgs: Message[] = [
      {
        id: uid('msg'),
        tenantId,
        conversationId: convId,
        sender: 'system',
        systemType: 'missed_call',
        body: `Missed Call Detected from ${callerPhone} (${callerName}) — Auto-text sent in 3.7s`,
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

    if (params?.inquiryText) {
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
      title: `Missed Call Rescued: ${callerName}`,
      body: `Pocket Desk AI texted back in 3.7s for ${firstSvc?.name || 'estimate'}.`,
      timestamp: now,
      read: false,
      targetView: 'inbox',
      targetId: convId,
    };

    saveDatabase({
      ...db,
      conversations: [newConv, ...db.conversations],
      messages: [...db.messages, ...msgs],
      notifications: [notif, ...db.notifications],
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
      contactPhone: input.phone || '+1 (403) 555-0880',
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
        googleReviewsCount: 28,
        googleRating: 4.7,
        estimatedMissedCallsPerWeek: 11,
        responseGapSummary: 'No automated missed-call SMS text-back detected.',
        reviewGapSummary: 'Under 40 reviews — high 1-tap review upside.',
        magicConfigUrl: input.magicConfigUrl,
        stage: 'magic_link_sent',
      },
    };

    const msg: Message = {
      id: uid('msg'),
      tenantId: 'hq',
      conversationId: convId,
      sender: 'owner',
      body: `Hey ${input.businessName}! Built a live Pocket Desk preview loaded with your ${input.city} services — try tapping Simulate Missed Call: ${input.magicConfigUrl}`,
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

    saveDatabase({
      ...db,
      conversations: [conv, ...db.conversations],
      messages: [...db.messages, msg],
      notifications: [notif, ...db.notifications],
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
    return (
      db.availabilityRules.find((r) => r.tenantId === tenantId) ?? {
        tenantId,
        timezone: 'America/Edmonton',
        slotDurationMins: 60,
        bufferMins: 15,
        weeklyHours: createDefaultWeeklyHours(),
      }
    );
  },

  saveAvailabilityRule(rule: AvailabilityRule): void {
    const db = loadDatabase();
    const exists = db.availabilityRules.some((r) => r.tenantId === rule.tenantId);
    saveDatabase({
      ...db,
      availabilityRules: exists
        ? db.availabilityRules.map((r) =>
            r.tenantId === rule.tenantId ? rule : r
          )
        : [...db.availabilityRules, rule],
    });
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
    const appointments = this.getAppointments(tenantId).filter(
      (a) => a.status !== 'cancelled'
    );
    const [year, month, day] = dateStr.split('-').map(Number);
    if (!year || !month || !day) return [];

    const dateObj = new Date(year, month - 1, day, 0, 0, 0, 0);
    const dayMap: DayOfWeek[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dayRule = rule.weeklyHours[dayMap[dateObj.getDay()]];
    if (!dayRule?.enabled) return [];

    const [startH, startM] = dayRule.start.split(':').map(Number);
    const [endH, endM] = dayRule.end.split(':').map(Number);
    const slotDuration = durationOverride || rule.slotDurationMins || 60;
    const buffer = rule.bufferMins || 0;

    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;
    const slots: { startsAt: string; endsAt: string; label: string }[] = [];

    for (let m = startMinutes; m + slotDuration <= endMinutes; m += slotDuration + buffer) {
      const s = new Date(year, month - 1, day, Math.floor(m / 60), m % 60, 0, 0);
      const e = new Date(s.getTime() + slotDuration * 60 * 1000);
      const bufStart = s.getTime() - buffer * 60 * 1000;
      const bufEnd = e.getTime() + buffer * 60 * 1000;

      const hasConflict = appointments.some((apt) => {
        const aStart = new Date(apt.startsAt).getTime();
        const aEnd = new Date(apt.endsAt).getTime();
        return aStart < bufEnd && aEnd > bufStart;
      });

      if (!hasConflict) {
        slots.push({
          startsAt: s.toISOString(),
          endsAt: e.toISOString(),
          label: s.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        });
      }
    }
    return slots;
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
      notes?: string;
      conversationId?: string;
    }
  ): { ok: true; appointment: Appointment } | { ok: false; error: string } {
    const db = loadDatabase();
    const sTime = new Date(input.startsAt).getTime();
    const eTime = new Date(input.endsAt).getTime();

    const conflict = db.appointments.some(
      (a) =>
        a.tenantId === tenantId &&
        a.status !== 'cancelled' &&
        new Date(a.startsAt).getTime() < eTime &&
        new Date(a.endsAt).getTime() > sTime
    );

    if (conflict) {
      return {
        ok: false,
        error: 'That slot was just claimed. Please pick another open time.',
      };
    }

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
      status: 'confirmed',
      price: input.price,
      depositPaid: input.depositPaid,
      notes: input.notes,
      conversationId: input.conversationId,
    };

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
            lastMessagePreview: `Appointment Confirmed: ${input.serviceName}`,
          },
          ...nextConversations,
        ];
      }
    }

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
            lastMessagePreview: `Appointment Confirmed for ${formattedSlot}`,
          }
        : c
    );

    nextMessages.push({
      id: uid('msg'),
      tenantId,
      conversationId: targetConvId,
      sender: 'system',
      systemType: 'appointment_confirmed',
      body: `Appointment Confirmed: ${input.serviceName} on ${formattedSlot}${
        input.depositPaid ? ` ($${input.depositPaid} deposit)` : ''
      }.`,
      timestamp: now,
    });

    const notif: NotificationItem = {
      id: uid('not'),
      tenantId,
      category: 'booking',
      title: `New Booking: ${input.customerName}`,
      body: `${input.serviceName} confirmed for ${formattedSlot}.`,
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

    saveDatabase({
      ...db,
      appointments: [...db.appointments, apt],
      conversations: nextConversations,
      messages: nextMessages,
      notifications: [notif, ...db.notifications],
      tasks: [prepTask, ...db.tasks],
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
    }
  ): EstimateInvoice {
    const db = loadDatabase();
    const now = new Date().toISOString();
    const estimate: EstimateInvoice = {
      id: uid('est'),
      tenantId,
      conversationId: input.conversationId,
      customerName: input.customerName,
      serviceName: input.serviceName,
      amount: input.amount,
      status: 'sent',
      createdAt: now,
    };

    const sysMsg: Message = {
      id: uid('msg'),
      tenantId,
      conversationId: input.conversationId,
      sender: 'system',
      systemType: 'payment_link_sent',
      body: `Text-to-Pay Estimate Sent: $${input.amount.toLocaleString()} for ${input.serviceName} (${input.customerName}).`,
      timestamp: now,
    };

    saveDatabase({
      ...db,
      estimates: [estimate, ...db.estimates],
      messages: [...db.messages, sysMsg],
      conversations: db.conversations.map((c) =>
        c.id === input.conversationId
          ? {
              ...c,
              status: 'estimate_sent',
              estimatedValue: input.amount,
              lastMessageAt: now,
              lastMessagePreview: `Sent $${input.amount.toLocaleString()} Text-to-Pay link`,
            }
          : c
      ),
    });

    return estimate;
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
      tenants: db.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              stats: {
                ...t.stats,
                monthlyGainedRevenue: t.stats.monthlyGainedRevenue + target.amount,
                bookedJobsCount: t.stats.bookedJobsCount + 1,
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

    saveDatabase({
      ...db,
      conversations: [conv, ...db.conversations],
      messages: [...db.messages, ...msgs],
      notifications: [notif, ...db.notifications],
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
};
