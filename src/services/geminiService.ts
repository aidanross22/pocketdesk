import {
  Appointment,
  BusinessVertical,
  CaseStudyResult,
  Conversation,
  DailyBriefingResult,
  GoogleReview,
  NotificationItem,
  TaskItem,
  Tenant,
  ZeroOnboardingConfig,
} from '@/types/pocketdesk';

async function callServerAI<T>(
  action: string,
  payload: Record<string, unknown>
): Promise<T | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { fallback?: boolean; data?: T };
    if (json.fallback || !json.data) return null;
    return json.data;
  } catch {
    return null;
  }
}

function inferVertical(query: string): BusinessVertical {
  const q = query.toLowerCase();
  if (q.includes('detail') || q.includes('ceramic') || q.includes('tint') || q.includes('wash')) {
    return 'detailing';
  }
  if (q.includes('clean') || q.includes('maid') || q.includes('str') || q.includes('airbnb')) {
    return 'cleaning';
  }
  if (q.includes('plumb') || q.includes('drain') || q.includes('hvac') || q.includes('pipe')) {
    return 'plumbing';
  }
  if (q.includes('landscap') || q.includes('lawn') || q.includes('turf') || q.includes('snow')) {
    return 'landscaping';
  }
  return 'trades';
}

function extractCityAndName(raw: string): { businessName: string; city: string } {
  const cleaned = raw.trim();
  const knownCities = [
    'Calgary',
    'Edmonton',
    'Canmore',
    'Vancouver',
    'Toronto',
    'Austin',
    'Denver',
    'Phoenix',
    'Seattle',
    'Ottawa',
    'Airdrie',
    'Okotoks',
  ];
  for (const city of knownCities) {
    const regex = new RegExp(`\\b${city}\\b`, 'i');
    if (regex.test(cleaned)) {
      const nameOnly = cleaned.replace(regex, '').replace(/[,|-]+$/g, '').trim();
      return {
        businessName: nameOnly || cleaned,
        city,
      };
    }
  }
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 3) {
    const possibleCity = parts[parts.length - 1];
    return {
      businessName: parts.slice(0, -1).join(' '),
      city: possibleCity,
    };
  }
  return { businessName: cleaned || 'Summit Detailing', city: 'Calgary' };
}

