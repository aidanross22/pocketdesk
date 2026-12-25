'use client';

import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  Bot,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  MessageSquare,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import {
  AwayModeTier,
  usePocketDesk,
} from '@/components/providers/PocketDeskProvider';
import {
  SPATIAL_SPRING,
  SpatialCard,
  StatusBadge,
} from '@/components/ui/spatial';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import {
  DailyBriefingResult,
  Tenant,
  WorkspaceView,
} from '@/types/pocketdesk';

interface AiAssistantMissionControlProps {
  tenant: Tenant;
  onNavigate: (view: WorkspaceView, convId?: string) => void;
}

interface CommandOutputCard {
  id: string;
  prompt: string;
  timestamp: string;
  kind: 'briefing' | 'queue' | 'schedule' | 'agents' | 'summary';
  title: string;
  summary: string;
  bullets: string[];
  actionLabel?: string;
  actionView?: WorkspaceView;
  actionConvId?: string;
}

const AWAY_TIERS: {
  tier: Exclude<AwayModeTier, 0>;
  code: string;
  label: string;
  description: string;
  permissions: string[];
  icon: React.ComponentType<{ className?: string }>;
  accent: 'cyan' | 'amber' | 'violet';
}[] = [
  {
    tier: 1,
    code: 'TIER 01',
    label: 'Draft & Notify',
    description:
      'Monitors incoming SMS, email, and calls. Prepares ready-to-send replies and estimates for your 1-click sign-off.',
    permissions: ['Draft SMS & Email', 'Triage Urgent Calls', 'Queue Approvals'],
    icon: Shield,
    accent: 'cyan',
  },
  {
    tier: 2,
    code: 'TIER 02',
    label: 'Auto-Rescue & Book',
    description:
      'Fires instant missed-call text-backs, qualifies scope, and holds open calendar slots while keeping high-ticket quotes queued.',
    permissions: [
      'Instant Missed-Call SMS',
      'Hold Calendar Slots',
      'Flag Quotes > $1,000',
    ],
    icon: ShieldAlert,
    accent: 'amber',
  },
  {
    tier: 3,
    code: 'TIER 03',
    label: 'Autonomous Dispatch',
    description:
      'Full execution coverage across follow-ups, reminders, estimate sends, and routine scheduling with exception-only alerts.',
    permissions: [
      'Auto-Send Follow-Ups',
      'Confirm Crew Bookings',
      'Escalate Emergencies Only',
    ],
    icon: ShieldCheck,
    accent: 'violet',
  },
];

const QUICK_COMMANDS = [
  {
    id: 'briefing',
    label: 'Generate Intraday Briefing',
    prompt: 'Run a full intraday operational briefing and top 3 priorities.',
  },
  {
    id: 'missed',
    label: 'Audit Missed & Unread',
    prompt: 'Audit unread threads and missed calls awaiting follow-up.',
  },
  {
    id: 'schedule',
    label: "Check Today's Dispatch",
    prompt: "Summarize today's booked appointments and pending tasks.",
  },
  {
    id: 'agents',
    label: 'Inspect AI Agents',
    prompt: 'Show active Antigravity agents and autopilot readiness.',
  },
];

