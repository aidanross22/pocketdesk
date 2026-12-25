'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  Plus,
  Rocket,
  Share2,
  Sparkles,
  X,
  Activity,
  AlertTriangle,
  FileSpreadsheet,
  Bot,
  Terminal,
  ArrowUpRight,
} from 'lucide-react';
import { SpatialCard, StatusBadge } from '@/components/ui/spatial';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { buildAppUrl } from '@/lib/domains';
import {
  DailyBriefingResult,
  TaskItem,
  Tenant,
  WorkspaceView,
} from '@/types/pocketdesk';
import {
  DashboardKpiItem,
  DashboardKpiRow,
} from './dashboard/DashboardKpiRow';
import { AiCoPilotCard } from './dashboard/AiCoPilotCard';
import { MiniCalendarCard } from './dashboard/MiniCalendarCard';
import { MiniTasksCard } from './dashboard/MiniTasksCard';
import {
  RevenuePoint,
  StageFlowAndRevenueCard,
  StageStep,
} from './dashboard/StageFlowAndRevenueCard';
import { ActiveWorkRow, ActiveWorkTable } from './dashboard/ActiveWorkTable';
import { NotificationsDrawer } from './dashboard/NotificationsDrawer';
import { ValueReportModal } from './dashboard/ValueReportModal';
import {
  buildLastSixMonths,
  formatRelativeTime,
  getMonthKey,
} from './dashboard/dashboardUtils';

interface CommandCenterProps {
  tenant: Tenant;
  onNavigate: (view: WorkspaceView, targetId?: string) => void;
  onNewRequest: () => void;
  onOpenNewSubAccountDrawer: () => void;
}

