'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Film,
  Hash,
  Image as ImageIcon,
  Link2,
  ListChecks,
  PauseCircle,
  PlayCircle,
  Plus,
  Send,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { buildSiteUrl } from '@/lib/domains';
import {
  SocialPlatform,
  SocialPost,
  SocialPostMetrics,
  SocialPostStatus,
} from '@/types/pocketdesk';

export interface SocialPrefillDraft {
  title?: string;
  caption: string;
  topic?: string;
}

interface SocialMediaManagerProps {
  tenantId?: string;
  prefillDraft?: SocialPrefillDraft | null;
  onClearPrefill?: () => void;
}

type SocialSubTab = 'composer' | 'calendar' | 'queue';

interface PlatformMeta {
  id: SocialPlatform;
  label: string;
  short: string;
  badgeClass: string;
  charLimit: number;
}

const PLATFORMS: PlatformMeta[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    short: 'IG',
    badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
    charLimit: 2200,
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    short: 'TT',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    charLimit: 2200,
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    short: 'IN',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    charLimit: 3000,
  },
  {
    id: 'facebook',
    label: 'Facebook',
    short: 'FB',
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    charLimit: 5000,
  },
  {
    id: 'youtube_shorts',
    label: 'YouTube Shorts',
    short: 'YT',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/30',
    charLimit: 1000,
  },
  {
    id: 'x',
    label: 'X / Twitter',
    short: 'X',
    badgeClass: 'bg-slate-400/15 text-slate-200 border-slate-400/30',
    charLimit: 280,
  },
  {
    id: 'google_business',
    label: 'Google Business',
    short: 'GBP',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    charLimit: 1500,
  },
];

function getPlatformMeta(platform: SocialPlatform): PlatformMeta {
  return PLATFORMS.find((p) => p.id === platform) ?? PLATFORMS[0];
}

function statusBadgeStyle(status: SocialPostStatus): string {
  switch (status) {
    case 'published':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'scheduled':
      return 'bg-violet-500/15 text-violet-300 border-violet-500/30';
    case 'needs_approval':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    default:
      return 'bg-white/[0.06] text-slate-300 border-white/15';
  }
}

function statusLabel(status: SocialPostStatus): string {
  switch (status) {
    case 'published':
      return 'Published';
    case 'scheduled':
      return 'Scheduled';
    case 'needs_approval':
      return 'Needs Approval';
    default:
      return 'Draft';
  }
}