export function AiAssistantMissionControl({
  tenant,
  onNavigate,
}: AiAssistantMissionControlProps) {
  const { db, awayModeTier, setAwayModeTier, pushToast } = usePocketDesk();
  const [commandInput, setCommandInput] = useState('');
  const [running, setRunning] = useState(false);
  const [briefing, setBriefing] = useState<DailyBriefingResult | null>(null);
  const [outputs, setOutputs] = useState<CommandOutputCard[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const conversations = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.conversations, tenant.id]
  );
  const tasks = useMemo(
    () => dataService.getTasks(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.tasks, tenant.id]
  );
  const appointments = useMemo(
    () => dataService.getAppointments(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.appointments, tenant.id]
  );
  const notifications = useMemo(
    () => dataService.getNotifications(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.notifications, tenant.id]
  );
  const agents = useMemo(
    () => dataService.getAntigravityAgents(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.antigravityAgents, tenant.id]
  );
  const estimates = useMemo(
    () => dataService.getEstimates(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.estimates, tenant.id]
  );

  const urgentThreads = useMemo(
    () =>
      conversations
        .filter((c) => c.unreadCount > 0 || c.status === 'needs_owner')
        .slice(0, 6),
    [conversations]
  );
  const pendingTasks = useMemo(
    () => tasks.filter((t) => !t.completed).slice(0, 6),
    [tasks]
  );
  const activeAgents = useMemo(
    () => agents.filter((a) => a.status === 'active'),
    [agents]
  );
  const upcomingAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.status !== 'cancelled' && a.status !== 'completed')
        .slice(0, 6),
    [appointments]
  );

  function selectAwayTier(tier: AwayModeTier) {
    setAwayModeTier(tier);
    if (tier === 0) {
      pushToast({
        tone: 'success',
        title: 'AI Executive Assistant → Active Copilot',
        description: 'Live monitoring enabled. Founder retains direct control.',
      });
    } else {
      const meta = AWAY_TIERS.find((t) => t.tier === tier);
      pushToast({
        tone: 'warning',
        title: `Away Mode Enabled: Tier ${tier} (${meta?.label})`,
        description: meta?.description,
      });
    }
  }

  async function runCommand(rawPrompt: string) {
    const prompt = rawPrompt.trim();
    if (!prompt || running) return;
    setRunning(true);
    setCommandInput('');
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const lower = prompt.toLowerCase();

    try {
      if (lower.includes('agent') || lower.includes('autopilot')) {
        const card: CommandOutputCard = {
          id: `cmd-${Date.now()}`,
          prompt,
          timestamp: nowTime,
          kind: 'agents',
          title: `Agent Fleet Telemetry (${activeAgents.length} Active / ${agents.length} Total)`,
          summary:
            activeAgents.length > 0
              ? `Autopilot fleet is healthy. Away Mode is currently ${
                  awayModeTier === 0 ? 'Standby (Copilot)' : `Tier ${awayModeTier}`
                }.`
              : 'No autonomous agents are marked active right now. Configure agents in Agency Settings.',
          bullets:
            agents.length > 0
              ? agents.slice(0, 5).map(
                  (a) =>
                    `${a.name} · ${a.roleType} · ${a.status.toUpperCase()} (${a.runCount} runs)`
                )
              : ['Zero agents provisioned yet — open Agency Settings to deploy one.'],
          actionLabel: 'Manage Agents',
          actionView: 'settings',
        };
        setOutputs((prev) => [card, ...prev].slice(0, 8));
      } else if (
        lower.includes('unread') ||
        lower.includes('missed') ||
        lower.includes('follow') ||
        lower.includes('audit')
      ) {
        const card: CommandOutputCard = {
          id: `cmd-${Date.now()}`,
          prompt,
          timestamp: nowTime,
          kind: 'queue',
          title: `Inbox & Missed-Call Audit (${urgentThreads.length} Flagged)`,
          summary:
            urgentThreads.length > 0
              ? `${urgentThreads.length} thread${
                  urgentThreads.length === 1 ? '' : 's'
                } need attention or carry unread replies. Prioritize oldest high-value items first.`
              : 'Inbox zero — every conversation thread is caught up.',
          bullets:
            urgentThreads.length > 0
              ? urgentThreads.map(
                  (c) =>
                    `${c.contactName} — ${c.requestedService} ($${(
                      c.estimatedValue || 0
                    ).toLocaleString()}) · ${c.unreadCount} unread`
                )
              : ['No unread threads or missed-call escalations detected.'],
          actionLabel: 'Open Outreach Inbox',
          actionView: 'inbox',
          actionConvId: urgentThreads[0]?.id,
        };
        setOutputs((prev) => [card, ...prev].slice(0, 8));
      } else if (
        lower.includes('schedule') ||
        lower.includes('dispatch') ||
        lower.includes('calendar') ||
        lower.includes('today')
      ) {
        const card: CommandOutputCard = {
          id: `cmd-${Date.now()}`,
          prompt,
          timestamp: nowTime,
          kind: 'schedule',
          title: `Dispatch & Schedule Snapshot (${upcomingAppointments.length} Upcoming)`,
          summary: `${pendingTasks.length} open task${
            pendingTasks.length === 1 ? '' : 's'
          } and ${upcomingAppointments.length} scheduled appointment${
            upcomingAppointments.length === 1 ? '' : 's'
          } tracked in workspace.`,
          bullets: [
            ...upcomingAppointments.slice(0, 3).map((a) => {
              const dt = new Date(a.startsAt);
              const tLabel = Number.isNaN(dt.getTime())
                ? a.startsAt
                : dt.toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  });
              return `[APT] ${a.customerName} — ${a.serviceName} (${tLabel})`;
            }),
            ...pendingTasks
              .slice(0, 3)
              .map((t) => `[TASK] ${t.title} · Priority: ${t.priority.toUpperCase()}`),
          ],
          actionLabel: 'Open Calendar',
          actionView: 'calendar',
        };
        setOutputs((prev) => [card, ...prev].slice(0, 8));
      } else {
        const res = await geminiService.generateDailyBriefing({
          tenant,
          conversations,
          tasks,
          notifications,
          appointments,
        });
        setBriefing(res);
        const card: CommandOutputCard = {
          id: `cmd-${Date.now()}`,
          prompt,
          timestamp: nowTime,
          kind: 'briefing',
          title: 'AI Executive Intraday Briefing',
          summary: res.summary,
          bullets:
            res.actions.length > 0
              ? res.actions.map(
                  (a) => `[${a.urgency.toUpperCase()}] ${a.title} — ${a.detail}`
                )
              : [
                  `Tracked ${conversations.length} conversations, ${upcomingAppointments.length} upcoming bookings, and ${estimates.length} estimates.`,
                ],
          actionLabel: res.actions[0]?.ctaLabel || 'Open Dashboard',
          actionView: res.actions[0]?.targetView || 'command_center',
          actionConvId: res.actions[0]?.targetId,
        };
        setOutputs((prev) => [card, ...prev].slice(0, 8));
      }

      pushToast({
        tone: 'info',
        title: 'Command Executed',
        description: 'Structured briefing appended to Mission Log.',
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* MISSION CONTROL HEADER */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#00E5FF]/10 border border-[#00E5FF]/30 flex items-center justify-center text-[#00E5FF]">
              <Bot className="w-4 h-4" />
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
              AI Executive Assistant
            </h1>
            {awayModeTier === 0 ? (
              <StatusBadge tone="emerald" pulse>
                AI ACTIVE · COPILOT
              </StatusBadge>
            ) : (
              <StatusBadge tone="amber" pulse>
                AWAY MODE: TIER {awayModeTier}
              </StatusBadge>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Mission control core for autonomy permissions, intraday briefings, natural-language commands, and one-click approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void runCommand('Run a full intraday briefing')}
            disabled={running}
            className="pd-btn-secondary px-3 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin text-[#00E5FF]' : ''}`} />
            Refresh Briefing
          </button>
          <button
            type="button"
            onClick={() => onNavigate('inbox')}
            className="os-btn-primary px-3.5 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Open Outreach Inbox
          </button>
        </div>
      </div>

      {/* TELEMETRY STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Flagged Threads',
            value: String(urgentThreads.length),
            tone: urgentThreads.length > 0 ? 'amber' : 'emerald',
            sub: `${conversations.length} total active`,
            icon: MessageSquare,
          },
          {
            label: 'Open Tasks',
            value: String(pendingTasks.length),
            tone: pendingTasks.length > 0 ? 'cyan' : 'emerald',
            sub: `${tasks.length - pendingTasks.length} completed`,
            icon: CheckCircle2,
          },
          {
            label: 'Upcoming Bookings',
            value: String(upcomingAppointments.length),
            tone: 'emerald',
            sub: `${appointments.length} total events`,
            icon: CalendarCheck2,
          },
          {
            label: 'Active AI Agents',
            value: String(activeAgents.length),
            tone: 'violet',
            sub: `${agents.length} configured`,
            icon: Cpu,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          const colorCls =
            kpi.tone === 'amber'
              ? 'text-[#F59E0B]'
              : kpi.tone === 'cyan'
              ? 'text-[#00E5FF]'
              : kpi.tone === 'violet'
              ? 'text-[#A78BFA]'
              : 'text-[#10B981]';
          return (
            <SpatialCard key={kpi.label} className="p-3.5">
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono-num text-[10px] uppercase tracking-[0.08em] text-slate-400">
                  {kpi.label}
                </span>
                <Icon className={`w-3.5 h-3.5 ${colorCls}`} />
              </div>
              <p className="mt-2 font-mono-num tabular-nums text-2xl font-bold text-white">
                {kpi.value}
              </p>
              <p className="mt-0.5 font-mono-num text-[10px] text-slate-500">
                {kpi.sub}
              </p>
            </SpatialCard>
          );
        })}
      </div>

      {/* AWAY MODE CONTROL DECK (3-TIER SELECTOR WITH layoutId BORDER) */}
      <SpatialCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <p className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#00E5FF]">
              {'// AWAY MODE CONTROL DECK'}
            </p>
            <h2 className="font-display text-base font-semibold text-white mt-0.5">
              Autonomy Permission Tiers
            </h2>
          </div>

          <button
            type="button"
            onClick={() => selectAwayTier(0)}
            className={`px-3 py-1.5 rounded-lg border font-mono-num text-[11px] font-semibold transition-colors cursor-pointer ${
              awayModeTier === 0
                ? 'bg-[#10B981]/14 border-[#10B981]/40 text-emerald-300'
                : 'bg-[#11131B] border-white/[0.1] text-slate-400 hover:text-white'
            }`}
          >
            {awayModeTier === 0 ? '● STANDBY: COPILOT ACTIVE' : 'RETURN TO STANDBY'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {AWAY_TIERS.map((tier) => {
            const Icon = tier.icon;
            const active = awayModeTier === tier.tier;
            const borderGlow =
              tier.accent === 'amber'
                ? 'border-[#F59E0B] shadow-[0_0_24px_-8px_rgba(245,158,11,0.65),inset_0_1px_0_rgba(245,158,11,0.3)]'
                : tier.accent === 'violet'
                ? 'border-[#7C3AED] shadow-[0_0_24px_-8px_rgba(124,58,237,0.7),inset_0_1px_0_rgba(124,58,237,0.35)]'
                : 'border-[#00E5FF] shadow-[0_0_24px_-8px_rgba(0,229,255,0.65),inset_0_1px_0_rgba(0,229,255,0.35)]';
            const badgeTone =
              tier.accent === 'amber'
                ? 'amber'
                : tier.accent === 'violet'
                ? 'violet'
                : 'cyan';
            const iconColor =
              tier.accent === 'amber'
                ? 'text-[#F59E0B]'
                : tier.accent === 'violet'
                ? 'text-[#A78BFA]'
                : 'text-[#00E5FF]';

            return (
              <button
                key={tier.tier}
                type="button"
                onClick={() => selectAwayTier(tier.tier)}
                aria-pressed={active}
                className={`relative text-left rounded-xl p-4 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#11131B]'
                    : 'bg-[#07080C] border border-white/[0.07] hover:border-white/[0.15]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="away-tier-active-border"
                    transition={SPATIAL_SPRING}
                    className={`pointer-events-none absolute inset-0 rounded-xl border-2 ${borderGlow}`}
                  />
                )}
                <div className="relative z-10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-mono-num text-[10px] font-semibold tracking-[0.08em] text-slate-300">
                      <Icon className={`w-4 h-4 ${iconColor}`} />
                      {tier.code}
                    </span>
                    <StatusBadge tone={active ? badgeTone : 'slate'} pulse={active}>
                      {active ? 'ENGAGED' : 'READY'}
                    </StatusBadge>
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-white">
                      {tier.label}
                    </p>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {tier.description}
                    </p>
                  </div>
                  <ul className="space-y-1 pt-2 border-t border-white/[0.06]">
                    {tier.permissions.map((perm) => (
                      <li
                        key={perm}
                        className="flex items-center gap-1.5 font-mono-num text-[10px] text-slate-300"
                      >
                        <Check className={`w-3 h-3 shrink-0 ${iconColor}`} />
                        <span>{perm}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </button>
            );
          })}
        </div>
      </SpatialCard>

      {/* NATURAL-LANGUAGE COMMAND INPUT */}
      <SpatialCard elevated className="p-5 sm:p-6">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="text-center space-y-1">
            <span className="inline-flex items-center gap-1.5 font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#00E5FF]">
              <Terminal className="w-3 h-3" />
              Command Interface
            </span>
            <h2 className="font-display text-lg font-bold text-white">
              Ask your Pocket Desk AI to inspect, brief, or triage
            </h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runCommand(commandInput);
            }}
            className="relative group"
          >
            <div className="flex items-center gap-2 rounded-xl bg-[#07080C] border border-white/[0.12] px-3.5 py-2 transition-all focus-within:border-[#00E5FF] focus-within:shadow-[0_0_0_2px_rgba(0,229,255,0.2),0_0_28px_-6px_rgba(124,58,237,0.45)]">
              <Sparkles className="w-4 h-4 text-[#00E5FF] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder="Ask e.g. 'Audit missed calls awaiting follow-up' or 'Summarize today's dispatch'..."
                className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none py-1.5"
              />
              <button
                type="submit"
                disabled={running || !commandInput.trim()}
                className="btn-cyan-core px-3.5 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
              >
                {running ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Run
              </button>
            </div>
          </form>

          {/* Quick Command Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                disabled={running}
                onClick={() => void runCommand(cmd.prompt)}
                className="px-3 py-1.5 rounded-full bg-[#11131B] hover:bg-[#181C29] border border-white/[0.09] hover:border-[#00E5FF]/40 text-[11px] font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-3 h-3 text-[#7C3AED]" />
                {cmd.label}
              </button>
            ))}
          </div>
        </div>
      </SpatialCard>

      {/* STRUCTURED OUTPUTS + APPROVAL QUEUE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Structured Command & Briefing Stream */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-slate-400">
              Mission Log &amp; Briefings
            </h3>
            {outputs.length > 0 && (
              <span className="font-mono-num text-[10px] text-slate-500">
                {outputs.length} output{outputs.length === 1 ? '' : 's'}
              </span>
            )}
          </div>

          <AnimatePresence initial={false}>
            {outputs.length === 0 ? (
              <SpatialCard className="p-6 text-center space-y-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#00E5FF]/10 border border-[#00E5FF]/25 flex items-center justify-center mx-auto text-[#00E5FF]">
                  <Activity className="w-4 h-4" />
                </div>
                <p className="text-sm font-semibold text-white">
                  Mission Core Standing By
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Select a quick command chip or enter a natural-language instruction above to generate structured briefings, missed-call audits, and dispatch summaries.
                </p>
              </SpatialCard>
            ) : (
              outputs.map((card) => {
                const badgeTone =
                  card.kind === 'briefing'
                    ? 'cyan'
                    : card.kind === 'queue'
                    ? 'amber'
                    : card.kind === 'agents'
                    ? 'violet'
                    : 'emerald';
                return (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <SpatialCard className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge tone={badgeTone}>
                          {card.kind.toUpperCase()}
                        </StatusBadge>
                        <span className="font-mono-num text-[10px] text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {card.timestamp}
                        </span>
                      </div>
                      <div>
                        <p className="font-mono-num text-[10px] text-slate-500 mb-1">
                          &gt; {card.prompt}
                        </p>
                        <h4 className="font-display text-sm font-bold text-white">
                          {card.title}
                        </h4>
                        <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                          {card.summary}
                        </p>
                      </div>
                      {card.bullets.length > 0 && (
                        <ul className="space-y-1.5 rounded-lg bg-[#07080C] border border-white/[0.06] p-3">
                          {card.bullets.map((b, i) => (
                            <li
                              key={`${card.id}-b-${i}`}
                              className="font-mono-num text-[11px] text-slate-300 leading-relaxed"
                            >
                              <span className="text-[#00E5FF] mr-1.5">•</span>
                              {b}
                            </li>
                          ))}
                        </ul>
                      )}
                      {card.actionLabel && card.actionView && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate(card.actionView!, card.actionConvId)
                            }
                            className="pd-btn-secondary px-3 py-1.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            {card.actionLabel}
                            <ArrowUpRight className="w-3 h-3 text-[#00E5FF]" />
                          </button>
                        </div>
                      )}
                    </SpatialCard>
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>

          {briefing && outputs.length === 0 && (
            <SpatialCard className="p-4">
              <p className="text-xs text-slate-300">{briefing.summary}</p>
            </SpatialCard>
          )}
        </div>

        {/* Right: Live Approvals & Open Tasks */}
        <div className="xl:col-span-5 space-y-4">
          <SpatialCard className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-slate-300">
                Pending Approvals &amp; Triage
              </h3>
              <StatusBadge tone={urgentThreads.length > 0 ? 'amber' : 'emerald'}>
                {urgentThreads.length} OPEN
              </StatusBadge>
            </div>

            {urgentThreads.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                No urgent threads awaiting approval right now.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {urgentThreads.map((conv) => (
                  <div
                    key={conv.id}
                    className="py-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {conv.contactName}
                      </p>
                      <p className="font-mono-num text-[10px] text-slate-400 truncate">
                        {conv.requestedService} · $
                        {(conv.estimatedValue || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onNavigate('inbox', conv.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#00E5FF]/10 hover:bg-[#00E5FF]/20 border border-[#00E5FF]/30 font-mono-num text-[10px] font-semibold text-[#7CF0FF] cursor-pointer transition-colors"
                      >
                        Review
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SpatialCard>

          <SpatialCard className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-slate-300">
                Today&apos;s Task Queue
              </h3>
              <span className="font-mono-num text-[10px] text-slate-500">
                {pendingTasks.length} pending
              </span>
            </div>

            {pendingTasks.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                All tasks completed.
              </p>
            ) : (
              <div className="space-y-1.5">
                {pendingTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => {
                      dataService.toggleTaskCompleted(task.id);
                      pushToast({
                        title: `Completed: ${task.title}`,
                        action: {
                          label: 'Undo',
                          onClick: () => dataService.toggleTaskCompleted(task.id),
                        },
                      });
                    }}
                    className="w-full text-left rounded-lg bg-[#07080C] hover:bg-[#11131B] border border-white/[0.06] hover:border-white/[0.14] px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="text-xs text-slate-200 truncate">
                      {task.title}
                    </span>
                    <span
                      className={`font-mono-num text-[9px] uppercase px-1.5 py-0.5 rounded shrink-0 ${
                        task.priority === 'high'
                          ? 'bg-[#EF4444]/15 text-red-300 border border-[#EF4444]/30'
                          : 'bg-[#11131B] text-slate-400 border border-white/[0.08]'
                      }`}
                    >
                      {task.priority}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </SpatialCard>
        </div>
      </div>
    </div>
  );
}