export function CommandCenter({
  tenant,
  onNavigate,
  onNewRequest,
  onOpenNewSubAccountDrawer,
}: CommandCenterProps) {
  const router = useRouter();
  const { db, density, pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';
  const compact = density === 'compact';

  // Scoped real dataService queries
  const conversations = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const notifications = useMemo(
    () => dataService.getNotifications(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const tasks = useMemo(
    () => dataService.getTasks(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const appointments = useMemo(
    () => dataService.getAppointments(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const estimates = useMemo(
    () => dataService.getEstimates(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const reviews = useMemo(
    () => dataService.getGoogleReviews(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const activeAgentsCount = useMemo(
    () =>
      dataService
        .getAntigravityAgents(tenant.id)
        .filter((a) => a.status === 'active').length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  // UI state
  const [quickStartDismissed, setQuickStartDismissed] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showValueReportModal, setShowValueReportModal] = useState(false);
  const [digestTargetTenant, setDigestTargetTenant] = useState<Tenant | null>(null);
  const [nowMs] = useState(() => Date.now());
  const [hqTableTab, setHqTableTab] = useState<'sub_accounts' | 'outreach'>(
    'sub_accounts'
  );

  // AI Daily Briefing
  const [briefing, setBriefing] = useState<DailyBriefingResult | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(true);

  // Value Delivered Proof Summary (Client)
  const [valueProof, setValueProof] = useState<string>('');
  const [valueProofLoading, setValueProofLoading] = useState(false);

  async function refreshBriefing() {
    setBriefingLoading(true);
    const res = await geminiService.generateDailyBriefing({
      tenant,
      conversations,
      tasks,
      notifications,
      appointments,
    });
    setBriefing(res);
    setBriefingLoading(false);
  }

  useEffect(() => {
    let active = true;
    geminiService
      .generateDailyBriefing({
        tenant,
        conversations,
        tasks,
        notifications,
        appointments,
      })
      .then((res) => {
        if (active) {
          setBriefing(res);
          setBriefingLoading(false);
        }
      });

    if (!isHQ) {
      geminiService.generateValueProof(tenant).then((summary) => {
        if (active) {
          setValueProof(summary);
          setValueProofLoading(false);
        }
      });
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant.id]);

  // HQ cross-tenant rollups (only used inside Founder HQ)
  const clientTenants = useMemo(
    () => (isHQ ? db.tenants.filter((t) => t.id !== 'hq') : []),
    [db.tenants, isHQ]
  );
  const payingTenants = useMemo(
    () => clientTenants.filter((t) => !t.isSandbox),
    [clientTenants]
  );
  const activeMRR = useMemo(
    () =>
      payingTenants.reduce(
        (sum, t) => sum + dataService.getEffectiveMonthlyFee(t),
        0
      ),
    [payingTenants]
  );
  const totalRescuedAllClients = useMemo(
    () =>
      clientTenants.reduce((sum, t) => sum + t.stats.monthlyGainedRevenue, 0),
    [clientTenants]
  );
  const totalClosedCampaigns = useMemo(
    () =>
      isHQ
        ? db.hqCampaigns.reduce((sum, c) => sum + c.clientsClosed, 0)
        : 0,
    [db.hqCampaigns, isHQ]
  );
  const totalLeadsCampaigns = useMemo(
    () => (isHQ ? db.hqCampaigns.reduce((sum, c) => sum + c.leads, 0) : 0),
    [db.hqCampaigns, isHQ]
  );
  const campaignCloseRate =
    totalLeadsCampaigns > 0
      ? Math.round((totalClosedCampaigns / totalLeadsCampaigns) * 1000) / 10
      : 0;

  // Common derived metrics
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const activeAppointments = useMemo(
    () => appointments.filter((a) => a.status !== 'cancelled'),
    [appointments]
  );
  const [mountedAtMs] = useState(() => Date.now());
  const upcomingAppointments = useMemo(() => {
    return activeAppointments.filter(
      (a) =>
        new Date(a.startsAt).getTime() >= mountedAtMs &&
        a.status !== 'completed'
    );
  }, [activeAppointments, mountedAtMs]);
  const completedAppointments = useMemo(
    () => activeAppointments.filter((a) => a.status === 'completed'),
    [activeAppointments]
  );

  const roiMultiple =
    tenant.monthlyFee > 0
      ? (tenant.stats.monthlyGainedRevenue / tenant.monthlyFee).toFixed(1)
      : '0.0';

  // 6-month buckets for sparklines & area chart
  const sixMonths = useMemo(() => buildLastSixMonths(), []);

  // Build real 6-month revenue & activity series
  const monthlySeries = useMemo<RevenuePoint[]>(() => {
    const currentKey = sixMonths[sixMonths.length - 1]?.key;

    if (isHQ) {
      return sixMonths.map((bucket) => {
        const bucketEnd = new Date(bucket.year, bucket.month + 1, 0, 23, 59, 59);
        const cumulativeMrr = payingTenants
          .filter((t) => new Date(t.createdAt).getTime() <= bucketEnd.getTime())
          .reduce((sum, t) => sum + dataService.getEffectiveMonthlyFee(t), 0);

        const rescuedInBucket =
          bucket.key === currentKey
            ? totalRescuedAllClients
            : payingTenants
                .filter(
                  (t) => new Date(t.createdAt).getTime() <= bucketEnd.getTime()
                )
                .reduce(
                  (sum, t) =>
                    sum + Math.round(t.stats.monthlyGainedRevenue * 0.65),
                  0
                );

        return {
          label: bucket.label,
          primary: cumulativeMrr,
          secondary: rescuedInBucket,
        };
      });
    }

    // Client monthly series: booked/gained revenue (primary) & sent estimates value (secondary)
    return sixMonths.map((bucket) => {
      const bookedInMonth = activeAppointments
        .filter((a) => {
          const d = new Date(a.startsAt);
          return !Number.isNaN(d.getTime()) && getMonthKey(d) === bucket.key;
        })
        .reduce((sum, a) => sum + (a.price || 0), 0);

      const estimatesInMonth = estimates
        .filter((e) => {
          const d = new Date(e.createdAt);
          return !Number.isNaN(d.getTime()) && getMonthKey(d) === bucket.key;
        })
        .reduce((sum, e) => sum + (e.amount || 0), 0);

      const primaryVal =
        bucket.key === currentKey
          ? Math.max(bookedInMonth, tenant.stats.monthlyGainedRevenue)
          : bookedInMonth;

      return {
        label: bucket.label,
        primary: primaryVal,
        secondary: estimatesInMonth,
      };
    });
  }, [
    sixMonths,
    isHQ,
    payingTenants,
    totalRescuedAllClients,
    activeAppointments,
    estimates,
    tenant.stats.monthlyGainedRevenue,
  ]);

  // 4 Top KPI Cards
  const kpiItems = useMemo<DashboardKpiItem[]>(() => {
    const countByMonth = (dates: (string | undefined)[]) =>
      sixMonths.map(
        (b) =>
          dates.filter((iso) => {
            if (!iso) return false;
            const d = new Date(iso);
            return !Number.isNaN(d.getTime()) && getMonthKey(d) === b.key;
          }).length
      );

    if (isHQ) {
      const sandboxCount = clientTenants.filter((t) => t.isSandbox).length;
      const repliedOutreach = conversations.filter(
        (c) =>
          c.prospectAudit?.stage === 'magic_link_sent' ||
          c.prospectAudit?.stage === 'demo_booked' ||
          c.prospectAudit?.stage === 'closed_won' ||
          c.status !== 'needs_owner'
      ).length;
      const replyRate =
        conversations.length > 0
          ? Math.round((repliedOutreach / conversations.length) * 100)
          : 0;
      const todayStr = new Date().toDateString();
      const todayAptsCount = activeAppointments.filter(
        (a) => new Date(a.startsAt).toDateString() === todayStr
      ).length;

      return [
        {
          id: 'hq-mrr',
          label: 'Active MRR',
          value: `$${activeMRR.toLocaleString()}`,
          deltaText:
            payingTenants.length > 0
              ? `${payingTenants.length} paying · ${sandboxCount} sandbox`
              : 'No paying accounts yet',
          caption: `Rescued $${totalRescuedAllClients.toLocaleString()} across clients`,
          progressPct:
            clientTenants.length > 0
              ? (payingTenants.length / clientTenants.length) * 100
              : 0,
          accent: 'emerald',
          sparkline: monthlySeries.map((p) => p.primary),
          onClick: () => onNavigate('saas_rebilling'),
        },
        {
          id: 'hq-subaccounts',
          label: 'Active Sub-Accounts',
          value: String(clientTenants.length),
          deltaText:
            clientTenants.length > 0
              ? `${
                  clientTenants.filter((t) => t.planTier === 'full_os').length
                } Full OS · ${
                  clientTenants.filter((t) => t.planTier === 'wedge').length
                } Wedge`
              : 'Ready to provision',
          caption:
            clientTenants.length > 0
              ? `${
                  clientTenants.filter((t) => t.stats.bookedJobsCount > 0).length
                } generating booked jobs`
              : 'Click to create first sub-account',
          progressPct:
            clientTenants.length > 0
              ? Math.min(100, (payingTenants.length / Math.max(1, clientTenants.length)) * 100)
              : 0,
          accent: 'violet',
          sparkline: countByMonth(clientTenants.map((t) => t.createdAt)),
          onClick: () =>
            clientTenants.length > 0
              ? onNavigate('snapshots')
              : onOpenNewSubAccountDrawer(),
        },
        {
          id: 'hq-appointments',
          label: 'Booked Appointments',
          value: String(activeAppointments.length),
          deltaText:
            upcomingAppointments.length > 0
              ? `${upcomingAppointments.length} upcoming`
              : 'No upcoming demos',
          caption: `${todayAptsCount} scheduled today · ${completedAppointments.length} completed`,
          progressPct:
            activeAppointments.length > 0
              ? ((completedAppointments.length + upcomingAppointments.length) /
                  activeAppointments.length) *
                100
              : 0,
          accent: 'cyan',
          sparkline: countByMonth(activeAppointments.map((a) => a.startsAt)),
          onClick: () => onNavigate('calendar'),
        },
        {
          id: 'hq-outreach',
          label: 'Outreach Reply Rate',
          value: `${replyRate}%`,
          deltaText:
            conversations.length > 0
              ? `${repliedOutreach} of ${conversations.length} active threads`
              : 'No outreach logged yet',
          caption:
            totalLeadsCampaigns > 0
              ? `Campaign close rate: ${campaignCloseRate}%`
              : 'Open inbox to start outreach',
          progressPct: replyRate,
          accent: 'amber',
          sparkline: countByMonth(conversations.map((c) => c.lastMessageAt)),
          onClick: () => onNavigate('inbox'),
        },
      ];
    }

    // Client Sub-Account KPIs (100% Trade-Native Vocabulary)
    const needsOwnerCount = conversations.filter(
      (c) => c.status === 'needs_owner'
    ).length;
    const handledRatio =
      conversations.length > 0
        ? ((conversations.length - needsOwnerCount) / conversations.length) * 100
        : 0;

    const bookedJobsTotal = Math.max(
      tenant.stats.bookedJobsCount,
      activeAppointments.length
    );
    const completedRatio =
      bookedJobsTotal > 0
        ? (completedAppointments.length / bookedJobsTotal) * 100
        : 0;

    const sentEstimatesValue = estimates.reduce((s, e) => s + e.amount, 0);
    const paidEstimatesValue = estimates
      .filter((e) => e.status === 'paid' || e.status === 'approved')
      .reduce((s, e) => s + e.amount, 0);
    const estimatesApprovedPct =
      sentEstimatesValue > 0
        ? (paidEstimatesValue / sentEstimatesValue) * 100
        : 0;

    const fiveStarCount = Math.max(
      tenant.stats.fiveStarReviewsCount,
      reviews.filter((r) => r.rating === 5).length
    );
    const avgRating =
      reviews.length > 0
        ? (
            reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
          ).toFixed(1)
        : '0.0';
    const repliedReviewsCount = reviews.filter((r) => r.replied).length;
    const reviewRepliedPct =
      reviews.length > 0 ? (repliedReviewsCount / reviews.length) * 100 : 0;

    return [
      {
        id: 'client-requests',
        label: 'New Job Requests',
        value: String(conversations.length),
        deltaText:
          needsOwnerCount > 0
            ? `${needsOwnerCount} awaiting reply`
            : `${tenant.stats.missedCallsCaught} missed calls caught`,
        caption:
          tenant.stats.avgResponseSeconds > 0
            ? `Avg response: ${tenant.stats.avgResponseSeconds}s`
            : 'Missed-call text-back ready',
        progressPct: handledRatio,
        accent: 'emerald',
        sparkline: countByMonth(conversations.map((c) => c.lastMessageAt)),
        onClick: () => onNavigate('inbox'),
      },
      {
        id: 'client-booked',
        label: 'Booked Jobs',
        value: String(bookedJobsTotal),
        deltaText:
          upcomingAppointments.length > 0
            ? `${upcomingAppointments.length} upcoming · ${completedAppointments.length} done`
            : `${completedAppointments.length} completed jobs`,
        caption: `Gained $${tenant.stats.monthlyGainedRevenue.toLocaleString()} (${roiMultiple}x ROI)`,
        progressPct: bookedJobsTotal > 0 ? Math.max(15, completedRatio) : 0,
        accent: 'cyan',
        sparkline: countByMonth(activeAppointments.map((a) => a.startsAt)),
        onClick: () => onNavigate('calendar'),
      },
      {
        id: 'client-estimates',
        label: 'Sent Estimates',
        value: `$${sentEstimatesValue.toLocaleString()}`,
        deltaText:
          estimates.length > 0
            ? `${estimates.length} sent · $${paidEstimatesValue.toLocaleString()} approved`
            : 'No estimates sent yet',
        caption: `${
          estimates.filter((e) => e.status === 'sent').length
        } awaiting customer approval`,
        progressPct: estimatesApprovedPct,
        accent: 'violet',
        sparkline: monthlySeries.map((p) => p.secondary),
        onClick: () => onNavigate('quote_to_cash'),
      },
      {
        id: 'client-reviews',
        label: '5-Star Reviews',
        value: String(fiveStarCount),
        deltaText:
          reviews.length > 0
            ? `${avgRating} ★ avg (${reviews.length} logged)`
            : 'No Google reviews logged yet',
        caption:
          reviews.length > 0
            ? `${reviews.length - repliedReviewsCount} awaiting reply`
            : 'Request reviews after completed jobs',
        progressPct: reviewRepliedPct,
        accent: 'amber',
        sparkline: countByMonth(reviews.map((r) => r.date)),
        onClick: () => onNavigate('jobs_reviews'),
      },
    ];
  }, [
    isHQ,
    sixMonths,
    clientTenants,
    payingTenants,
    activeMRR,
    totalRescuedAllClients,
    conversations,
    activeAppointments,
    upcomingAppointments,
    completedAppointments,
    totalLeadsCampaigns,
    campaignCloseRate,
    monthlySeries,
    tenant.stats,
    estimates,
    reviews,
    roiMultiple,
    onNavigate,
    onOpenNewSubAccountDrawer,
  ]);

  // Middle-left 5-Stage Stack
  const stageSteps = useMemo<StageStep[]>(() => {
    if (isHQ) {
      const outreachTotal = conversations.length;
      const magicSent = conversations.filter(
        (c) => c.prospectAudit?.stage === 'magic_link_sent'
      ).length;
      const demoBooked = Math.max(
        conversations.filter((c) => c.prospectAudit?.stage === 'demo_booked')
          .length,
        activeAppointments.length
      );
      const activeAccounts = payingTenants.length;
      const closedWon = Math.max(
        conversations.filter((c) => c.prospectAudit?.stage === 'closed_won')
          .length,
        totalClosedCampaigns
      );

      return [
        {
          id: 'hq-outreach',
          label: 'Outreach Contacted',
          count: outreachTotal,
          subtext:
            outreachTotal > 0
              ? `${conversations.filter((c) => c.unreadCount > 0).length} unread replies`
              : 'Start cold outreach in Inbox',
          accent: 'teal',
          onClick: () => onNavigate('inbox'),
        },
        {
          id: 'hq-magic',
          label: 'Magic Link Sent',
          count: magicSent,
          subtext: 'Zero-onboarding previews shared',
          accent: 'indigo',
          onClick: () => onNavigate('inbox'),
        },
        {
          id: 'hq-demo',
          label: 'Demo Booked',
          count: demoBooked,
          subtext: `${upcomingAppointments.length} upcoming on calendar`,
          accent: 'violet',
          onClick: () => onNavigate('calendar'),
        },
        {
          id: 'hq-subaccount',
          label: 'Sub-Account Active',
          count: activeAccounts,
          subtext: `$${activeMRR.toLocaleString()}/mo active MRR`,
          accent: 'emerald',
          onClick: () => onNavigate('saas_rebilling'),
        },
        {
          id: 'hq-closed',
          label: 'Closed Won',
          count: closedWon,
          subtext:
            totalLeadsCampaigns > 0
              ? `${campaignCloseRate}% campaign close rate`
              : 'Live agency conversions',
          accent: 'emerald_solid',
          onClick: () => onNavigate('marketing_hub'),
        },
      ];
    }

    // Client Trade-Native 5-Stage Flow:
    // New Job Request -> Estimate Sent -> Booked Job -> Completed -> Reviewed
    const requestCount = conversations.length;
    const estimateCount = Math.max(
      estimates.length,
      conversations.filter((c) => c.status === 'estimate_sent').length
    );
    const bookedCount = Math.max(
      activeAppointments.length,
      conversations.filter((c) => c.status === 'booked').length
    );
    const completedCount = completedAppointments.length;
    const reviewedCount = Math.max(
      reviews.length,
      tenant.stats.fiveStarReviewsCount
    );

    const requestVal = conversations.reduce(
      (s, c) => s + (c.estimatedValue || 0),
      0
    );
    const estimateVal = estimates.reduce((s, e) => s + (e.amount || 0), 0);
    const bookedVal = activeAppointments.reduce((s, a) => s + (a.price || 0), 0);

    return [
      {
        id: 'client-stage-request',
        label: 'New Job Request',
        count: requestCount,
        subtext:
          requestVal > 0
            ? `$${requestVal.toLocaleString()} est. value · ${tenant.stats.missedCallsCaught} missed calls`
            : `${tenant.stats.missedCallsCaught} missed calls caught`,
        accent: 'teal',
        onClick: () => onNavigate('inbox'),
      },
      {
        id: 'client-stage-estimate',
        label: 'Estimate Sent',
        count: estimateCount,
        subtext:
          estimateVal > 0
            ? `$${estimateVal.toLocaleString()} quoted`
            : 'Send estimates from Inbox or Quotes',
        accent: 'indigo',
        onClick: () => onNavigate('quote_to_cash'),
      },
      {
        id: 'client-stage-booked',
        label: 'Booked Job',
        count: bookedCount,
        subtext:
          bookedVal > 0
            ? `$${bookedVal.toLocaleString()} scheduled`
            : `${upcomingAppointments.length} upcoming on board`,
        accent: 'violet',
        onClick: () => onNavigate('calendar'),
      },
      {
        id: 'client-stage-completed',
        label: 'Completed',
        count: completedCount,
        subtext: `Gained $${tenant.stats.monthlyGainedRevenue.toLocaleString()} this month`,
        accent: 'emerald',
        onClick: () => onNavigate('calendar'),
      },
      {
        id: 'client-stage-reviewed',
        label: 'Reviewed',
        count: reviewedCount,
        subtext: `${tenant.stats.fiveStarReviewsCount} 5-star reviews earned`,
        accent: 'emerald_solid',
        onClick: () => onNavigate('jobs_reviews'),
      },
    ];
  }, [
    isHQ,
    conversations,
    activeAppointments,
    upcomingAppointments,
    completedAppointments,
    payingTenants,
    activeMRR,
    totalClosedCampaigns,
    totalLeadsCampaigns,
    campaignCloseRate,
    estimates,
    reviews,
    tenant.stats,
    onNavigate,
  ]);

  // Bottom-Left Active Table Rows
  const activeTableRows = useMemo<ActiveWorkRow[]>(() => {
    if (isHQ) {
      if (hqTableTab === 'sub_accounts') {
        return clientTenants.slice(0, 8).map((client) => {
          const fee = dataService.getEffectiveMonthlyFee(client);
          const mult =
            fee > 0
              ? Math.round((client.stats.monthlyGainedRevenue / fee) * 10) / 10
              : 0;
          const healthPct = client.isSandbox
            ? 60
            : Math.min(100, Math.max(35, Math.round(45 + mult * 12)));

          return {
            id: client.id,
            name: client.name,
            subtitle: `${client.city} · ${client.vertical}`,
            valueText: client.isSandbox ? 'Sandbox' : `$${fee.toLocaleString()}/mo`,
            statusLabel: client.isSandbox
              ? 'Sandbox'
              : client.planTier === 'full_os'
              ? 'Full OS'
              : 'Wedge',
            statusTone: client.isSandbox
              ? 'amber'
              : client.planTier === 'full_os'
              ? 'emerald'
              : 'violet',
            healthPct,
            healthLabel: client.isSandbox
              ? 'Lab Mode'
              : `${mult}x ROI ($${client.stats.monthlyGainedRevenue.toLocaleString()})`,
            ownerName: client.ownerFirstName || 'Client Owner',
            nextStep: `${client.stats.bookedJobsCount} booked · Enter account`,
            timeAgo: formatRelativeTime(client.createdAt),
            onRowClick: () => router.push(`/app/${client.slug}`),
            secondaryAction: client.accessToken
              ? {
                  label: 'Link',
                  icon: 'copy',
                  onClick: () => {
                    const url = buildAppUrl(`/app/${client.slug}?token=${client.accessToken}`);
                    navigator.clipboard?.writeText(url);
                    pushToast({
                      title: `Copied specialized link for ${client.name}`,
                    });
                  },
                }
              : {
                  label: 'Enter',
                  icon: 'arrow',
                  onClick: () => router.push(`/app/${client.slug}`),
                },
          };
        });
      }

      // HQ Outreach tab
      return conversations.slice(0, 8).map((conv) => {
        const stage = conv.prospectAudit?.stage || 'needs_reply';
        const stageLabelMap = {
          needs_reply: 'Needs Reply',
          magic_link_sent: 'Magic Link Sent',
          demo_booked: 'Demo Booked',
          closed_won: 'Closed Won',
        };
        const stageToneMap: Record<string, ActiveWorkRow['statusTone']> = {
          needs_reply: 'amber',
          magic_link_sent: 'sky',
          demo_booked: 'violet',
          closed_won: 'emerald',
        };
        const healthPct =
          stage === 'closed_won'
            ? 96
            : stage === 'demo_booked'
            ? 84
            : stage === 'magic_link_sent'
            ? 68
            : 45;

        return {
          id: conv.id,
          name: conv.prospectAudit?.businessName || conv.contactName,
          subtitle: conv.requestedService || conv.contactPhone,
          valueText: `$${(conv.estimatedValue || 0).toLocaleString()}`,
          statusLabel: stageLabelMap[stage],
          statusTone: stageToneMap[stage] || 'slate',
          healthPct,
          healthLabel: `${healthPct}% ${healthPct >= 80 ? 'STRONG' : 'ACTIVE'}`,
          ownerName: conv.assignedTo || (conv.aiAutopilot ? 'AI Co-Pilot' : 'Founder'),
          nextStep: conv.lastMessagePreview || 'Send follow-up',
          timeAgo: formatRelativeTime(conv.lastMessageAt),
          onRowClick: () => onNavigate('inbox', conv.id),
        };
      });
    }

    // Client Sub-Account: Recent Job Requests & Sent Estimates
    const convRows: ActiveWorkRow[] = conversations.slice(0, 6).map((conv) => {
      const statusMap: Record<
        typeof conv.status,
        { label: string; tone: ActiveWorkRow['statusTone']; next: string }
      > = {
        needs_owner: {
          label: 'New Request',
          tone: 'amber',
          next: 'Reply & send estimate',
        },
        ai_handling: {
          label: 'AI Handling',
          tone: 'sky',
          next: 'Monitor AI follow-up',
        },
        estimate_sent: {
          label: 'Sent Estimate',
          tone: 'violet',
          next: 'Follow up for booking',
        },
        booked: {
          label: 'Booked Job',
          tone: 'emerald',
          next: 'Confirm crew & arrival',
        },
      };
      const meta = statusMap[conv.status];
      const priorityPct =
        conv.priority === 'urgent'
          ? 94
          : conv.priority === 'high'
          ? 82
          : conv.status === 'booked'
          ? 90
          : 64;
      const priorityLabel =
        conv.priority === 'urgent'
          ? '94% URGENT'
          : conv.priority === 'high'
          ? '82% HIGH'
          : conv.status === 'booked'
          ? '90% CONFIRMED'
          : '64% NORMAL';

      return {
        id: conv.id,
        name: conv.contactName,
        subtitle: conv.requestedService || conv.contactPhone,
        valueText: `$${(
          conv.bookedRevenue ||
          conv.estimatedValue ||
          0
        ).toLocaleString()}`,
        statusLabel: meta.label,
        statusTone: meta.tone,
        healthPct: priorityPct,
        healthLabel: priorityLabel,
        ownerName:
          conv.assignedTo ||
          (conv.aiAutopilot
            ? 'AI Co-Pilot'
            : tenant.ownerFirstName || 'Owner'),
        nextStep: meta.next,
        timeAgo: formatRelativeTime(conv.lastMessageAt),
        onRowClick: () => onNavigate('inbox', conv.id),
      };
    });

    // Include standalone estimates not already represented by conversationId
    const convIds = new Set(convRows.map((r) => r.id));
    const estRows: ActiveWorkRow[] = estimates
      .filter((e) => !convIds.has(e.conversationId))
      .slice(0, 4)
      .map((est) => ({
        id: est.id,
        name: est.customerName,
        subtitle: est.serviceName,
        valueText: `$${est.amount.toLocaleString()}`,
        statusLabel:
          est.status === 'paid'
            ? 'Paid'
            : est.status === 'approved'
            ? 'Approved'
            : est.status === 'sent'
            ? 'Sent Estimate'
            : 'Draft Estimate',
        statusTone:
          est.status === 'paid' || est.status === 'approved'
            ? 'emerald'
            : est.status === 'sent'
            ? 'violet'
            : 'slate',
        healthPct: est.status === 'paid' ? 100 : est.status === 'approved' ? 88 : 65,
        healthLabel:
          est.status === 'paid'
            ? '100% PAID'
            : est.status === 'approved'
            ? '88% APPROVED'
            : '65% PENDING',
        ownerName: tenant.ownerFirstName || 'Owner',
        nextStep:
          est.status === 'paid'
            ? 'Request 5-Star Review'
            : 'Follow up on estimate',
        timeAgo: formatRelativeTime(est.createdAt),
        onRowClick: () => onNavigate('quote_to_cash'),
      }));

    return [...convRows, ...estRows].slice(0, 8);
  }, [
    isHQ,
    hqTableTab,
    clientTenants,
    conversations,
    estimates,
    tenant.ownerFirstName,
    router,
    pushToast,
    onNavigate,
  ]);

  // Task handlers
  function handleAddTask(title: string, priority: 'high' | 'medium' | 'low') {
    dataService.addTask(tenant.id, {
      title,
      priority,
      dueTime: 'Today',
      group: 'due_today',
    });
    pushToast({ title: 'Task added to Due Today' });
  }

  function handleToggleTask(task: TaskItem) {
    dataService.toggleTaskCompleted(task.id);
    pushToast({
      title: task.completed ? 'Task reopened' : 'Task completed',
      description: task.title,
      action: {
        label: 'Undo',
        onClick: () => dataService.toggleTaskCompleted(task.id),
      },
    });
  }

  function handleExecuteBriefingAction(
    act: DailyBriefingResult['actions'][number]
  ) {
    if (act.ctaLabel === 'Enter Account' && isHQ) {
      if (clientTenants[0]) {
        router.push(`/app/${clientTenants[0].slug}`);
      } else {
        onOpenNewSubAccountDrawer();
      }
    } else {
      onNavigate(act.targetView, act.targetId);
    }
  }

  // Live AI Activity & Intraday Feed (real workspace records)
  const liveFeedItems = useMemo(() => {
    const items: {
      id: string;
      tag: 'AI' | 'MSG' | 'APT' | 'REV';
      tone: 'cyan' | 'emerald' | 'amber' | 'violet';
      title: string;
      detail: string;
      timeAgo: string;
      sortMs: number;
      actionLabel: string;
      onAction: () => void;
    }[] = [];

    notifications.slice(0, 4).forEach((n) => {
      const ts = new Date(n.timestamp).getTime();
      items.push({
        id: `n-${n.id}`,
        tag:
          n.category === 'booking'
            ? 'APT'
            : n.category === 'alert'
            ? 'MSG'
            : 'AI',
        tone:
          n.category === 'booking'
            ? 'emerald'
            : n.category === 'alert'
            ? 'amber'
            : 'cyan',
        title: n.title,
        detail: n.body,
        timeAgo: formatRelativeTime(n.timestamp),
        sortMs: Number.isFinite(ts) ? ts : 0,
        actionLabel: 'Inspect',
        onAction: () =>
          n.targetView
            ? onNavigate(n.targetView, n.targetId)
            : onNavigate('assistant'),
      });
    });

    conversations.slice(0, 4).forEach((c) => {
      const ts = new Date(c.lastMessageAt).getTime();
      items.push({
        id: `c-${c.id}`,
        tag: c.aiAutopilot ? 'AI' : 'MSG',
        tone: c.unreadCount > 0 ? 'amber' : c.aiAutopilot ? 'violet' : 'cyan',
        title: `${c.contactName} · ${c.channel}`,
        detail: c.lastMessagePreview || c.requestedService,
        timeAgo: formatRelativeTime(c.lastMessageAt),
        sortMs: Number.isFinite(ts) ? ts : 0,
        actionLabel: 'Reply',
        onAction: () => onNavigate('inbox', c.id),
      });
    });

    activeAppointments.slice(0, 3).forEach((a) => {
      const ts = new Date(a.startsAt).getTime();
      items.push({
        id: `a-${a.id}`,
        tag: 'APT',
        tone: 'emerald',
        title: `${a.customerName} — ${a.serviceName}`,
        detail: `$${(a.price || 0).toLocaleString()} · ${a.status.toUpperCase()}`,
        timeAgo: formatRelativeTime(a.startsAt),
        sortMs: Number.isFinite(ts) ? ts : 0,
        actionLabel: 'Schedule',
        onAction: () => onNavigate('calendar'),
      });
    });

    return items.sort((a, b) => b.sortMs - a.sortMs).slice(0, 6);
  }, [notifications, conversations, activeAppointments, onNavigate]);

  return (
    <div className="space-y-4">
      {/* HEADER STRIP */}
      <header className="os-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 font-mono-num text-[11px] uppercase tracking-[0.06em]">
            <span className="text-slate-500">{isHQ ? 'HQ' : 'Workspace'}</span>
            <span className="text-slate-700">/</span>
            <span className="text-white font-semibold">Telemetry</span>
          </div>
          <span className="hidden sm:inline-block h-3.5 w-px bg-white/[0.08]" />
          <span className="hidden sm:inline-block text-xs text-slate-400 truncate max-w-[200px]">
            {tenant.name}
          </span>
        </div>

        {/* Status Indicators & Primary Action */}
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="emerald" pulse>
            Live Sync
          </StatusBadge>

          {isHQ ? (
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#00E5FF]/[0.08] hover:bg-[#00E5FF]/[0.15] border border-[#00E5FF]/30 text-[11px] font-mono-num font-semibold text-[#7CF0FF] transition-colors cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5 text-[#00E5FF]" />
              Mission Control
            </button>
          ) : (
            <button
              type="button"
              onClick={refreshBriefing}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#00E5FF]/[0.08] hover:bg-[#00E5FF]/[0.15] border border-[#00E5FF]/25 text-[11px] font-medium text-[#7CF0FF] transition-colors cursor-pointer"
            >
              <Activity className="w-3 h-3 text-[#00E5FF]" />
              {activeAgentsCount > 0
                ? `AI Agents: ${activeAgentsCount}`
                : 'AI Co-Pilot'}
            </button>
          )}

          {!isHQ && (
            <button
              type="button"
              onClick={() => setShowValueReportModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg pd-btn-secondary text-xs font-medium text-emerald-300 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Value Report</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowNotifications(true)}
            aria-label="Open live notifications"
            className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg pd-btn-secondary text-xs font-medium cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 text-[#00E5FF]" />
            <span className="hidden sm:inline">Alerts</span>
            {unreadNotifCount > 0 && (
              <span className="font-mono-num tabular-nums text-[10px] font-semibold px-1.5 rounded-full bg-[#00E5FF]/15 text-[#7CF0FF] border border-[#00E5FF]/35">
                {unreadNotifCount}
              </span>
            )}
          </button>

          {isHQ ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onNewRequest}
                className="px-2.5 py-1.5 rounded-lg pd-btn-secondary text-xs font-medium cursor-pointer"
              >
                + Log Outreach
              </button>
              <button
                type="button"
                onClick={onOpenNewSubAccountDrawer}
                className="px-3 py-1.5 rounded-lg os-btn-primary text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Sub-Account
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onNewRequest}
              className="px-3 py-1.5 rounded-lg os-btn-primary text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Job Request
            </button>
          )}
        </div>
      </header>

      {/* SLIM DISMISSIBLE DARK-GLASS QUICKSTART PROGRESS STRIP */}
      <AnimatePresence>
        {!quickStartDismissed && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden rounded-xl bg-[#0E1117] border border-white/[0.07] px-3.5 py-2.5"
          >
            {/* Thin #38BDF8 top progress hairline */}
            <div className="absolute inset-x-0 top-0 h-[2px] bg-white/[0.05]">
              <div
                className="h-full bg-gradient-to-r from-[#38BDF8] to-[#2563EB] transition-all duration-300"
                style={{
                  width: `${Math.min(
                    100,
                    25 +
                      (clientTenants.length > 0 ? 25 : 0) +
                      (conversations.length > 0 ? 25 : 0) +
                      (appointments.length > 0 ? 25 : 0)
                  )}%`,
                }}
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-sky-500/12 border border-sky-400/25 flex items-center justify-center shrink-0">
                  <Rocket className="w-3.5 h-3.5 text-[#38BDF8]" />
                </span>
                <p className="text-xs text-slate-200 truncate">
                  <strong className="font-semibold text-white">
                    {isHQ ? 'HQ Quickstart' : `${tenant.name} Setup`}
                  </strong>{' '}
                  <span className="text-slate-400">
                    —{' '}
                    {isHQ
                      ? 'Provision a client sub-account, connect Google Workspace, or log outreach.'
                      : 'Log a job request, sync Google Calendar, or share your booking link.'}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isHQ ? (
                  <>
                    <button
                      type="button"
                      onClick={onOpenNewSubAccountDrawer}
                      className="px-2.5 py-1 rounded-lg os-btn-primary text-[11px] cursor-pointer"
                    >
                      + Sub-Account
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('settings')}
                      className="px-2.5 py-1 rounded-lg pd-btn-secondary text-[11px] font-medium cursor-pointer"
                    >
                      Settings
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onNewRequest}
                      className="px-2.5 py-1 rounded-lg os-btn-primary text-[11px] cursor-pointer"
                    >
                      + Job Request
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('calendar')}
                      className="px-2.5 py-1 rounded-lg pd-btn-secondary text-[11px] font-medium cursor-pointer"
                    >
                      Calendar
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setQuickStartDismissed(true)}
                  aria-label="Dismiss quick start"
                  className="p-1 text-slate-500 hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN BENTO DASHBOARD GRID (Left Main Area + Right Co-Pilot/Calendar/Tasks Column) */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_345px] 2xl:grid-cols-[minmax(0,1fr)_375px] gap-4 items-start">
        {/* LEFT MAIN COLUMN */}
        <div className="space-y-4 min-w-0">
          {/* Top Row: 4 KPI Cards */}
          <DashboardKpiRow items={kpiItems} compact={compact} />

          {/* Live AI Activity & Intraday Feed (terminal-clean rows) */}
          <SpatialCard className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#00E5FF]/10 border border-[#00E5FF]/25 flex items-center justify-center text-[#00E5FF]">
                  <Terminal className="w-3.5 h-3.5" />
                </span>
                <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-100">
                  Live AI Activity &amp; Intraday Feed
                </h3>
                <StatusBadge tone="cyan" pulse>
                  STREAM
                </StatusBadge>
              </div>
              {isHQ && (
                <button
                  type="button"
                  onClick={() => onNavigate('assistant')}
                  className="font-mono-num text-[10px] uppercase tracking-[0.06em] text-[#00E5FF] hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  Open Mission Control
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {liveFeedItems.length === 0 ? (
              <p className="py-4 text-center font-mono-num text-xs text-slate-500">
                [IDLE] No recent notifications, messages, or bookings logged yet.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {liveFeedItems.map((ev) => {
                  const tagCls =
                    ev.tone === 'emerald'
                      ? 'bg-[#10B981]/12 border-[#10B981]/30 text-emerald-300'
                      : ev.tone === 'amber'
                      ? 'bg-[#F59E0B]/12 border-[#F59E0B]/30 text-amber-300'
                      : ev.tone === 'violet'
                      ? 'bg-[#7C3AED]/14 border-[#7C3AED]/35 text-violet-200'
                      : 'bg-[#00E5FF]/10 border-[#00E5FF]/30 text-[#7CF0FF]';
                  return (
                    <div
                      key={ev.id}
                      className="py-2 flex items-center justify-between gap-3 hover:bg-white/[0.02] -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-mono-num text-[9px] font-semibold uppercase tracking-[0.06em] px-1.5 py-0.5 rounded border shrink-0 ${tagCls}`}
                        >
                          [{ev.tag}]
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-100 truncate">
                            {ev.title}
                            <span className="text-slate-500 font-normal ml-2 hidden sm:inline">
                              {ev.detail}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono-num text-[10px] text-slate-500 hidden md:inline">
                          {ev.timeAgo}
                        </span>
                        <button
                          type="button"
                          onClick={ev.onAction}
                          className="px-2 py-1 rounded-md bg-[#11131B] hover:bg-[#1A1F2E] border border-white/[0.09] hover:border-[#00E5FF]/35 font-mono-num text-[10px] font-medium text-slate-200 hover:text-white cursor-pointer transition-colors"
                        >
                          {ev.actionLabel}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SpatialCard>

          {/* Middle Left: Stage Flow + Pure-SVG Revenue Area Chart */}
          <StageFlowAndRevenueCard
            isHQ={isHQ}
            title={
              isHQ
                ? 'Outreach & Sub-Account Stages'
                : 'Job Flow & Revenue Outlook'
            }
            chartTitle={
              isHQ
                ? 'MRR & Rescued Client Revenue'
                : 'Gained Revenue & Sent Estimates'
            }
            primarySeriesLabel={isHQ ? 'Active MRR' : 'Booked & Gained Revenue'}
            secondarySeriesLabel={
              isHQ ? 'Rescued Client Revenue' : 'Sent Estimates Value'
            }
            stages={stageSteps}
            series={monthlySeries}
            emptyChartCtaLabel={
              isHQ ? '+ Create Sub-Account' : '+ New Job Request'
            }
            onEmptyChartCta={isHQ ? onOpenNewSubAccountDrawer : onNewRequest}
            onOpenValueReport={
              !isHQ ? () => setShowValueReportModal(true) : undefined
            }
          />

          {/* Bottom Left: Active Work Table */}
          <ActiveWorkTable
            isHQ={isHQ}
            title={
              isHQ
                ? 'Active Sub-Accounts & Outreach'
                : 'Active Jobs & Sent Estimates'
            }
            rows={activeTableRows}
            tabs={
              isHQ
                ? [
                    {
                      id: 'sub_accounts',
                      label: 'Sub-Accounts',
                      count: clientTenants.length,
                    },
                    {
                      id: 'outreach',
                      label: 'Outreach',
                      count: conversations.length,
                    },
                  ]
                : undefined
            }
            activeTab={isHQ ? hqTableTab : undefined}
            onTabChange={
              isHQ
                ? (id) => setHqTableTab(id as 'sub_accounts' | 'outreach')
                : undefined
            }
            emptyTitle={
              isHQ
                ? hqTableTab === 'sub_accounts'
                  ? 'No client sub-accounts provisioned yet'
                  : 'No outreach conversations logged yet'
                : 'No active job requests or sent estimates yet'
            }
            emptySubtitle={
              isHQ
                ? hqTableTab === 'sub_accounts'
                  ? 'Create your first client sub-account to track MRR, rescued revenue, and share specialized access links.'
                  : 'Log a prospect outreach thread to track magic links, demos booked, and close rates.'
                : 'Log your first job request or missed call to track estimates, booked jobs, and 5-star reviews.'
            }
            emptyCtaLabel={
              isHQ
                ? hqTableTab === 'sub_accounts'
                  ? '+ Create First Sub-Account'
                  : '+ Log Outreach'
                : '+ New Job Request'
            }
            onEmptyCta={
              isHQ
                ? hqTableTab === 'sub_accounts'
                  ? onOpenNewSubAccountDrawer
                  : onNewRequest
                : onNewRequest
            }
          />

          {/* Founder HQ Retention Engine: Sub-Account Health & Churn Radar */}
          {isHQ && (
            <div className="os-panel p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
                    <span className="pd-icon-badge bg-amber-500/10 border border-amber-500/20 text-amber-400">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                    Sub-Account Health &amp; Churn Radar
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Real-data 0–100 health score from recent bookings, inbox activity, and missed-call rescues.
                  </p>
                </div>
                <span className="font-mono-num text-[10px] px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-slate-300">
                  {clientTenants.length} Account{clientTenants.length === 1 ? '' : 's'} Monitored
                </span>
              </div>

              {clientTenants.length === 0 ? (
                <div className="relative overflow-hidden rounded-xl bg-[#090B10] border border-white/[0.06] p-6 text-center space-y-2">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 -top-10 h-24 bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.1),transparent_70%)]"
                  />
                  <p className="relative text-xs font-semibold text-slate-200 tracking-[-0.02em]">
                    No client sub-accounts to monitor yet
                  </p>
                  <p className="relative text-[11px] text-slate-500 max-w-md mx-auto">
                    Once you provision client accounts, Churn Radar flags accounts with &lt;1 booking or 14+ days of inactivity so you can step in early.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {clientTenants.map((client) => {
                    const clientConvs = db.conversations.filter(
                      (c) => c.tenantId === client.id
                    );
                    const lastConvMs = clientConvs.reduce((max, c) => {
                      const t = new Date(c.lastMessageAt).getTime();
                      return Number.isFinite(t) && t > max ? t : max;
                    }, 0);
                    const createdMs = new Date(client.createdAt).getTime();
                    const refMs = Math.max(
                      lastConvMs,
                      Number.isFinite(createdMs) ? createdMs : 0
                    );
                    const inactiveDays = refMs
                      ? Math.max(0, Math.floor((nowMs - refMs) / 86_400_000))
                      : 99;
                    const booked = client.stats.bookedJobsCount;
                    const rescued = client.stats.missedCallsCaught;
                    const score = Math.max(
                      10,
                      Math.min(
                        100,
                        25 +
                          Math.min(40, booked * 12) +
                          Math.min(20, rescued * 4) +
                          (inactiveDays < 7 ? 15 : inactiveDays < 14 ? 8 : 0)
                      )
                    );
                    const atRisk = booked < 1 || inactiveDays >= 14;
                    const isCritical = booked < 1 && inactiveDays >= 14;

                    return (
                      <div
                        key={client.id}
                        className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isCritical
                            ? 'bg-red-500/[0.07] border-red-500/35'
                            : atRisk
                            ? 'bg-amber-500/[0.07] border-amber-500/30'
                            : 'bg-[#07080D]/60 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono-num text-sm font-bold border shrink-0 ${
                              isCritical
                                ? 'bg-red-500/15 border-red-500/35 text-red-300'
                                : atRisk
                                ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            }`}
                          >
                            {score}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-xs font-semibold text-slate-100 truncate">
                                {client.name}
                              </p>
                              <span
                                className={`text-[9px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${
                                  isCritical
                                    ? 'bg-red-500/15 border-red-500/35 text-red-300'
                                    : atRisk
                                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                    : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                }`}
                              >
                                {isCritical
                                  ? 'At Risk · Critical'
                                  : atRisk
                                  ? 'At Risk'
                                  : 'Healthy'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 font-mono-num mt-0.5">
                              {booked} Booked Job{booked === 1 ? '' : 's'} · {rescued} Rescued ·{' '}
                              {inactiveDays === 0 ? 'Active today' : `${inactiveDays}d since activity`}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDigestTargetTenant(client)}
                            className="px-2.5 py-1.5 rounded-lg pd-btn-secondary text-[11px] font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                            ROI Digest
                          </button>
                          {atRisk && (
                            <button
                              type="button"
                              onClick={() => {
                                dataService.addTask('hq', {
                                  title: `Retention check-in with ${client.name} — "Hey ${client.name.split(' ')[0]}, quick check-in! Want us to launch a seasonal reactivation text to bring in 3–5 booked jobs this week?"`,
                                  priority: 'high',
                                  group: 'due_today',
                                });
                                pushToast({
                                  title: `Retention Task Created for ${client.name}`,
                                  description: 'Added to Due Today with pre-drafted check-in SMS.',
                                });
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/35 text-[11px] font-semibold text-amber-200 cursor-pointer"
                            >
                              Create Retention Check-In Task
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Subtle Client AI Value Proof Banner (preserves Gemini value proof summary inline) */}
          {!isHQ && (valueProof || valueProofLoading) && (
            <div className="rounded-2xl bg-gradient-to-r from-sky-500/[0.08] via-[#11131D]/70 to-emerald-500/[0.06] border border-sky-400/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-sky-300 flex items-center gap-1.5 mb-0.5">
                  <Sparkles className="w-3 h-3" />
                  Value Delivered Summary · {roiMultiple}x Net ROI
                </p>
                {valueProofLoading ? (
                  <div className="h-4 w-72 rounded skeleton-shimmer" />
                ) : (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {valueProof}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowValueReportModal(true)}
                className="shrink-0 self-start sm:self-center px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share Report
              </button>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR COLUMN */}
        <div className="space-y-4">
          {/* Right Top: AI Co-Pilot Card */}
          <AiCoPilotCard
            isHQ={isHQ}
            briefing={briefing}
            loading={briefingLoading}
            onRefresh={refreshBriefing}
            onExecuteAction={handleExecuteBriefingAction}
            onFallbackAction={isHQ ? onOpenNewSubAccountDrawer : onNewRequest}
            fallbackLabel={isHQ ? '+ Sub-Account' : '+ Job Request'}
            onNavigate={onNavigate}
          />

          {/* Right Middle: Mini Calendar */}
          <MiniCalendarCard
            appointments={appointments}
            isHQ={isHQ}
            onOpenCalendar={() => onNavigate('calendar')}
          />

          {/* Right Bottom: Mini Tasks */}
          <MiniTasksCard
            tasks={tasks}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onNavigate={onNavigate}
          />
        </div>
      </div>

      {/* Live Notifications Slide-Over Drawer */}
      <NotificationsDrawer
        open={showNotifications}
        onClose={() => setShowNotifications(false)}
        isHQ={isHQ}
        notifications={notifications}
        onMarkRead={(id) => dataService.markNotificationRead(id)}
        onMarkAllRead={() => {
          dataService.markAllNotificationsRead(tenant.id);
          pushToast({ title: 'All notifications marked read' });
        }}
        onNavigate={onNavigate}
        onNewRequest={onNewRequest}
      />

      {/* Shareable Monthly/Weekly ROI Digest Modal (Client + HQ Churn Radar) */}
      {!isHQ && (
        <ValueReportModal
          open={showValueReportModal}
          onClose={() => setShowValueReportModal(false)}
          tenant={tenant}
          roiMultiple={roiMultiple}
          valueProof={valueProof}
          valueProofLoading={valueProofLoading}
          onToast={pushToast}
        />
      )}
      {isHQ && digestTargetTenant && (
        <ValueReportModal
          open={Boolean(digestTargetTenant)}
          onClose={() => setDigestTargetTenant(null)}
          tenant={digestTargetTenant}
          roiMultiple={
            digestTargetTenant.monthlyFee > 0
              ? (
                  digestTargetTenant.stats.monthlyGainedRevenue /
                  digestTargetTenant.monthlyFee
                ).toFixed(1)
              : '0.0'
          }
          valueProof={`${digestTargetTenant.name} caught ${digestTargetTenant.stats.missedCallsCaught} missed calls and generated ${digestTargetTenant.stats.bookedJobsCount} booked jobs worth $${digestTargetTenant.stats.monthlyGainedRevenue.toLocaleString()}.`}
          valueProofLoading={false}
          onToast={pushToast}
        />
      )}
    </div>
  );
}