function buildLocalZeroOnboarding(query: string): ZeroOnboardingConfig {
  const vertical = inferVertical(query);
  const { businessName, city } = extractCityAndName(query);

  const presets: Record<
    BusinessVertical,
    Omit<ZeroOnboardingConfig, 'businessName' | 'city'>
  > = {
    detailing: {
      vertical: 'detailing',
      phone: '+1 (403) 555-0192',
      brandTone: 'Sharp, convenience-first mobile pro',
      topServices: [
        {
          name: 'Full Interior & Exterior Reset',
          priceRange: '$240 – $340',
          defaultPrice: 290,
          durationMins: 90,
        },
        {
          name: '3-Year Ceramic Coating',
          priceRange: '$750 – $1,150',
          defaultPrice: 890,
          durationMins: 90,
        },
        {
          name: 'Express Wash & Pet Hair Removal',
          priceRange: '$140 – $210',
          defaultPrice: 175,
          durationMins: 60,
        },
      ],
      customMissedCallScript: `Hey! Sorry we missed your call at ${businessName} in ${city} — our crew is mid-detail right now. What year/model and package are you looking for? We can quote you right over text!`,
      sampleJobRequests: [
        {
          contactName: 'Marcus Vance',
          contactPhone: '+1 (403) 555-0731',
          service: '3-Year Ceramic Coating',
          estimatedValue: 890,
          inboundMessage:
            '2024 BMW X5 in black sapphire — do you have a mobile slot this Thursday?',
        },
        {
          contactName: 'Elena Brooks',
          contactPhone: '+1 (403) 555-0642',
          service: 'Full Interior & Exterior Reset',
          estimatedValue: 290,
          inboundMessage:
            'Need coffee stain & dog hair removal before Sunday family drive.',
        },
      ],
    },
    cleaning: {
      vertical: 'cleaning',
      phone: '+1 (403) 555-0178',
      brandTone: 'Warm, spotless, turnover-reliable',
      topServices: [
        {
          name: 'Same-Day STR Turnover Reset',
          priceRange: '$165 – $260',
          defaultPrice: 210,
          durationMins: 90,
        },
        {
          name: 'Move-Out Deep Clean',
          priceRange: '$340 – $520',
          defaultPrice: 420,
          durationMins: 90,
        },
        {
          name: 'Bi-Weekly Home Maintenance',
          priceRange: '$180 – $280',
          defaultPrice: 225,
          durationMins: 60,
        },
      ],
      customMissedCallScript: `Hi! Sorry we missed your call at ${businessName} (${city}) — our crew is finishing a clean right now. Need a turnover, deep clean, or recurring visit? Text us bedrooms & date!`,
      sampleJobRequests: [
        {
          contactName: 'Liam Chen',
          contactPhone: '+1 (403) 555-0341',
          service: 'Same-Day STR Turnover Reset',
          estimatedValue: 240,
          inboundMessage:
            'Airbnb checkout at 11 AM Friday (3 bed, 2 bath) — can your crew handle linens too?',
        },
        {
          contactName: 'Rachel Torres',
          contactPhone: '+1 (403) 555-0812',
          service: 'Move-Out Deep Clean',
          estimatedValue: 420,
          inboundMessage:
            'Moving out next Tuesday, 1,900 sq ft townhouse — what is your availability?',
        },
      ],
    },
    plumbing: {
      vertical: 'plumbing',
      phone: '+1 (780) 555-0165',
      brandTone: 'Fast, reassuring, licensed dispatch',
      topServices: [
        {
          name: 'Emergency Leak / Drain Dispatch',
          priceRange: '$195 – $380',
          defaultPrice: 265,
          durationMins: 60,
        },
        {
          name: 'Hot Water Tank Replacement',
          priceRange: '$1,350 – $1,950',
          defaultPrice: 1650,
          durationMins: 90,
        },
        {
          name: 'Camera Sewer Inspection',
          priceRange: '$220 – $310',
          defaultPrice: 250,
          durationMins: 60,
        },
      ],
      customMissedCallScript: `Hey! ${businessName} in ${city} here — our plumber is on a job site and missed your call. Urgent leak/no hot water or routine estimate? Text us here and we will prioritize you.`,
      sampleJobRequests: [
        {
          contactName: 'Greg Halvorsen',
          contactPhone: '+1 (780) 555-0912',
          service: 'Emergency Leak / Drain Dispatch',
          estimatedValue: 285,
          inboundMessage:
            'Kitchen P-trap leaking fast — shut valve off, can someone come out this afternoon?',
        },
        {
          contactName: 'Nina Alvarez',
          contactPhone: '+1 (780) 555-0519',
          service: 'Hot Water Tank Replacement',
          estimatedValue: 1650,
          inboundMessage:
            '50-gallon tank is 13 years old and pilot will not stay lit. Quote to swap today?',
        },
      ],
    },
    landscaping: {
      vertical: 'landscaping',
      phone: '+1 (403) 555-0154',
      brandTone: 'Dependable, curb-appeal proud',
      topServices: [
        {
          name: 'Full Yard Seasonal Cleanup',
          priceRange: '$320 – $650',
          defaultPrice: 440,
          durationMins: 90,
        },
        {
          name: 'Bi-Weekly Turf & Trim Route',
          priceRange: '$160 – $240',
          defaultPrice: 195,
          durationMins: 60,
        },
        {
          name: 'Sod & Mulch Refresh',
          priceRange: '$680 – $1,450',
          defaultPrice: 950,
          durationMins: 90,
        },
      ],
      customMissedCallScript: `Hi from ${businessName} (${city})! Our crew had mowers running and missed your call. Text us your street address and what your yard needs for a fast estimate!`,
      sampleJobRequests: [
        {
          contactName: 'Dan Kowal',
          contactPhone: '+1 (403) 555-0449',
          service: 'Full Yard Seasonal Cleanup',
          estimatedValue: 460,
          inboundMessage:
            'Corner lot in Mahogany needs fall leaf clear, aeration, and hedge trim this week.',
        },
        {
          contactName: 'Paula Singh',
          contactPhone: '+1 (403) 555-0276',
          service: 'Sod & Mulch Refresh',
          estimatedValue: 950,
          inboundMessage:
            'Front lawn has 400 sq ft of dead turf — looking for fresh sod quote.',
        },
      ],
    },
    trades: {
      vertical: 'trades',
      phone: '+1 (403) 555-0180',
      brandTone: 'Straightforward, local trade pro',
      topServices: [
        {
          name: 'Diagnostic & Same-Day Service Call',
          priceRange: '$165 – $295',
          defaultPrice: 225,
          durationMins: 60,
        },
        {
          name: 'Full System Tune-Up & Inspection',
          priceRange: '$240 – $380',
          defaultPrice: 295,
          durationMins: 90,
        },
        {
          name: 'Priority Replacement Estimate',
          priceRange: '$850 – $1,800',
          defaultPrice: 1200,
          durationMins: 90,
        },
      ],
      customMissedCallScript: `Hey! ${businessName} (${city}) here — our crew is hands-full on a job and missed your call. Reply with what you need fixed or quoted and we will text right back!`,
      sampleJobRequests: [
        {
          contactName: 'Jordan Lee',
          contactPhone: '+1 (403) 555-0933',
          service: 'Diagnostic & Same-Day Service Call',
          estimatedValue: 240,
          inboundMessage:
            'Need a technician out tomorrow morning — what is your earliest window?',
        },
        {
          contactName: 'Monica Vance',
          contactPhone: '+1 (403) 555-0118',
          service: 'Full System Tune-Up & Inspection',
          estimatedValue: 295,
          inboundMessage:
            'Looking for a seasonal inspection and estimate before guests arrive next week.',
        },
      ],
    },
  };

  return {
    businessName,
    city,
    ...presets[vertical],
    groundedSources: [
      {
        title: `${businessName} — ${city} Local Profile`,
        url: `https://www.google.com/maps/search/${encodeURIComponent(
          `${businessName} ${city}`
        )}`,
      },
    ],
  };
}