function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildNativeShareUrl(
  platform: SocialPlatform,
  fullText: string,
  ctaUrl?: string
): string | null {
  const encodedText = encodeURIComponent(fullText);
  const encodedUrl = encodeURIComponent(
    ctaUrl && ctaUrl.startsWith('http')
      ? ctaUrl
      : typeof window !== 'undefined' && ctaUrl
      ? buildSiteUrl(ctaUrl)
      : buildSiteUrl('/')
  );
  if (platform === 'x') {
    return `https://twitter.com/intent/tweet?text=${encodedText}`;
  }
  if (platform === 'linkedin') {
    return `https://www.linkedin.com/feed/?shareActive=true&mini=true&text=${encodedText}`;
  }
  if (platform === 'facebook') {
    return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`;
  }
  return null;
}

export function SocialMediaManager({
  tenantId = 'hq',
  prefillDraft,
  onClearPrefill,
}: SocialMediaManagerProps) {
  const { db, pushToast } = usePocketDesk();
  const isHQ = tenantId === 'hq';
  const tenant = useMemo(
    () => db.tenants.find((t) => t.id === tenantId) ?? db.tenants[0],
    [db.tenants, tenantId]
  );

  const accounts = useMemo(
    () =>
      db.socialAccounts
        .filter((a) => a.tenantId === tenantId)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [db.socialAccounts, tenantId]
  );

  const posts = useMemo(
    () =>
      db.socialPosts
        .filter((p) => p.tenantId === tenantId)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [db.socialPosts, tenantId]
  );

  const clientTenants = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq' && !t.isSandbox),
    [db.tenants]
  );

  const tenantPages = useMemo(
    () => db.landingPages.filter((lp) => lp.tenantId === tenantId),
    [db.landingPages, tenantId]
  );

  const [subTab, setSubTab] = useState<SocialSubTab>('composer');

  // Connect Channel drawer/panel state
  const [showAddChannel, setShowAddChannel] = useState(false);
  const [chanPlatform, setChanPlatform] = useState<SocialPlatform>('instagram');
  const [chanDisplayName, setChanDisplayName] = useState('');
  const [chanHandle, setChanHandle] = useState('');
  const [chanProfileUrl, setChanProfileUrl] = useState('');
  const [chanWebhookUrl, setChanWebhookUrl] = useState('');

  // Composer state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [title, setTitle] = useState(
    () => prefillDraft?.title || (prefillDraft ? 'Client ROI Case Study' : '')
  );
  const [caption, setCaption] = useState(() => prefillDraft?.caption || '');
  const [hashtags, setHashtags] = useState<string[]>(() =>
    prefillDraft ? ['#PocketDesk', '#LocalTrades', '#MissedCallTextBack'] : []
  );
  const [hashtagInput, setHashtagInput] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>([
    'instagram',
    'linkedin',
  ]);
  const [previewPlatform, setPreviewPlatform] =
    useState<SocialPlatform>('instagram');
  const [mediaType, setMediaType] =
    useState<SocialPost['mediaType']>('image');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaLabel, setMediaLabel] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Writer state
  const [aiTopic, setAiTopic] = useState(() => prefillDraft?.topic || '');
  const [aiTone, setAiTone] = useState('Founder Story');
  const [aiGoal, setAiGoal] = useState('Book Walkthroughs');
  const [aiProofTenantId, setAiProofTenantId] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiCreativeNote, setAiCreativeNote] = useState<{
    shotIdea: string;
    bestPostingWindow: string;
    modelUsed?: string;
  } | null>(null);

  // Queue filter state
  const [statusFilter, setStatusFilter] = useState<SocialPostStatus | 'all'>(
    'all'
  );
  const [platformFilter, setPlatformFilter] = useState<SocialPlatform | 'all'>(
    'all'
  );
  const [queueSearch, setQueueSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMetricsId, setEditingMetricsId] = useState<string | null>(null);

  // Calendar view state
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedCalendarPost, setSelectedCalendarPost] =
    useState<SocialPost | null>(null);

  // Keep previewPlatform synced with selectedPlatforms
  const activePreviewPlatform: SocialPlatform = selectedPlatforms.includes(
    previewPlatform
  )
    ? previewPlatform
    : selectedPlatforms[0] || 'instagram';

  const stats = useMemo(() => {
    const connected = accounts.filter((a) => a.status === 'connected').length;
    const scheduled = posts.filter((p) => p.status === 'scheduled').length;
    const published = posts.filter((p) => p.status === 'published').length;
    const impressions = posts.reduce((s, p) => s + p.metrics.impressions, 0);
    const clicks = posts.reduce((s, p) => s + p.metrics.clicks, 0);
    const engagement = posts.reduce(
      (s, p) => s + p.metrics.likes + p.metrics.comments,
      0
    );
    return {
      connected,
      scheduled,
      published,
      impressions,
      clicks,
      engagement,
    };
  }, [accounts, posts]);

  const filteredQueuePosts = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (
        platformFilter !== 'all' &&
        !p.platforms.includes(platformFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (p.title || '').toLowerCase().includes(q) ||
        p.caption.toLowerCase().includes(q) ||
        p.hashtags.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [posts, statusFilter, platformFilter, queueSearch]);

  const calendarDays = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);
    const cells: Date[] = [];
    for (let i = 0; i < 42; i++) {
      cells.push(
        new Date(
          gridStart.getFullYear(),
          gridStart.getMonth(),
          gridStart.getDate() + i
        )
      );
    }
    return cells;
  }, [monthCursor]);

  const postsByDateKey = useMemo(() => {
    const map = new Map<string, SocialPost[]>();
    posts.forEach((p) => {
      const refIso = p.scheduledFor || p.publishedAt || p.createdAt;
      if (!refIso) return;
      const d = new Date(refIso);
      if (Number.isNaN(d.getTime())) return;
      const key = formatDateKey(d);
      const list = map.get(key) || [];
      list.push(p);
      map.set(key, list);
    });
    return map;
  }, [posts]);

  function resetComposer() {
    setEditingPostId(null);
    setTitle('');
    setCaption('');
    setHashtags([]);
    setHashtagInput('');
    setMediaType('image');
    setMediaUrl('');
    setMediaLabel('');
    setCtaLabel('');
    setCtaUrl('');
    setCampaignId('');
    setScheduledFor('');
    setAiCreativeNote(null);
    onClearPrefill?.();
  }

  function loadPostIntoComposer(post: SocialPost, duplicate = false) {
    setEditingPostId(duplicate ? null : post.id);
    setTitle(
      duplicate ? `${post.title || 'Post'} (Copy)` : post.title || ''
    );
    setCaption(post.caption);
    setHashtags(post.hashtags);
    setSelectedPlatforms(
      post.platforms.length > 0 ? post.platforms : ['instagram']
    );
    setMediaType(post.mediaType || 'image');
    setMediaUrl(post.mediaUrl || '');
    setMediaLabel(post.mediaLabel || '');
    setCtaLabel(post.ctaLabel || '');
    setCtaUrl(post.ctaUrl || '');
    setCampaignId(post.campaignId || '');
    setScheduledFor(
      post.scheduledFor ? post.scheduledFor.slice(0, 16) : ''
    );
    setSubTab('composer');
  }

  function handleAddChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!chanHandle.trim() && !chanDisplayName.trim()) return;
    const created = dataService.addSocialAccount(tenantId, {
      platform: chanPlatform,
      handle: chanHandle.trim() || tenant.slug,
      displayName:
        chanDisplayName.trim() || `${tenant.name} ${getPlatformMeta(chanPlatform).label}`,
      profileUrl: chanProfileUrl,
      webhookUrl: chanWebhookUrl,
    });
    setChanDisplayName('');
    setChanHandle('');
    setChanProfileUrl('');
    setChanWebhookUrl('');
    setShowAddChannel(false);
    if (!selectedPlatforms.includes(created.platform)) {
      setSelectedPlatforms((prev) => [...prev, created.platform]);
    }
    pushToast({
      title: `${getPlatformMeta(created.platform).label} channel connected`,
      description: created.handle,
    });
  }

  function togglePlatform(platform: SocialPlatform) {
    setSelectedPlatforms((prev) => {
      if (prev.includes(platform)) {
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== platform);
      }
      return [...prev, platform];
    });
  }

  function handleAddHashtag(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    const raw = hashtagInput.trim().replace(/,/g, '');
    if (!raw) return;
    const normalized = raw.startsWith('#') ? raw : `#${raw.replace(/^#+/, '')}`;
    if (!hashtags.includes(normalized)) {
      setHashtags((prev) => [...prev, normalized]);
    }
    setHashtagInput('');
  }

  function handleMediaUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_500_000) {
      pushToast({
        title: 'Image too large',
        description: 'Please upload an image under 2.5 MB or paste a media URL.',
        tone: 'error',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaUrl(reader.result);
        setMediaType('image');
        if (!mediaLabel) setMediaLabel(file.name);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleGenerateAiPost() {
    const proofTenant = clientTenants.find((t) => t.id === aiProofTenantId);
    setAiGenerating(true);
    const result = await geminiService.generateSocialPost({
      topic:
        aiTopic.trim() ||
        (isHQ
          ? 'How missed calls turn into booked jobs in 30 seconds'
          : `${tenant.name} — fast local quotes and 5-star service`),
      platforms: selectedPlatforms,
      tone: aiTone,
      goal: aiGoal,
      brandName: isHQ ? db.agencySettings.agencyName || 'Pocket Desk' : tenant.name,
      city: tenant.city,
      isHQ,
      proofStats: proofTenant
        ? {
            gainedRevenue: proofTenant.stats.monthlyGainedRevenue,
            missedCallsCaught: proofTenant.stats.missedCallsCaught,
            vertical: proofTenant.vertical,
          }
        : undefined,
    });
    setTitle(result.title);
    setCaption(result.caption);
    setHashtags(result.hashtags);
    if (!ctaLabel) setCtaLabel(result.ctaLabel);
    if (!ctaUrl) {
      setCtaUrl(
        isHQ ? '/book/pocket-desk' : `/book/${tenant.slug}`
      );
    }
    setAiCreativeNote({
      shotIdea: result.shotIdea,
      bestPostingWindow: result.bestPostingWindow,
      modelUsed: result.aiModelUsed,
    });
    setAiGenerating(false);
    pushToast({
      title: 'AI social draft generated',
      description:
        result.aiModelUsed === 'gemini-2.5-flash'
          ? 'Powered by Gemini 2.5 Flash'
          : 'Generated using local strategist engine',
    });
  }

  async function fireAccountWebhooksIfConfigured(post: SocialPost) {
    const targets = accounts.filter(
      (acc) =>
        acc.status === 'connected' &&
        acc.webhookUrl &&
        post.platforms.includes(acc.platform)
    );
    if (targets.length === 0) return;
    await Promise.allSettled(
      targets.map((acc) =>
        fetch(acc.webhookUrl!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'social_post.publish',
            platform: acc.platform,
            handle: acc.handle,
            title: post.title,
            caption: post.caption,
            hashtags: post.hashtags,
            ctaLabel: post.ctaLabel,
            ctaUrl: post.ctaUrl,
            mediaUrl: post.mediaUrl,
          }),
        })
      )
    );
  }

  async function savePostWithStatus(targetStatus: SocialPostStatus) {
    if (!caption.trim()) {
      pushToast({
        title: 'Write a caption first',
        description: 'Enter your post copy or generate a draft with AI.',
        tone: 'error',
      });
      return;
    }
    if (targetStatus === 'scheduled' && !scheduledFor) {
      pushToast({
        title: 'Pick a date & time',
        description: 'Choose when this post should be scheduled.',
        tone: 'error',
      });
      return;
    }

    const scheduledIso = scheduledFor
      ? new Date(scheduledFor).toISOString()
      : undefined;

    if (editingPostId) {
      dataService.updateSocialPost(editingPostId, {
        title: title.trim() || undefined,
        caption: caption.trim(),
        hashtags,
        platforms: selectedPlatforms,
        status: targetStatus,
        scheduledFor: scheduledIso,
        ctaLabel: ctaLabel.trim() || undefined,
        ctaUrl: ctaUrl.trim() || undefined,
        mediaUrl: mediaUrl.trim() || undefined,
        mediaType,
        mediaLabel: mediaLabel.trim() || undefined,
        aiTopic: aiTopic.trim() || undefined,
        campaignId: campaignId || undefined,
      });
      if (targetStatus === 'published') {
        dataService.publishSocialPost(editingPostId);
        const updated = dataService
          .getSocialPosts(tenantId)
          .find((p) => p.id === editingPostId);
        if (updated) {
          await fireAccountWebhooksIfConfigured(updated);
        }
      }
      pushToast({
        title: `Post updated (${statusLabel(targetStatus)})`,
      });
      resetComposer();
      setSubTab(targetStatus === 'scheduled' ? 'calendar' : 'queue');
      return;
    }

    const created = dataService.createSocialPost(tenantId, {
      title,
      caption,
      hashtags,
      platforms: selectedPlatforms,
      status: targetStatus,
      scheduledFor: scheduledIso,
      ctaLabel,
      ctaUrl,
      mediaUrl,
      mediaType,
      mediaLabel,
      aiTopic,
      campaignId: campaignId || undefined,
    });

    if (targetStatus === 'published') {
      const fullText = [
        created.caption,
        created.hashtags.join(' '),
        created.ctaUrl ? `${created.ctaLabel || 'Link'}: ${created.ctaUrl}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      navigator.clipboard?.writeText(fullText);
      await fireAccountWebhooksIfConfigured(created);
      pushToast({
        title: 'Post marked published & copied',
        description:
          'Caption + hashtags copied to clipboard for instant posting.',
      });
    } else {
      pushToast({
        title:
          targetStatus === 'scheduled'
            ? 'Post scheduled on Content Calendar'
            : `Saved as ${statusLabel(targetStatus)}`,
      });
    }

    resetComposer();
    setSubTab(targetStatus === 'scheduled' ? 'calendar' : 'queue');
  }

  function handleCopyPostText(post: SocialPost) {
    const text = [
      post.caption,
      post.hashtags.join(' '),
      post.ctaUrl ? `${post.ctaLabel || 'Learn more'}: ${post.ctaUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    navigator.clipboard?.writeText(text);
    setCopiedId(post.id);
    pushToast({ title: 'Caption & hashtags copied' });
    window.setTimeout(() => setCopiedId(null), 1500);
  }

  function updateMetric(
    post: SocialPost,
    key: keyof SocialPostMetrics,
    raw: string
  ) {
    const val = Math.max(0, Number(raw) || 0);
    dataService.updateSocialPost(post.id, {
      metrics: { [key]: val },
    });
  }

  const xOverLimit =
    selectedPlatforms.includes('x') && caption.length > 280;

  const previewAccount =
    accounts.find((a) => a.platform === activePreviewPlatform) ?? null;

  const todayKey = formatDateKey(new Date());

  return (
    <div className="space-y-5">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4">
          <p className="text-[11px] font-mono-num uppercase text-slate-400">
            Connected Channels
          </p>
          <p className="font-mono-num text-2xl font-bold text-slate-100 mt-1">
            {stats.connected}
          </p>
        </div>
        <div className="rounded-2xl bg-[#11131D]/90 border border-violet-500/30 p-4">
          <p className="text-[11px] font-mono-num uppercase text-violet-300">
            Scheduled Queue
          </p>
          <p className="font-mono-num text-2xl font-bold text-violet-300 mt-1">
            {stats.scheduled}
          </p>
        </div>
        <div className="rounded-2xl bg-[#11131D]/90 border border-emerald-500/30 p-4">
          <p className="text-[11px] font-mono-num uppercase text-emerald-300">
            Published Posts
          </p>
          <p className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
            {stats.published}
          </p>
        </div>
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4">
          <p className="text-[11px] font-mono-num uppercase text-slate-400">
            Tracked Engagement
          </p>
          <p className="font-mono-num text-2xl font-bold text-slate-100 mt-1">
            {stats.engagement.toLocaleString()}{' '}
            <span className="text-xs font-normal text-slate-400">
              ({stats.clicks} clicks)
            </span>
          </p>
        </div>
      </div>

      {/* Connected Social Channels Strip */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-100 flex items-center gap-2">
              <Share2 className="w-4 h-4 text-violet-400" />
              Social Channels
            </h3>
            <p className="text-[11px] text-slate-400">
              Connect your social profiles for multi-platform publishing, native sharing, and optional Make/Zapier/Buffer webhooks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddChannel((v) => !v)}
            className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showAddChannel ? (
              <>
                <X className="w-3.5 h-3.5" />
                Close
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                Connect Channel
              </>
            )}
          </button>
        </div>

        {showAddChannel && (
          <form
            onSubmit={handleAddChannel}
            className="rounded-xl bg-[#07080D]/80 border border-violet-500/30 p-3.5 grid grid-cols-1 md:grid-cols-5 gap-2.5 items-end"
          >
            <div>
              <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                Platform
              </label>
              <select
                value={chanPlatform}
                onChange={(e) =>
                  setChanPlatform(e.target.value as SocialPlatform)
                }
                className="w-full bg-[#11131D] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-slate-100"
              >
                {PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                Account Name
              </label>
              <input
                type="text"
                value={chanDisplayName}
                onChange={(e) => setChanDisplayName(e.target.value)}
                placeholder={isHQ ? 'Pocket Desk' : tenant.name}
                className="w-full bg-[#11131D] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                Handle / Page
              </label>
              <input
                type="text"
                required
                value={chanHandle}
                onChange={(e) => setChanHandle(e.target.value)}
                placeholder="@pocketdesk"
                className="w-full bg-[#11131D] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                Profile or Webhook URL (Optional)
              </label>
              <input
                type="url"
                value={chanWebhookUrl || chanProfileUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.includes('hooks.') || val.includes('webhook')) {
                    setChanWebhookUrl(val);
                  } else {
                    setChanProfileUrl(val);
                  }
                }}
                placeholder="https://instagram.com/..."
                className="w-full bg-[#11131D] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
            >
              Save Channel
            </button>
          </form>
        )}

        {accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-[#07080D]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-400">
              No social profiles connected yet. Connect Instagram, TikTok, LinkedIn, Facebook, YouTube Shorts, X, or Google Business Profile to preview posts under your real handle.
            </p>
            <button
              type="button"
              onClick={() => setShowAddChannel(true)}
              className="text-xs font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
            >
              + Add first profile
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {accounts.map((acc) => {
              const meta = getPlatformMeta(acc.platform);
              return (
                <div
                  key={acc.id}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#07080D]/80 border border-white/10 px-3 py-1.5 text-xs"
                >
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-num font-semibold ${meta.badgeClass}`}
                  >
                    {meta.short}
                  </span>
                  <span className="font-medium text-slate-100">
                    {acc.displayName}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {acc.handle}
                  </span>
                  {acc.webhookUrl && (
                    <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 text-[10px]">
                      Webhook
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      dataService.updateSocialAccount(acc.id, {
                        status:
                          acc.status === 'connected' ? 'paused' : 'connected',
                      })
                    }
                    title={
                      acc.status === 'connected' ? 'Pause channel' : 'Resume channel'
                    }
                    className={`cursor-pointer ${
                      acc.status === 'connected'
                        ? 'text-emerald-400 hover:text-emerald-300'
                        : 'text-amber-400 hover:text-amber-300'
                    }`}
                  >
                    {acc.status === 'connected' ? (
                      <PlayCircle className="w-3.5 h-3.5" />
                    ) : (
                      <PauseCircle className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {acc.profileUrl && (
                    <a
                      href={acc.profileUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open profile"
                      className="text-slate-400 hover:text-slate-200"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      dataService.deleteSocialAccount(acc.id);
                      pushToast({ title: `${acc.handle} disconnected` });
                    }}
                    aria-label="Remove channel"
                    className="text-slate-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sub-view Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#11131D] border border-white/10 p-1">
          {(
            [
              {
                id: 'composer' as SocialSubTab,
                label: editingPostId ? 'Editing Post' : 'Composer & AI Studio',
                icon: Sparkles,
              },
              {
                id: 'calendar' as SocialSubTab,
                label: `Content Calendar (${posts.length})`,
                icon: CalendarIcon,
              },
              {
                id: 'queue' as SocialSubTab,
                label: `Post Queue & Analytics (${posts.length})`,
                icon: ListChecks,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {subTab !== 'composer' && (
          <button
            type="button"
            onClick={() => {
              resetComposer();
              setSubTab('composer');
            }}
            className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Social Post
          </button>
        )}
      </div>

      {/* TAB 1: COMPOSER & LIVE PREVIEW */}
      {subTab === 'composer' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left 7 cols: AI Writer + Composer */}
          <div className="xl:col-span-7 space-y-4">
            {/* Gemini AI Social Post Generator */}
            <div className="rounded-2xl bg-gradient-to-br from-violet-950/35 to-[#11131D]/95 border border-violet-500/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-50 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-violet-400" />
                    AI Social Content Generator
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Describe what you want to post — AI writes the hook, caption, hashtags, and shot idea.
                  </p>
                </div>
                {editingPostId && (
                  <button
                    type="button"
                    onClick={resetComposer}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-slate-300 cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder={
                    isHQ
                      ? 'e.g. Why detailers lose $2,400/mo on missed calls while polishing'
                      : 'e.g. Ceramic coating transformation + weekend booking availability'
                  }
                  className="flex-1 bg-[#07080D]/90 border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={handleGenerateAiPost}
                  disabled={aiGenerating}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiGenerating ? 'Writing...' : 'Generate Post'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={aiTone}
                  onChange={(e) => setAiTone(e.target.value)}
                  aria-label="Post tone"
                  className="bg-[#07080D]/90 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="Founder Story">Tone: Founder Story</option>
                  <option value="Missed-Call ROI">Tone: Missed-Call ROI</option>
                  <option value="Before & After Proof">
                    Tone: Before & After Proof
                  </option>
                  <option value="Local Offer">Tone: Local Offer</option>
                  <option value="Behind the Scenes">
                    Tone: Behind the Scenes
                  </option>
                </select>
                <select
                  value={aiGoal}
                  onChange={(e) => setAiGoal(e.target.value)}
                  aria-label="Post goal"
                  className="bg-[#07080D]/90 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="Book Walkthroughs">
                    Goal: Book Walkthroughs
                  </option>
                  <option value="Build Authority">Goal: Build Authority</option>
                  <option value="Drive Job Requests">
                    Goal: Drive Job Requests
                  </option>
                </select>
                {isHQ && (
                  <select
                    value={aiProofTenantId}
                    onChange={(e) => setAiProofTenantId(e.target.value)}
                    aria-label="Attach anonymized client proof"
                    className="bg-[#07080D]/90 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="">Optional: Anonymized Client Proof</option>
                    {clientTenants.map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.name} (${ct.stats.monthlyGainedRevenue.toLocaleString()})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {aiCreativeNote && (
                <div className="rounded-xl bg-[#07080D]/80 border border-violet-400/20 p-3 text-xs space-y-1">
                  <p className="text-violet-300 font-semibold flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5" />
                    AI Shot / Creative Direction
                    <span className="ml-auto font-mono-num text-[10px] text-slate-400">
                      Best window: {aiCreativeNote.bestPostingWindow}
                    </span>
                  </p>
                  <p className="text-slate-300 leading-relaxed">
                    {aiCreativeNote.shotIdea}
                  </p>
                </div>
              )}
            </div>

            {/* Post Editor */}
            <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-4">
              {/* Platform Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-mono-num uppercase text-slate-400">
                    Target Platforms
                  </label>
                  <span
                    className={`font-mono-num text-[11px] ${
                      xOverLimit ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  >
                    {caption.length} chars
                    {selectedPlatforms.includes('x') && ' (X limit: 280)'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PLATFORMS.map((p) => {
                    const active = selectedPlatforms.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlatform(p.id)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition cursor-pointer ${
                          active
                            ? p.badgeClass
                            : 'bg-[#07080D]/60 text-slate-400 border-white/10 hover:text-slate-200'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Internal Title */}
              <div>
                <label className="block text-[11px] font-mono-num uppercase text-slate-400 mb-1">
                  Post Title (Internal Label)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Missed-Call Rescue Reel"
                  className="w-full bg-[#07080D] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-100"
                />
              </div>

              {/* Caption */}
              <div>
                <label className="block text-[11px] font-mono-num uppercase text-slate-400 mb-1">
                  Caption & Hook
                </label>
                <textarea
                  rows={6}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write your social caption..."
                  className="w-full bg-[#07080D] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-slate-100 leading-relaxed resize-y"
                />
              </div>

              {/* Hashtags */}
              <div>
                <label className="block text-[11px] font-mono-num uppercase text-slate-400 mb-1">
                  Hashtags (Press Enter or comma)
                </label>
                <div className="flex flex-wrap items-center gap-1.5 bg-[#07080D] border border-white/10 rounded-xl px-2.5 py-2">
                  {hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-300 text-[11px]"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() =>
                          setHashtags((prev) => prev.filter((t) => t !== tag))
                        }
                        aria-label={`Remove ${tag}`}
                        className="hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <div className="inline-flex items-center gap-1 flex-1 min-w-[140px]">
                    <Hash className="w-3 h-3 text-slate-500" />
                    <input
                      type="text"
                      value={hashtagInput}
                      onChange={(e) => setHashtagInput(e.target.value)}
                      onKeyDown={handleAddHashtag}
                      placeholder="Add hashtag..."
                      className="w-full bg-transparent text-xs text-slate-100 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Media & Format */}
              <div className="rounded-xl bg-[#07080D]/70 border border-white/10 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono-num uppercase text-slate-400 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-violet-400" />
                    Media Attachment
                  </span>
                  <div className="inline-flex rounded-lg bg-[#11131D] border border-white/10 p-0.5">
                    {(
                      [
                        { id: 'image', label: 'Image' },
                        { id: 'video', label: 'Reel / Video' },
                        { id: 'carousel', label: 'Carousel' },
                        { id: 'text', label: 'Text Only' },
                      ] as const
                    ).map((mt) => (
                      <button
                        key={mt.id}
                        type="button"
                        onClick={() => setMediaType(mt.id)}
                        className={`px-2 py-1 rounded-md text-[11px] cursor-pointer ${
                          mediaType === mt.id
                            ? 'bg-violet-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {mt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {mediaType !== 'text' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={mediaUrl}
                        onChange={(e) => setMediaUrl(e.target.value)}
                        placeholder="Image or video URL..."
                        className="flex-1 bg-[#11131D] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                      />
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleMediaUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload
                      </button>
                    </div>
                    <input
                      type="text"
                      value={mediaLabel}
                      onChange={(e) => setMediaLabel(e.target.value)}
                      placeholder="Media label (e.g. Before/After Shot)"
                      className="bg-[#11131D] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                    />
                  </div>
                )}
              </div>

              {/* CTA Link + Schedule + Campaign */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono-num uppercase text-slate-400 mb-1">
                    CTA Button & Destination Link
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ctaLabel}
                      onChange={(e) => setCtaLabel(e.target.value)}
                      placeholder="Book Walkthrough"
                      className="w-2/5 bg-[#07080D] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-slate-100"
                    />
                    <input
                      type="text"
                      value={ctaUrl}
                      onChange={(e) => setCtaUrl(e.target.value)}
                      placeholder="/book/pocket-desk"
                      className="flex-1 bg-[#07080D] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-slate-100"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCtaLabel(
                          isHQ ? 'Book 10-Min Walkthrough' : 'Book Online'
                        );
                        setCtaUrl(
                          isHQ ? '/book/pocket-desk' : `/book/${tenant.slug}`
                        );
                      }}
                      className="text-[10px] px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Link2 className="w-2.5 h-2.5" />
                      Insert Booking Link
                    </button>
                    {tenantPages[0] && (
                      <button
                        type="button"
                        onClick={() => {
                          setCtaLabel('Get Instant Quote');
                          setCtaUrl(`/site/${tenant.slug}`);
                        }}
                        className="text-[10px] px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Link2 className="w-2.5 h-2.5" />
                        Insert Landing Page
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-mono-num uppercase text-slate-400 mb-1">
                      Schedule Date & Time
                    </label>
                    <input
                      type="datetime-local"
                      value={scheduledFor}
                      onChange={(e) => setScheduledFor(e.target.value)}
                      className="w-full bg-[#07080D] border border-white/10 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100"
                    />
                  </div>
                  {isHQ && db.hqCampaigns.length > 0 && (
                    <select
                      value={campaignId}
                      onChange={(e) => setCampaignId(e.target.value)}
                      aria-label="Link to acquisition campaign"
                      className="w-full bg-[#07080D] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      <option value="">Optional: Link to Campaign</option>
                      {db.hqCampaigns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.channel})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => savePostWithStatus('draft')}
                    className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => savePostWithStatus('needs_approval')}
                    className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-medium text-amber-200 cursor-pointer"
                  >
                    Needs Approval
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => savePostWithStatus('scheduled')}
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Schedule Post
                  </button>
                  <button
                    type="button"
                    onClick={() => savePostWithStatus('published')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Publish Now
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Live Multi-Platform Preview */}
          <div className="xl:col-span-5 space-y-3">
            <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-3 sticky top-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-mono-num uppercase text-slate-400">
                  Live Feed Preview
                </p>
                <div className="flex flex-wrap gap-1">
                  {selectedPlatforms.map((pl) => {
                    const meta = getPlatformMeta(pl);
                    const isActive = activePreviewPlatform === pl;
                    return (
                      <button
                        key={pl}
                        type="button"
                        onClick={() => setPreviewPlatform(pl)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono-num border cursor-pointer ${
                          isActive
                            ? meta.badgeClass
                            : 'bg-[#07080D] text-slate-400 border-white/10'
                        }`}
                      >
                        {meta.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Simulated Platform Card */}
              <div className="rounded-2xl bg-[#07080D] border border-white/10 overflow-hidden">
                <div className="p-3.5 flex items-center justify-between border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white">
                      {(previewAccount?.displayName || tenant.name)
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-100">
                        {previewAccount?.displayName ||
                          (isHQ
                            ? db.agencySettings.agencyName || 'Pocket Desk'
                            : tenant.name)}
                      </p>
                      <p className="text-[10px] font-mono-num text-slate-400">
                        {previewAccount?.handle || `@${tenant.slug}`} ·{' '}
                        {getPlatformMeta(activePreviewPlatform).label}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-mono-num ${
                      getPlatformMeta(activePreviewPlatform).badgeClass
                    }`}
                  >
                    {getPlatformMeta(activePreviewPlatform).short}
                  </span>
                </div>

                {mediaType !== 'text' && (
                  <div className="aspect-video bg-[#11131D] border-b border-white/10 flex items-center justify-center overflow-hidden relative">
                    {mediaUrl ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={mediaUrl}
                          alt={mediaLabel || 'Social media preview'}
                          className="w-full h-full object-cover"
                        />
                      </>
                    ) : (
                      <div className="text-center px-6 py-8">
                        {mediaType === 'video' ? (
                          <Film className="w-8 h-8 text-violet-400 mx-auto mb-2" />
                        ) : (
                          <ImageIcon className="w-8 h-8 text-violet-400 mx-auto mb-2" />
                        )}
                        <p className="text-xs font-medium text-slate-300">
                          {mediaLabel ||
                            `${
                              mediaType === 'video'
                                ? 'Vertical Reel / Short'
                                : mediaType === 'carousel'
                                ? 'Multi-Slide Carousel'
                                : 'Post Visual'
                            } Placeholder`}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Upload an image or paste a media URL to preview
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <div className="p-3.5 space-y-2.5">
                  <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {caption ||
                      'Your social post caption and opening hook will preview live right here...'}
                  </p>
                  {hashtags.length > 0 && (
                    <p className="text-[11px] text-violet-300 leading-relaxed">
                      {hashtags.join(' ')}
                    </p>
                  )}
                  {(ctaLabel || ctaUrl) && (
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono-num text-slate-400 truncate">
                        {ctaUrl || '/book/pocket-desk'}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-violet-600/20 border border-violet-500/40 text-[11px] font-semibold text-violet-200 shrink-0">
                        {ctaLabel || 'Book Now'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Native Share Launcher */}
              {caption.trim() && (
                <div className="pt-1 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-mono-num uppercase text-slate-500 mr-1">
                    Quick Share:
                  </span>
                  {(['linkedin', 'x', 'facebook'] as SocialPlatform[]).map(
                    (pl) => {
                      const shareUrl = buildNativeShareUrl(
                        pl,
                        [caption, hashtags.join(' ')].filter(Boolean).join('\n\n'),
                        ctaUrl
                      );
                      if (!shareUrl) return null;
                      return (
                        <a
                          key={pl}
                          href={shareUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-300 inline-flex items-center gap-1"
                        >
                          {getPlatformMeta(pl).label}
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      );
                    }
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CONTENT CALENDAR */}
      {subTab === 'calendar' && (
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setMonthCursor(
                    (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                  )
                }
                aria-label="Previous month"
                className="p-1.5 rounded-lg bg-[#07080D] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setMonthCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                }}
                className="px-3 py-1 rounded-lg bg-[#07080D] border border-white/10 text-xs font-medium text-slate-200 hover:bg-white/[0.06] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  setMonthCursor(
                    (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                  )
                }
                aria-label="Next month"
                className="p-1.5 rounded-lg bg-[#07080D] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <h3 className="font-display text-sm font-bold text-slate-100 ml-2">
                {monthCursor.toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </h3>
            </div>
            <p className="text-[11px] text-slate-400">
              Click any day to schedule a post, or click an existing post to inspect or publish.
            </p>
          </div>

          <div className="grid grid-cols-7 border-t border-l border-white/10 rounded-xl overflow-hidden">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div
                key={d}
                className="bg-[#07080D]/80 border-r border-b border-white/10 px-2 py-2 text-[10px] font-mono-num uppercase text-slate-400 text-center"
              >
                {d}
              </div>
            ))}
            {calendarDays.map((cellDate) => {
              const key = formatDateKey(cellDate);
              const inMonth = cellDate.getMonth() === monthCursor.getMonth();
              const isToday = key === todayKey;
              const dayPosts = postsByDateKey.get(key) || [];
              return (
                <div
                  key={key}
                  onClick={() => {
                    resetComposer();
                    setScheduledFor(`${key}T11:30`);
                    setSubTab('composer');
                  }}
                  className={`min-h-[96px] border-r border-b border-white/10 p-1.5 transition cursor-pointer hover:bg-white/[0.03] ${
                    inMonth ? 'bg-[#0B0D16]' : 'bg-[#07080D]/60 opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`w-6 h-6 rounded-full inline-flex items-center justify-center font-mono-num text-[11px] ${
                        isToday
                          ? 'bg-violet-600 text-white font-bold'
                          : 'text-slate-300'
                      }`}
                    >
                      {cellDate.getDate()}
                    </span>
                    {dayPosts.length > 0 && (
                      <span className="text-[10px] font-mono-num text-slate-500">
                        {dayPosts.length}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {dayPosts.slice(0, 3).map((post) => (
                      <button
                        key={post.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCalendarPost(post);
                        }}
                        className={`w-full text-left px-1.5 py-1 rounded border text-[10px] truncate cursor-pointer ${statusBadgeStyle(
                          post.status
                        )}`}
                      >
                        <span className="font-mono-num mr-1">
                          {post.platforms
                            .slice(0, 2)
                            .map((p) => getPlatformMeta(p).short)
                            .join('/')}
                        </span>
                        {post.title || post.caption.slice(0, 24)}
                      </button>
                    ))}
                    {dayPosts.length > 3 && (
                      <p className="text-[10px] text-slate-400 px-1">
                        +{dayPosts.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {selectedCalendarPost && (
            <div className="rounded-xl bg-[#07080D] border border-violet-500/35 p-4 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-mono-num ${statusBadgeStyle(
                      selectedCalendarPost.status
                    )}`}
                  >
                    {statusLabel(selectedCalendarPost.status)}
                  </span>
                  {selectedCalendarPost.platforms.map((pl) => (
                    <span
                      key={pl}
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-num ${
                        getPlatformMeta(pl).badgeClass
                      }`}
                    >
                      {getPlatformMeta(pl).label}
                    </span>
                  ))}
                  {selectedCalendarPost.scheduledFor && (
                    <span className="text-[11px] font-mono-num text-slate-400">
                      {new Date(
                        selectedCalendarPost.scheduledFor
                      ).toLocaleString()}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-slate-100">
                  {selectedCalendarPost.title || 'Untitled Social Post'}
                </p>
                <p className="text-xs text-slate-300 whitespace-pre-wrap">
                  {selectedCalendarPost.caption}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyPostText(selectedCalendarPost)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadPostIntoComposer(selectedCalendarPost);
                    setSelectedCalendarPost(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
                {selectedCalendarPost.status !== 'published' && (
                  <button
                    type="button"
                    onClick={() => {
                      dataService.publishSocialPost(selectedCalendarPost.id);
                      setSelectedCalendarPost(null);
                      pushToast({ title: 'Post marked published' });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Publish Now
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedCalendarPost(null)}
                  aria-label="Close selected post"
                  className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: POST QUEUE & ENGAGEMENT ANALYTICS */}
      {subTab === 'queue' && (
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'draft', label: 'Drafts' },
                  { id: 'needs_approval', label: 'Needs Approval' },
                  { id: 'scheduled', label: 'Scheduled' },
                  { id: 'published', label: 'Published' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1 rounded-lg text-xs border cursor-pointer ${
                    statusFilter === st.id
                      ? 'bg-violet-600 text-white border-violet-500'
                      : 'bg-[#07080D] text-slate-400 border-white/10 hover:text-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={platformFilter}
                onChange={(e) =>
                  setPlatformFilter(
                    e.target.value as SocialPlatform | 'all'
                  )
                }
                aria-label="Filter by platform"
                className="bg-[#07080D] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="all">All Platforms</option>
                {PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder="Search posts..."
                className="bg-[#07080D] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-100"
              />
            </div>
          </div>

          {filteredQueuePosts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-[#07080D]/50 p-8 text-center space-y-2.5">
              <p className="text-sm font-semibold text-slate-200">
                No social posts match this filter yet
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Use the AI Social Content Generator or write a post manually to schedule content across Instagram, TikTok, LinkedIn, Facebook, YouTube Shorts, X, and Google Business.
              </p>
              <button
                type="button"
                onClick={() => {
                  resetComposer();
                  setSubTab('composer');
                }}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Create Your First Post
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQueuePosts.map((post) => {
                const metricsOpen = editingMetricsId === post.id;
                return (
                  <div
                    key={post.id}
                    className="rounded-xl bg-[#07080D]/80 border border-white/10 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5 flex-1 min-w-[240px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-mono-num ${statusBadgeStyle(
                              post.status
                            )}`}
                          >
                            {statusLabel(post.status)}
                          </span>
                          {post.platforms.map((pl) => {
                            const meta = getPlatformMeta(pl);
                            return (
                              <span
                                key={pl}
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-num ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </span>
                            );
                          })}
                          {post.scheduledFor && (
                            <span className="text-[11px] font-mono-num text-slate-400">
                              Scheduled:{' '}
                              {new Date(post.scheduledFor).toLocaleString()}
                            </span>
                          )}
                          {post.publishedAt && (
                            <span className="text-[11px] font-mono-num text-emerald-400">
                              Published:{' '}
                              {new Date(post.publishedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>

                        {post.title && (
                          <p className="text-sm font-semibold text-slate-100">
                            {post.title}
                          </p>
                        )}
                        <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed line-clamp-3">
                          {post.caption}
                        </p>
                        {post.hashtags.length > 0 && (
                          <p className="text-[11px] text-violet-300">
                            {post.hashtags.join(' ')}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyPostText(post)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === post.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => loadPostIntoComposer(post, false)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => loadPostIntoComposer(post, true)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-300 cursor-pointer"
                        >
                          Duplicate
                        </button>
                        {post.status !== 'published' && (
                          <button
                            type="button"
                            onClick={() => {
                              dataService.publishSocialPost(post.id);
                              pushToast({ title: 'Post marked published' });
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/30 text-[11px] text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            Publish
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setEditingMetricsId(metricsOpen ? null : post.id)
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-[11px] text-violet-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <BarChart3 className="w-3 h-3" />
                          Metrics
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            dataService.deleteSocialPost(post.id);
                            pushToast({ title: 'Social post deleted' });
                          }}
                          aria-label="Delete post"
                          className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Tracked Real Metrics Summary / Inline Editor */}
                    <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-4 text-[11px] font-mono-num text-slate-400">
                        <span>
                          Impressions:{' '}
                          <strong className="text-slate-200">
                            {post.metrics.impressions.toLocaleString()}
                          </strong>
                        </span>
                        <span>
                          Likes:{' '}
                          <strong className="text-slate-200">
                            {post.metrics.likes.toLocaleString()}
                          </strong>
                        </span>
                        <span>
                          Comments:{' '}
                          <strong className="text-slate-200">
                            {post.metrics.comments.toLocaleString()}
                          </strong>
                        </span>
                        <span>
                          Clicks:{' '}
                          <strong className="text-emerald-300">
                            {post.metrics.clicks.toLocaleString()}
                          </strong>
                        </span>
                      </div>

                      {metricsOpen && (
                        <div className="flex flex-wrap items-center gap-2">
                          {(
                            [
                              { key: 'impressions', label: 'Impr.' },
                              { key: 'likes', label: 'Likes' },
                              { key: 'comments', label: 'Comments' },
                              { key: 'clicks', label: 'Clicks' },
                            ] as const
                          ).map((m) => (
                            <label
                              key={m.key}
                              className="inline-flex items-center gap-1 text-[10px] font-mono-num text-slate-400"
                            >
                              {m.label}
                              <input
                                type="number"
                                min={0}
                                value={post.metrics[m.key]}
                                onChange={(e) =>
                                  updateMetric(post, m.key, e.target.value)
                                }
                                className="w-16 bg-[#11131D] border border-white/15 rounded px-1.5 py-0.5 text-xs text-slate-100"
                              />
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