export const geminiService = {
  async generateZeroOnboarding(query: string): Promise<ZeroOnboardingConfig> {
    const remote = await callServerAI<ZeroOnboardingConfig>('zero_onboarding', {
      query,
    });
    if (remote && remote.businessName && Array.isArray(remote.topServices)) {
      return remote;
    }
    await new Promise((r) => setTimeout(r, 450));
    return buildLocalZeroOnboarding(query);
  },

  async generateDailyBriefing(params: {
    tenant: Tenant;
    conversations: Conversation[];
    tasks: TaskItem[];
    notifications: NotificationItem[];
    appointments: Appointment[];
  }): Promise<DailyBriefingResult> {
    const remote = await callServerAI<DailyBriefingResult>('daily_briefing', {
      tenantName: params.tenant.name,
      isHQ: params.tenant.id === 'hq',
      unreadConversations: params.conversations
        .filter((c) => c.unreadCount > 0 || c.status === 'needs_owner')
        .slice(0, 4)
        .map((c) => ({
          id: c.id,
          contactName: c.contactName,
          service: c.requestedService,
          estimatedValue: c.estimatedValue,
          preview: c.lastMessagePreview,
        })),
      dueTasks: params.tasks.filter((t) => !t.completed).slice(0, 4),
      todayAppointments: params.appointments.slice(0, 4),
    });

    if (remote && remote.summary && Array.isArray(remote.actions)) {
      return { ...remote, generatedAt: new Date().toISOString() };
    }

    const isHQ = params.tenant.id === 'hq';
    const topConv =
      params.conversations.find((c) => c.status === 'needs_owner') ||
      params.conversations[0];
    const topApt = params.appointments[0];
    const openTasks = params.tasks.filter((t) => !t.completed);

    if (isHQ) {
      return {
        summary: `You have ${
          params.conversations.filter((c) => c.status === 'needs_owner').length
        } hot prospect reply waiting and ${
          params.appointments.length
        } walkthrough demos on the board. Closing Foothills Ceramic & Tint adds $449/mo MRR immediately.`,
        actions: [
          {
            id: 'act-hq-1',
            title: topConv
              ? `Reply to ${topConv.contactName}`
              : 'Follow up on Magic Links',
            detail: topConv
              ? topConv.lastMessagePreview
              : '2 prospects opened their custom Magic Link preview today.',
            ctaLabel: 'Open Chat',
            targetView: 'inbox',
            targetId: topConv?.id,
            urgency: 'high',
          },
          {
            id: 'act-hq-2',
            title: topApt
              ? `Prep ${topApt.customerName} Demo`
              : 'Review Today’s Demos',
            detail: topApt
              ? `${topApt.serviceName} scheduled today.`
              : 'Calendar is ready for incoming demo bookings.',
            ctaLabel: 'View Booking',
            targetView: 'calendar',
            urgency: 'medium',
          },
          {
            id: 'act-hq-3',
            title: 'Inspect Client ROI Health',
            detail: `${
              openTasks.length
            } founder action items open; Apex Mobile Detailing hit 8.5x ROI this month.`,
            ctaLabel: 'Enter Account',
            targetView: 'command_center',
            urgency: 'low',
          },
        ],
        generatedAt: new Date().toISOString(),
      };
    }

    return {
      summary: `${
        params.conversations.filter((c) => c.status === 'needs_owner').length
      } New Job Request needs your reply right now ($${(
        topConv?.estimatedValue ?? 290
      ).toLocaleString()} est. value), and ${
        params.appointments.length
      } Booked Jobs are on your calendar. Pocket Desk AI already rescued ${
        params.tenant.stats.missedCallsCaught
      } missed calls this month.`,
      actions: [
        {
          id: 'act-cl-1',
          title: topConv
            ? `Lock in ${topConv.contactName} ($${topConv.estimatedValue})`
            : 'Simulate a Missed Call',
          detail: topConv
            ? `${topConv.requestedService} — "${topConv.lastMessagePreview.slice(0, 68)}"`
            : 'Test how instant text-back qualifies a new job request.',
          ctaLabel: 'Open Chat',
          targetView: 'inbox',
          targetId: topConv?.id,
          urgency: 'high',
        },
        {
          id: 'act-cl-2',
          title: topApt
            ? `Today’s Job: ${topApt.customerName}`
            : 'Check Open Availability',
          detail: topApt
            ? `${topApt.serviceName} ($${topApt.price})`
            : 'No jobs booked today yet — share your booking link.',
          ctaLabel: 'View Booking',
          targetView: 'calendar',
          urgency: 'medium',
        },
        {
          id: 'act-cl-3',
          title: 'Send 1-Tap 5-Star Review Ask',
          detail: `Boost your ${params.tenant.stats.fiveStarReviewsCount} 5-Star Reviews from recently completed jobs.`,
          ctaLabel: 'Send Reminder',
          targetView: 'jobs_reviews',
          urgency: 'low',
        },
      ],
      generatedAt: new Date().toISOString(),
    };
  },

  async draftChatReply(params: {
    tenant: Tenant;
    conversation: Conversation;
    recentMessages: { sender: string; body: string }[];
  }): Promise<string> {
    const remote = await callServerAI<{ draft: string }>('chat_draft', {
      businessName: params.tenant.name,
      brandTone: params.tenant.brandTone,
      contactName: params.conversation.contactName,
      requestedService: params.conversation.requestedService,
      estimatedValue: params.conversation.estimatedValue,
      bookingUrl: params.tenant.customValues.booking_url,
      messages: params.recentMessages.slice(-4),
    });

    if (remote?.draft) return remote.draft;

    if (params.tenant.id === 'hq') {
      return `Yes! Every missed call on your business number gets an instant reply with your exact ${
        params.conversation.prospectAudit?.vertical || 'trade'
      } pricing. Want to grab a quick 15-min walkthrough at ${
        params.tenant.customValues.booking_url
      }?`;
    }

    return `Hey ${
      params.conversation.contactName.split(' ')[0]
    }! We can take care of your ${
      params.conversation.requestedService
    } (estimated around $${
      params.conversation.estimatedValue
    }). Want to lock in a morning or afternoon window here: ${
      params.tenant.customValues.booking_url
    }?`;
  },

  async generateValueProof(tenant: Tenant): Promise<string> {
    const remote = await callServerAI<{ summary: string }>('value_proof', {
      businessName: tenant.name,
      monthlyFee: tenant.monthlyFee,
      gainedRevenue: tenant.stats.monthlyGainedRevenue,
      missedCallsCaught: tenant.stats.missedCallsCaught,
      avgResponseSeconds: tenant.stats.avgResponseSeconds,
      bookedJobsCount: tenant.stats.bookedJobsCount,
    });
    if (remote?.summary) return remote.summary;

    const roi =
      tenant.monthlyFee > 0
        ? (tenant.stats.monthlyGainedRevenue / tenant.monthlyFee).toFixed(1)
        : '11.5';
    return `${tenant.name} caught ${tenant.stats.missedCallsCaught} missed calls in an average of ${tenant.stats.avgResponseSeconds}s this month, turning missed rings into ${tenant.stats.bookedJobsCount} booked jobs worth $${tenant.stats.monthlyGainedRevenue.toLocaleString()} (${roi}x return on your Pocket Desk plan).`;
  },

  async generateCaseStudy(tenant: Tenant): Promise<CaseStudyResult> {
    const remote = await callServerAI<CaseStudyResult>('case_study', {
      vertical: tenant.vertical,
      city: tenant.city,
      gainedRevenue: tenant.stats.monthlyGainedRevenue,
      missedCallsCaught: tenant.stats.missedCallsCaught,
      avgResponseSeconds: tenant.stats.avgResponseSeconds,
      bookedJobsCount: tenant.stats.bookedJobsCount,
    });
    if (remote?.socialPost) return remote;

    const verticalLabel =
      tenant.vertical === 'detailing'
        ? 'mobile detailing shop'
        : tenant.vertical === 'cleaning'
        ? 'STR cleaning team'
        : tenant.vertical === 'plumbing'
        ? 'local plumbing crew'
        : 'local service business';

    return {
      socialPost: `A ${verticalLabel} in ${tenant.city} used to lose 3–4 calls a week while hands were full on site. In 30 days on Pocket Desk, instant 4-second text-back caught ${tenant.stats.missedCallsCaught} missed calls and turned them into $${tenant.stats.monthlyGainedRevenue.toLocaleString()} in booked jobs — zero extra ad spend.`,
      outreachHook: `Built a 10-second live demo with your exact ${tenant.vertical} pricing — a ${verticalLabel} near ${tenant.city} just recovered $${tenant.stats.monthlyGainedRevenue.toLocaleString()} in 30 days without hiring an office receptionist.`,
      adAngle: `Stop donating $${tenant.stats.monthlyGainedRevenue.toLocaleString()}/mo to voicemail. Pocket Desk texts your missed callers back in ${tenant.stats.avgResponseSeconds}s and books the job while you finish the one in front of you.`,
    };
  },

  async draftReviewReply(tenant: Tenant, review: GoogleReview): Promise<string> {
    const remote = await callServerAI<{ reply: string }>('review_reply', {
      businessName: tenant.name,
      authorName: review.authorName,
      rating: review.rating,
      comment: review.comment,
    });
    if (remote?.reply) return remote.reply;

    return `Thank you so much ${review.authorName}! Our crew at ${tenant.name} loved taking care of you — appreciate the 5-star review and see you next time!`;
  },

  async generateReactivationBlast(tenant: Tenant, seasonTopic: string): Promise<string> {
    const remote = await callServerAI<{ sms: string }>('reactivation_blast', {
      businessName: tenant.name,
      vertical: tenant.vertical,
      seasonTopic,
      bookingUrl: tenant.customValues.booking_url,
    });
    if (remote?.sms) return remote.sms;

    return `Hey! ${tenant.name} here — we opened 4 VIP slots this week for ${seasonTopic} ($40 off for past customers). Reply YES or grab a time at ${tenant.customValues.booking_url}!`;
  },

  async generateBookingConfirmationSms(params: {
    tenant: Tenant;
    customerName: string;
    serviceName: string;
    slotLabel: string;
  }): Promise<string> {
    const remote = await callServerAI<{ sms: string }>(
      'booking_confirmation_sms',
      {
        businessName: params.tenant.name,
        customerName: params.customerName,
        serviceName: params.serviceName,
        slotLabel: params.slotLabel,
      }
    );
    if (remote?.sms) return remote.sms;

    return `Confirmed! Your ${params.serviceName} with ${params.tenant.name} is locked in for ${params.slotLabel}. We will text you 2 hours before arrival!`;
  },
};
