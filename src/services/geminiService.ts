import {
  Appointment,
  BusinessVertical,
  CaseStudyResult,
  ContactFact,
  Conversation,
  ConversationSentiment,
  DailyBriefingResult,
  GeneratedSocialDraft,
  GoogleReview,
  LandingPageConfig,
  LandingPageGoal,
  Message,
  NotificationItem,
  PhotoQuoteResult,
  SocialPlatform,
  TaskItem,
  Tenant,
  ThreadAiBrief,
  VoiceActionResult,
  WorkflowEdge,
  WorkflowNode,
  ZeroOnboardingConfig,
} from '@/types/pocketdesk';

async function callServerEndpoint<T>(
  endpoint: string,
  body: Record<string, unknown>
): Promise<T | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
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
    const remote = await callServerEndpoint<ZeroOnboardingConfig>(
      '/api/ai/auto-setup',
      { query }
    );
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
    const remote = await callServerEndpoint<DailyBriefingResult>(
      '/api/ai/briefing',
      {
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
      }
    );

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
      const needsReplyCount = params.conversations.filter(
        (c) => c.status === 'needs_owner'
      ).length;
      return {
        summary:
          needsReplyCount === 0 && params.appointments.length === 0
            ? 'Your Founder HQ workspace is clean and ready. Provision a client sub-account or log your first outreach contact to begin.'
            : `You have ${needsReplyCount} outreach thread${
                needsReplyCount === 1 ? '' : 's'
              } waiting for a reply and ${params.appointments.length} scheduled walkthrough${
                params.appointments.length === 1 ? '' : 's'
              } on the calendar.`,
        actions: [
          {
            id: 'act-hq-1',
            title: topConv
              ? `Reply to ${topConv.contactName}`
              : 'Open Outreach Chat',
            detail: topConv
              ? topConv.lastMessagePreview
              : 'No outreach messages yet — add your first contact or prospect.',
            ctaLabel: 'Open Chat',
            targetView: 'inbox',
            targetId: topConv?.id,
            urgency: topConv ? 'high' : 'low',
          },
          {
            id: 'act-hq-2',
            title: topApt
              ? `Prep ${topApt.customerName}`
              : 'Configure Booking Availability',
            detail: topApt
              ? `${topApt.serviceName} scheduled today.`
              : 'Calendar is clear for incoming bookings.',
            ctaLabel: 'View Booking',
            targetView: 'calendar',
            urgency: 'medium',
          },
          {
            id: 'act-hq-3',
            title: 'Review Open Tasks',
            detail: `${openTasks.length} action item${
              openTasks.length === 1 ? '' : 's'
            } currently open.`,
            ctaLabel: 'Command Center',
            targetView: 'command_center',
            urgency: 'low',
          },
        ],
        generatedAt: new Date().toISOString(),
      };
    }

    const clientNeedsReply = params.conversations.filter(
      (c) => c.status === 'needs_owner'
    ).length;

    return {
      summary:
        params.conversations.length === 0 && params.appointments.length === 0
          ? `${params.tenant.name} is active and ready. Log a job request or share your booking link (/book/${params.tenant.slug}) to receive customer bookings.`
          : `${clientNeedsReply} New Job Request${
              clientNeedsReply === 1 ? '' : 's'
            } waiting for your reply ($${(
              topConv?.estimatedValue ?? 0
            ).toLocaleString()} est. value), with ${
              params.appointments.length
            } Booked Job${params.appointments.length === 1 ? '' : 's'} on the calendar.`,
      actions: [
        {
          id: 'act-cl-1',
          title: topConv
            ? `Follow up with ${topConv.contactName} ($${topConv.estimatedValue})`
            : 'Share Quick Quote / Booking Link',
          detail: topConv
            ? `${topConv.requestedService} — "${topConv.lastMessagePreview.slice(0, 68)}"`
            : 'No inbound requests yet — share your booking or quote page with customers.',
          ctaLabel: 'Open Chat',
          targetView: 'inbox',
          targetId: topConv?.id,
          urgency: topConv ? 'high' : 'low',
        },
        {
          id: 'act-cl-2',
          title: topApt
            ? `Today’s Job: ${topApt.customerName}`
            : 'Check Open Availability',
          detail: topApt
            ? `${topApt.serviceName} ($${topApt.price})`
            : 'No jobs booked today yet — verify your weekly schedule.',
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
    channel?: 'SMS' | 'Email';
  }): Promise<string> {
    if (params.channel === 'Email') {
      const emailRes = await this.draftEmailReply(params);
      return emailRes.body;
    }

    const remote = await callServerEndpoint<{ draft: string }>(
      '/api/ai/chat-reply',
      {
        mode: 'chat_draft',
        payload: {
          businessName: params.tenant.name,
          brandTone: params.tenant.brandTone,
          contactName: params.conversation.contactName,
          requestedService: params.conversation.requestedService,
          estimatedValue: params.conversation.estimatedValue,
          bookingUrl: params.tenant.customValues.booking_url,
          messages: params.recentMessages.slice(-4),
        },
      }
    );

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

  async draftEmailReply(params: {
    tenant: Tenant;
    conversation: Conversation;
    recentMessages: { sender: string; body: string }[];
  }): Promise<{ subject: string; body: string }> {
    const remote = await callServerEndpoint<{ subject?: string; draft?: string }>(
      '/api/ai/chat-reply',
      {
        mode: 'email_draft',
        payload: {
          businessName: params.tenant.name,
          brandTone: params.tenant.brandTone,
          contactName: params.conversation.contactName,
          requestedService: params.conversation.requestedService,
          estimatedValue: params.conversation.estimatedValue,
          bookingUrl: params.tenant.customValues.booking_url,
          messages: params.recentMessages.slice(-4),
        },
      }
    );

    const firstName = params.conversation.contactName.split(' ')[0] || 'there';
    const defaultSubject =
      params.tenant.id === 'hq'
        ? `Quick walkthrough for ${params.conversation.contactName} — Pocket Desk`
        : `Your ${params.conversation.requestedService} estimate — ${params.tenant.name}`;

    if (remote?.draft) {
      return {
        subject: remote.subject || defaultSubject,
        body: remote.draft,
      };
    }

    if (params.tenant.id === 'hq') {
      return {
        subject: defaultSubject,
        body: `Hi ${firstName},\n\nThanks for checking out Pocket Desk. I wired up your missed-call text-back preview with your exact services and pricing so you can test rescuing a job in 10 seconds.\n\nIf you'd like to connect it to your business number this week, grab a 15-minute Google Meet walkthrough here: ${params.tenant.customValues.booking_url}`,
      };
    }

    return {
      subject: defaultSubject,
      body: `Hi ${firstName},\n\nThanks for reaching out to ${params.tenant.name}! For your ${params.conversation.requestedService}, our typical estimate is around $${params.conversation.estimatedValue}.\n\nYou can pick any open window directly on our calendar here: ${params.tenant.customValues.booking_url}`,
    };
  },

  async generateValueProof(tenant: Tenant): Promise<string> {
    const remote = await callServerEndpoint<{ summary: string }>(
      '/api/ai/case-study',
      {
        mode: 'value_proof',
        payload: {
          businessName: tenant.name,
          monthlyFee: tenant.monthlyFee,
          gainedRevenue: tenant.stats.monthlyGainedRevenue,
          missedCallsCaught: tenant.stats.missedCallsCaught,
          avgResponseSeconds: tenant.stats.avgResponseSeconds,
          bookedJobsCount: tenant.stats.bookedJobsCount,
        },
      }
    );
    if (remote?.summary) return remote.summary;

    const roi =
      tenant.monthlyFee > 0
        ? (tenant.stats.monthlyGainedRevenue / tenant.monthlyFee).toFixed(1)
        : '0.0';
    return `${tenant.name} caught ${tenant.stats.missedCallsCaught} missed calls in an average of ${tenant.stats.avgResponseSeconds}s this month, turning missed rings into ${tenant.stats.bookedJobsCount} booked jobs worth $${tenant.stats.monthlyGainedRevenue.toLocaleString()} (${roi}x return on your Pocket Desk plan).`;
  },

  async generateCaseStudy(tenant: Tenant): Promise<CaseStudyResult> {
    const remote = await callServerEndpoint<CaseStudyResult>(
      '/api/ai/case-study',
      {
        mode: 'case_study',
        payload: {
          vertical: tenant.vertical,
          city: tenant.city,
          gainedRevenue: tenant.stats.monthlyGainedRevenue,
          missedCallsCaught: tenant.stats.missedCallsCaught,
          avgResponseSeconds: tenant.stats.avgResponseSeconds,
          bookedJobsCount: tenant.stats.bookedJobsCount,
        },
      }
    );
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
    const remote = await callServerEndpoint<{ reply: string }>(
      '/api/ai/chat-reply',
      {
        mode: 'review_reply',
        payload: {
          businessName: tenant.name,
          authorName: review.authorName,
          rating: review.rating,
          comment: review.comment,
        },
      }
    );
    if (remote?.reply) return remote.reply;

    return `Thank you so much ${review.authorName}! Our crew at ${tenant.name} loved taking care of you — appreciate the 5-star review and see you next time!`;
  },

  async generateReactivationBlast(tenant: Tenant, seasonTopic: string): Promise<string> {
    const remote = await callServerEndpoint<{ sms: string }>(
      '/api/ai/chat-reply',
      {
        mode: 'reactivation_blast',
        payload: {
          businessName: tenant.name,
          vertical: tenant.vertical,
          seasonTopic,
          bookingUrl: tenant.customValues.booking_url,
        },
      }
    );
    if (remote?.sms) return remote.sms;

    return `Hey! ${tenant.name} here — we opened 4 VIP slots this week for ${seasonTopic} ($40 off for past customers). Reply YES or grab a time at ${tenant.customValues.booking_url}!`;
  },

  async generateBookingConfirmationSms(params: {
    tenant: Tenant;
    customerName: string;
    serviceName: string;
    slotLabel: string;
  }): Promise<string> {
    const remote = await callServerEndpoint<{ sms: string }>(
      '/api/ai/chat-reply',
      {
        mode: 'booking_confirmation_sms',
        payload: {
          businessName: params.tenant.name,
          customerName: params.customerName,
          serviceName: params.serviceName,
          slotLabel: params.slotLabel,
        },
      }
    );
    if (remote?.sms) return remote.sms;

    return `Confirmed! Your ${params.serviceName} with ${params.tenant.name} is locked in for ${params.slotLabel}. We will text you 2 hours before arrival!`;
  },

  async checkLandingAiStatus(): Promise<{
    geminiConfigured: boolean;
    model: string;
  }> {
    if (typeof window === 'undefined') {
      return { geminiConfigured: false, model: 'gemini-2.5-flash' };
    }
    try {
      const res = await fetch('/api/ai/landing-page');
      if (!res.ok) return { geminiConfigured: false, model: 'gemini-2.5-flash' };
      return (await res.json()) as {
        geminiConfigured: boolean;
        model: string;
      };
    } catch {
      return { geminiConfigured: false, model: 'gemini-2.5-flash' };
    }
  },

  async generateLandingPage(params: {
    tenant: Tenant;
    primaryGoal: LandingPageGoal;
    businessNotes?: string;
  }): Promise<
    Pick<
      LandingPageConfig,
      | 'heroBadge'
      | 'headline'
      | 'subheadline'
      | 'primaryCtaLabel'
      | 'secondaryCtaLabel'
      | 'serviceAreaText'
      | 'guaranteeBadge'
      | 'highlights'
      | 'processSteps'
      | 'faqs'
      | 'seoTitle'
      | 'seoDescription'
    > & { aiModelUsed: string }
  > {
    const remote = await callServerEndpoint<
      Pick<
        LandingPageConfig,
        | 'heroBadge'
        | 'headline'
        | 'subheadline'
        | 'primaryCtaLabel'
        | 'secondaryCtaLabel'
        | 'serviceAreaText'
        | 'guaranteeBadge'
        | 'highlights'
        | 'processSteps'
        | 'faqs'
        | 'seoTitle'
        | 'seoDescription'
      >
    >('/api/ai/landing-page', {
      mode: 'full_site',
      businessName: params.tenant.name,
      vertical: params.tenant.vertical,
      city: params.tenant.city,
      brandTone: params.tenant.brandTone,
      services: params.tenant.services.map((s) => ({
        name: s.name,
        priceRange: s.priceRange,
      })),
      primaryGoal: params.primaryGoal,
      businessNotes: params.businessNotes || '',
    });

    if (remote && remote.headline && Array.isArray(remote.highlights)) {
      return { ...remote, aiModelUsed: 'gemini-2.5-flash' };
    }

    await new Promise((r) => setTimeout(r, 350));

    const city = params.tenant.city || 'Your Area';
    const name = params.tenant.name;
    const primarySvc = params.tenant.services[0]?.name || 'Service Package';
    const noteSuffix = params.businessNotes?.trim()
      ? ` ${params.businessNotes.trim().replace(/\.$/, '')}.`
      : '';

    const ctaByGoal: Record<
      LandingPageGoal,
      { primary: string; secondary: string }
    > = {
      instant_quote: {
        primary: 'Get My 30-Second Estimate',
        secondary: 'Book Open Time Slot',
      },
      direct_booking: {
        primary: 'Pick Your Appointment Time',
        secondary: 'Request Custom Estimate',
      },
      missed_call_callback: {
        primary: 'Text Us What You Need',
        secondary: 'View Services & Rates',
      },
    };

    const verticalTemplates: Record<
      BusinessVertical,
      {
        badge: string;
        headline: string;
        subheadline: string;
        guarantee: string;
        highlights: LandingPageConfig['highlights'];
        steps: LandingPageConfig['processSteps'];
        faqs: LandingPageConfig['faqs'];
      }
    > = {
      detailing: {
        badge: `Mobile & Shop Detailing · ${city}`,
        headline: `Showroom Gloss at Your Driveway in ${city}`,
        subheadline: `${name} brings spot-free water, ceramic protection, and interior resets right to your home or office — with upfront package rates and instant text quotes.${noteSuffix}`,
        guarantee: 'Swirl-free wash guarantee · Clear package rates before arrival',
        highlights: [
          {
            id: 'hl-1',
            title: 'Zero-Hassle Driveway Setup',
            detail: 'Self-contained rig with spot-free DI water and onboard power — zero hookups needed.',
          },
          {
            id: 'hl-2',
            title: 'Instant SMS Quote',
            detail: 'Send your vehicle year/model once and receive an exact package breakdown by text.',
          },
          {
            id: 'hl-3',
            title: 'Transparent Package Menu',
            detail: 'Every interior reset, paint gloss, and ceramic tier has clear pricing upfront.',
          },
        ],
        steps: [
          {
            id: 'step-1',
            stepNumber: '01',
            title: 'Select Your Package',
            description: `Pick ${primarySvc} or tell us your vehicle condition in 30 seconds.`,
          },
          {
            id: 'step-2',
            stepNumber: '02',
            title: 'Lock Your Arrival Window',
            description: 'Pick an open day and receive an instant text confirmation.',
          },
          {
            id: 'step-3',
            stepNumber: '03',
            title: 'Walk Out to a Fresh Ride',
            description: 'Final walkthrough on site with easy tap or Text-to-Pay invoice.',
          },
        ],
        faqs: [
          {
            id: 'faq-1',
            question: 'Do you need my water hose or electrical outlet?',
            answer:
              'In most neighborhoods in ' +
              city +
              ', we operate self-contained. If you live in an underground condo stall, text us and we will coordinate the best option.',
          },
          {
            id: 'faq-2',
            question: 'How long does an interior & exterior reset take?',
            answer:
              'Most packages wrap up in 60 to 120 minutes depending on vehicle size and pet hair or stain severity.',
          },
          {
            id: 'faq-3',
            question: 'Can I book recurring maintenance washes?',
            answer:
              'Yes — let us know after your first detail and we can lock in monthly or bi-weekly upkeep.',
          },
        ],
      },
      cleaning: {
        badge: `Trusted Cleaning Crew · ${city}`,
        headline: `Spotless Turnovers & Home Cleans Across ${city}`,
        subheadline: `${name} delivers checklist-verified Airbnb turnovers, deep move-out resets, and recurring home care with instant text quotes and live slot booking.${noteSuffix}`,
        guarantee: 'Photo-verified checklists · On-time crew arrival guarantee',
        highlights: [
          {
            id: 'hl-1',
            title: 'Turnover-Ready Reliability',
            detail: 'Synced arrival windows between guest checkouts so your calendar stays 5-star.',
          },
          {
            id: 'hl-2',
            title: 'Eco-Safe Crew Supplies',
            detail: 'We bring all commercial HEPA vacuums, microfiber kits, and surface-safe cleaners.',
          },
          {
            id: 'hl-3',
            title: '30-Second Instant Estimates',
            detail: 'Share bedrooms, bathrooms, and date to get fast pricing without back-and-forth calls.',
          },
        ],
        steps: [
          {
            id: 'step-1',
            stepNumber: '01',
            title: 'Share Home Size & Date',
            description: 'Pick turnover, deep clean, or maintenance and add property details.',
          },
          {
            id: 'step-2',
            stepNumber: '02',
            title: 'Confirm Crew Window',
            description: 'We text confirmation right away with arrival reminder 2 hours prior.',
          },
          {
            id: 'step-3',
            stepNumber: '03',
            title: 'Checklist Walkthrough',
            description: 'Walk into fresh linens, sanitized kitchens, and gleaming baths.',
          },
        ],
        faqs: [
          {
            id: 'faq-1',
            question: 'Do your cleaners bring equipment and supplies?',
            answer: 'Yes, every crew brings professional vacuums, mops, and non-toxic solutions.',
          },
          {
            id: 'faq-2',
            question: 'Can you handle same-day Airbnb checkout resets?',
            answer:
              'Yes! Request a Same-Day STR Turnover and we prioritize the 11 AM–3 PM guest window.',
          },
          {
            id: 'faq-3',
            question: 'What if I need to reschedule a visit?',
            answer: 'Just reply directly to your confirmation text and we will move your slot cleanly.',
          },
        ],
      },
      plumbing: {
        badge: `Licensed Local Dispatch · ${city}`,
        headline: `Fast Plumbing & Drain Repairs in ${city} — Upfront Rates`,
        subheadline: `Leaks, no hot water, or drain backups? ${name} answers every inquiry by text within seconds and gives clear upfront dispatch windows.${noteSuffix}`,
        guarantee: 'Licensed & insured technicians · Upfront quote before work begins',
        highlights: [
          {
            id: 'hl-1',
            title: 'Zero Voicemail Runaround',
            detail: 'Even if our techs are under a sink, your request triggers an immediate SMS check-in.',
          },
          {
            id: 'hl-2',
            title: 'Flat-Rate Diagnostics',
            detail: 'Know the service range before a wrench turns — zero surprise overtime billing.',
          },
          {
            id: 'hl-3',
            title: 'Same-Day Priority Windows',
            detail: 'Reserve emergency dispatch or routine replacement quotes right from your phone.',
          },
        ],
        steps: [
          {
            id: 'step-1',
            stepNumber: '01',
            title: 'Describe the Issue',
            description: 'Tell us if it is an urgent leak, tank issue, or drain backup.',
          },
          {
            id: 'step-2',
            stepNumber: '02',
            title: 'Get Dispatch Confirmation',
            description: 'Receive immediate SMS confirmation and tech arrival window.',
          },
          {
            id: 'step-3',
            stepNumber: '03',
            title: 'Fixed Cleanly First Visit',
            description: 'Upfront written approval, tidy work area, and simple mobile pay.',
          },
        ],
        faqs: [
          {
            id: 'faq-1',
            question: 'How quickly can someone come out for an active leak?',
            answer:
              'Submit an urgent request above and our dispatch inbox flags your text immediately for same-day priority.',
          },
          {
            id: 'faq-2',
            question: 'Do you quote before starting the repair?',
            answer:
              'Always. After inspecting on site, we review exact parts and labor options before doing the work.',
          },
          {
            id: 'faq-3',
            question: `Which neighborhoods around ${city} do you cover?`,
            answer: `We cover ${city} and all immediate surrounding communities.`,
          },
        ],
      },
      landscaping: {
        badge: `Lawn, Turf & Curb Appeal · ${city}`,
        headline: `Dependable Lawn Care & Yard Cleanups in ${city}`,
        subheadline: `${name} keeps residential yards and commercial grounds crisp with reliable weekly routes, seasonal cleanups, and instant quote turnaround.${noteSuffix}`,
        guarantee: 'Show-up-on-schedule promise · Clean blown-off walkways every visit',
        highlights: [
          {
            id: 'hl-1',
            title: 'Reliable Route Days',
            detail: 'Automated text heads-up before the crew arrives so gates and pets stay ready.',
          },
          {
            id: 'hl-2',
            title: 'Fast Address-Based Quotes',
            detail: 'Drop your street address once to get seasonal cleanup or turf pricing quickly.',
          },
          {
            id: 'hl-3',
            title: 'Sharp Edging & Cleanup',
            detail: 'Every mower pass includes crisp trimming and spotless hardscape blow-off.',
          },
        ],
        steps: [
          {
            id: 'step-1',
            stepNumber: '01',
            title: 'Pick Your Yard Service',
            description: 'Choose cleanup, turf route, or sod refresh and enter your address.',
          },
          {
            id: 'step-2',
            stepNumber: '02',
            title: 'Approve Quote & Day',
            description: 'Review your upfront price range by text and lock in your route.',
          },
          {
            id: 'step-3',
            stepNumber: '03',
            title: 'Enjoy Crisp Curb Appeal',
            description: 'Consistent crews and zero invoicing headaches.',
          },
        ],
        faqs: [
          {
            id: 'faq-1',
            question: 'Do I need to be home when the crew arrives?',
            answer:
              'Not at all — as long as backyard gates are unlocked, we text you when we arrive and finish.',
          },
          {
            id: 'faq-2',
            question: 'Do you haul away leaves and clippings?',
            answer:
              'Yes, full seasonal cleanups include bagging and haul-away options.',
          },
          {
            id: 'faq-3',
            question: 'Can I switch from a one-time cleanup to bi-weekly mowing?',
            answer: 'Yes — just ask in your quote notes and we will include a recurring route rate.',
          },
        ],
      },
      trades: {
        badge: `Trusted Local Crew · ${city}`,
        headline: `Reliable Service & Fast Estimates in ${city}`,
        subheadline: `${name} makes it effortless to request a fast quote, view upfront package ranges, and book an arrival window directly online — no phone tag required.${noteSuffix}`,
        guarantee: 'Upfront written estimates · Fast SMS status updates',
        highlights: [
          {
            id: 'hl-1',
            title: 'Instant SMS Confirmation',
            detail: 'No waiting 3 days for someone to check voicemail — hear back right away.',
          },
          {
            id: 'hl-2',
            title: 'Clear Service Ranges',
            detail: 'See starting prices and service scope before locking in an appointment.',
          },
          {
            id: 'hl-3',
            title: '2-Hour Arrival Reminders',
            detail: 'Automated text updates so you always know when our technician is heading over.',
          },
        ],
        steps: [
          {
            id: 'step-1',
            stepNumber: '01',
            title: 'Choose Service Needed',
            description: `Select ${primarySvc} or describe what you need handled.`,
          },
          {
            id: 'step-2',
            stepNumber: '02',
            title: 'Instant Text Follow-Up',
            description: 'Get scope guidance and confirm your open calendar slot.',
          },
          {
            id: 'step-3',
            stepNumber: '03',
            title: 'Job Done Right',
            description: 'Professional arrival, clear walkthrough, and fast mobile receipt.',
          },
        ],
        faqs: [
          {
            id: 'faq-1',
            question: 'How quickly will I hear back after requesting a quote?',
            answer: 'You receive an instant confirmation text right away, followed by exact scope details.',
          },
          {
            id: 'faq-2',
            question: 'Can I book directly on the calendar without calling?',
            answer: 'Yes — pick any available time slot below and we lock it onto our schedule immediately.',
          },
          {
            id: 'faq-3',
            question: `What areas around ${city} do you service?`,
            answer: `We serve residential and commercial customers across ${city} and surrounding areas.`,
          },
        ],
      },
    };

    const chosen = verticalTemplates[params.tenant.vertical] || verticalTemplates.trades;
    const ctas = ctaByGoal[params.primaryGoal] || ctaByGoal.instant_quote;

    return {
      heroBadge: chosen.badge,
      headline: chosen.headline,
      subheadline: chosen.subheadline,
      primaryCtaLabel: ctas.primary,
      secondaryCtaLabel: ctas.secondary,
      serviceAreaText: `${city} & surrounding communities`,
      guaranteeBadge: chosen.guarantee,
      highlights: chosen.highlights,
      processSteps: chosen.steps,
      faqs: chosen.faqs,
      seoTitle: `${name} | ${chosen.headline}`,
      seoDescription: chosen.subheadline,
      aiModelUsed: 'local-template',
    };
  },

  async rewriteLandingSection(params: {
    tenant: Tenant;
    sectionTitle: string;
    sectionType: string;
    currentBadge?: string;
    currentHeadline?: string;
    currentSubheadline?: string;
    instruction: string;
  }): Promise<{
    badge: string;
    headline: string;
    subheadline: string;
    bullets: string[];
    aiModelUsed: string;
  }> {
    const remote = await callServerEndpoint<{
      badge?: string;
      headline?: string;
      subheadline?: string;
      bullets?: string[];
    }>('/api/ai/landing-page', {
      mode: 'rewrite_section',
      businessName: params.tenant.name,
      vertical: params.tenant.vertical,
      city: params.tenant.city,
      sectionTitle: params.sectionTitle,
      sectionType: params.sectionType,
      currentBadge: params.currentBadge,
      currentHeadline: params.currentHeadline,
      currentSubheadline: params.currentSubheadline,
      instruction: params.instruction,
    });

    if (remote && (remote.headline || remote.subheadline)) {
      return {
        badge: remote.badge || params.currentBadge || '',
        headline: remote.headline || params.currentHeadline || '',
        subheadline: remote.subheadline || params.currentSubheadline || '',
        bullets: Array.isArray(remote.bullets) ? remote.bullets : [],
        aiModelUsed: 'gemini-2.5-flash',
      };
    }

    await new Promise((r) => setTimeout(r, 250));
    const cue = params.instruction.trim() || `Fast ${params.tenant.city} dispatch`;
    return {
      badge: params.currentBadge || `${params.tenant.name} · ${params.tenant.city}`,
      headline: `${params.currentHeadline || params.sectionTitle} — ${cue}`,
      subheadline:
        params.currentSubheadline ||
        `Built for ${params.tenant.city} customers: instant SMS confirmation, transparent pricing, and reliable arrival times.`,
      bullets: [
        `${cue} without phone tag`,
        `Upfront ranges from ${params.tenant.name}`,
        'Instant SMS confirmation sent to your phone',
      ],
      aiModelUsed: 'local-template',
    };
  },

  async generateWorkflowFromPrompt(params: {
    tenant: Tenant;
    prompt: string;
  }): Promise<{
    name: string;
    description: string;
    nodes: WorkflowNode[];
    edges: WorkflowEdge[];
    aiModelUsed: string;
  }> {
    const remote = await callServerEndpoint<{
      name?: string;
      description?: string;
      nodes?: WorkflowNode[];
      edges?: WorkflowEdge[];
    }>('/api/ai/workflow', {
      prompt: params.prompt,
      businessName: params.tenant.name,
      vertical: params.tenant.vertical,
      city: params.tenant.city,
      services: params.tenant.services.map((s) => ({
        name: s.name,
        priceRange: s.priceRange,
      })),
    });

    if (remote && Array.isArray(remote.nodes) && remote.nodes.length > 0) {
      return {
        name: remote.name || 'AI Generated Workflow',
        description: remote.description || params.prompt,
        nodes: remote.nodes,
        edges: Array.isArray(remote.edges) ? remote.edges : [],
        aiModelUsed: 'gemini-2.5-flash',
      };
    }

    await new Promise((r) => setTimeout(r, 320));
    const q = params.prompt.toLowerCase();
    const uid = (p: string) =>
      `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

    let triggerEvent: WorkflowNode['config']['triggerEvent'] = 'missed_call';
    let triggerLabel = 'Missed Call Detected';
    if (q.includes('book') || q.includes('appointment') || q.includes('calendar')) {
      triggerEvent = 'appointment_booked';
      triggerLabel = 'Appointment Booked';
    } else if (q.includes('quote') || q.includes('estimate') || q.includes('form') || q.includes('website')) {
      triggerEvent = 'quote_submitted';
      triggerLabel = 'Quote / Form Submitted';
    } else if (q.includes('tag') || q.includes('past') || q.includes('reactivat')) {
      triggerEvent = 'tag_added';
      triggerLabel = 'Contact Tag Applied';
    }

    const nodes: WorkflowNode[] = [];
    const edges: WorkflowEdge[] = [];
    let cursorX = 50;
    const baseY = 200;

    // Optional note describing prompt
    nodes.push({
      id: uid('note'),
      type: 'note',
      category: 'core',
      label: 'Workflow Goal',
      subtitle: 'Note',
      x: 240,
      y: 44,
      config: { noteText: params.prompt.trim() || `Automated workflow for ${params.tenant.name}` },
    });

    const trigNode: WorkflowNode = {
      id: uid('trig'),
      type: 'trigger',
      category: 'triggers',
      label: triggerLabel,
      subtitle: 'Trigger',
      x: cursorX,
      y: baseY,
      config: { triggerEvent },
    };
    nodes.push(trigNode);
    let prevId = trigNode.id;
    cursorX += 270;

    // Wait / Delay detection
    const waitMatch = q.match(/(\d+)\s*(sec|second|seconds|min|minute|minutes|hour|hours|hr|hrs|day|days)/i);
    if (waitMatch || q.includes('wait') || q.includes('delay') || q.includes('later')) {
      const amt = waitMatch ? Number(waitMatch[1]) : 2;
      const unitRaw = waitMatch ? waitMatch[2].toLowerCase() : 'hours';
      const waitUnit: 'seconds' | 'minutes' | 'hours' | 'days' = unitRaw.startsWith('sec')
        ? 'seconds'
        : unitRaw.startsWith('min')
        ? 'minutes'
        : unitRaw.startsWith('day')
        ? 'days'
        : 'hours';
      const waitNode: WorkflowNode = {
        id: uid('wait'),
        type: 'wait',
        category: 'logic',
        label: `Wait ${amt} ${waitUnit}`,
        subtitle: 'Delay',
        x: cursorX,
        y: baseY,
        config: { waitAmount: amt, waitUnit },
      };
      nodes.push(waitNode);
      edges.push({ id: uid('edge'), sourceId: prevId, targetId: waitNode.id });
      prevId = waitNode.id;
      cursorX += 270;
    }

    // AI classification / draft node
    if (q.includes('ai') || q.includes('classify') || q.includes('urgent') || q.includes('smart') || q.includes('draft')) {
      const aiNode: WorkflowNode = {
        id: uid('ai'),
        type: 'ai_agent',
        category: 'core',
        label: 'AI Triage & Draft',
        subtitle: 'AI Agent',
        x: cursorX,
        y: baseY,
        config: {
          promptOrMessage: `Analyze customer message for ${params.tenant.name}: ${params.prompt}`,
        },
      };
      nodes.push(aiNode);
      edges.push({ id: uid('edge'), sourceId: prevId, targetId: aiNode.id });
      prevId = aiNode.id;
      cursorX += 270;
    }

    // Approval node if requested
    if (q.includes('approv') || q.includes('confirm with me')) {
      const appNode: WorkflowNode = {
        id: uid('app'),
        type: 'approval',
        category: 'logic',
        label: 'Owner Approval',
        subtitle: 'Approval',
        x: cursorX,
        y: baseY,
        config: { promptOrMessage: 'Approve before sending customer message.' },
      };
      nodes.push(appNode);
      edges.push({ id: uid('edge'), sourceId: prevId, targetId: appNode.id });
      prevId = appNode.id;
      cursorX += 270;
    }

    // Conditional branching vs linear actions
    if (q.includes('if ') || q.includes('branch') || q.includes('urgent') || q.includes('otherwise') || q.includes('else')) {
      const branches = q.includes('urgent')
        ? ['Urgent', 'Standard Quote', 'Else']
        : ['Qualified', 'No Reply Yet'];
      const ifNode: WorkflowNode = {
        id: uid('if'),
        type: 'if_else',
        category: 'logic',
        label: 'If / Else Route',
        subtitle: 'Condition',
        x: cursorX,
        y: baseY - 20,
        config: { branches },
      };
      nodes.push(ifNode);
      edges.push({ id: uid('edge'), sourceId: prevId, targetId: ifNode.id });

      const branchX = cursorX + 300;
      const b1Node: WorkflowNode = {
        id: uid('act1'),
        type: 'create_task',
        category: 'actions',
        label: q.includes('urgent') ? 'Priority Owner Task' : 'Create Follow-Up Task',
        subtitle: 'Owner Task',
        x: branchX,
        y: 100,
        config: { taskTitle: `Handle ${branches[0]} request from workflow` },
      };
      const b2Node: WorkflowNode = {
        id: uid('act2'),
        type: 'send_sms',
        category: 'actions',
        label: q.includes('review') ? 'Request 5-Star Review' : 'Send SMS + Booking Link',
        subtitle: 'SMS Action',
        x: branchX,
        y: 230,
        config: {
          promptOrMessage: q.includes('review')
            ? 'Thanks for choosing {{business_name}}! Tap here to leave a quick 5-star review: {{review_link}}'
            : 'Hey from {{business_name}}! Grab an open window anytime right here: {{booking_url}}',
        },
      };
      nodes.push(b1Node, b2Node);
      edges.push({
        id: uid('edge'),
        sourceId: ifNode.id,
        sourceBranch: branches[0],
        targetId: b1Node.id,
      });
      edges.push({
        id: uid('edge'),
        sourceId: ifNode.id,
        sourceBranch: branches[1],
        targetId: b2Node.id,
      });

      if (branches[2]) {
        const b3Node: WorkflowNode = {
          id: uid('act3'),
          type: 'assign_tag',
          category: 'actions',
          label: 'Assign Follow-Up Tag',
          subtitle: 'Tag Data',
          x: branchX,
          y: 350,
          config: { tagName: 'Automated Follow-Up' },
        };
        nodes.push(b3Node);
        edges.push({
          id: uid('edge'),
          sourceId: ifNode.id,
          sourceBranch: branches[2],
          targetId: b3Node.id,
        });
      }
    } else {
      if (q.includes('tag')) {
        const tagNode: WorkflowNode = {
          id: uid('tag'),
          type: 'assign_tag',
          category: 'actions',
          label: 'Assign Contact Tag',
          subtitle: 'Tag Data',
          x: cursorX,
          y: baseY,
          config: { tagName: 'Workflow Active' },
        };
        nodes.push(tagNode);
        edges.push({ id: uid('edge'), sourceId: prevId, targetId: tagNode.id });
        prevId = tagNode.id;
        cursorX += 270;
      }

      if (q.includes('email') || q.includes('gmail')) {
        const mailNode: WorkflowNode = {
          id: uid('mail'),
          type: 'send_email',
          category: 'actions',
          label: 'Send Gmail Message',
          subtitle: 'Email Action',
          x: cursorX,
          y: baseY,
          config: {
            subject: 'Quick update from {{business_name}}',
            promptOrMessage:
              'Hi there! Thanks for reaching out to {{business_name}}. Book your time slot here: {{booking_url}}',
          },
        };
        nodes.push(mailNode);
        edges.push({ id: uid('edge'), sourceId: prevId, targetId: mailNode.id });
        prevId = mailNode.id;
        cursorX += 270;
      }

      const smsNode: WorkflowNode = {
        id: uid('sms'),
        type: 'send_sms',
        category: 'actions',
        label: q.includes('review') ? 'Request 5-Star Review' : 'Send SMS Reply',
        subtitle: 'SMS Action',
        x: cursorX,
        y: baseY,
        config: {
          promptOrMessage: q.includes('review')
            ? 'Thanks for choosing {{business_name}}! A 5-star review helps a lot: {{review_link}}'
            : 'Hey from {{business_name}}! Here is our quick booking link: {{booking_url}}',
        },
      };
      nodes.push(smsNode);
      edges.push({ id: uid('edge'), sourceId: prevId, targetId: smsNode.id });
    }

    const titleWords = params.prompt.trim().split(/\s+/).slice(0, 5).join(' ');
    return {
      name: titleWords ? `${titleWords}...` : 'Custom Automation Workflow',
      description: params.prompt.trim(),
      nodes,
      edges,
      aiModelUsed: 'local-parser',
    };
  },

  async generateSocialPost(params: {
    topic: string;
    platforms: SocialPlatform[];
    tone: string;
    goal: string;
    brandName: string;
    city?: string;
    isHQ?: boolean;
    proofStats?: {
      gainedRevenue?: number;
      missedCallsCaught?: number;
      vertical?: string;
    };
  }): Promise<GeneratedSocialDraft> {
    const remote = await callServerEndpoint<GeneratedSocialDraft>(
      '/api/ai/social',
      params
    );
    if (remote && remote.caption) {
      return {
        ...remote,
        hashtags: Array.isArray(remote.hashtags) ? remote.hashtags : [],
        aiModelUsed: 'gemini-2.5-flash',
      };
    }

    await new Promise((r) => setTimeout(r, 320));

    const cleanTopic = params.topic.trim() || 'Never missing a customer call on the job';
    const isShortChar = params.platforms.includes('x');
    const isProof = Boolean(params.proofStats?.gainedRevenue);
    const cta = params.isHQ ? 'Book a 10-min walkthrough' : 'Grab an instant quote';

    let caption = '';
    if (isProof && params.proofStats) {
      caption = isShortChar
        ? `A local ${params.proofStats.vertical || 'service'} crew rescued $${params.proofStats.gainedRevenue?.toLocaleString()} this month just by texting missed calls back in 4 seconds. Your phone is your biggest revenue leak. ${cta}.`
        : `Most service pros don't have a job-demand problem — they have a missed-call leak.\n\nOne ${
            params.proofStats.vertical || 'local service'
          } operator caught ${
            params.proofStats.missedCallsCaught || 18
          } missed calls and added $${params.proofStats.gainedRevenue?.toLocaleString()} in Booked Jobs this month with zero extra admin work.\n\nWhen your hands are full on a job, Pocket Desk texts back in seconds and puts them straight on your calendar.\n\nWant to see your business loaded into it in 10 seconds? ${cta} via link in bio.`;
    } else if (params.tone.toLowerCase().includes('before')) {
      caption = isShortChar
        ? `${cleanTopic} — fast response + clean craft wins local jobs every time. ${cta} today.`
        : `Real local craft + zero missed calls = booked out weeks ahead.\n\nTopic spotlight: ${cleanTopic}\n\nCustomers usually call 2 or 3 businesses in a row. The first one to reply cleanly via text wins the job 80% of the time.\n\nTap our link to ${cta.toLowerCase()}.`;
    } else if (params.isHQ) {
      caption = isShortChar
        ? `${cleanTopic}. Local trades don't want 47 CRM tabs — they want missed calls texted back in 4 seconds & jobs booked. ${cta}.`
        : `${cleanTopic}\n\nLocal detailers, cleaners, plumbers, and landscapers lose $1,000s every month while their hands are full on-site.\n\nWe built Pocket Desk so every missed call gets a custom text-back in under 5 seconds, qualifies the job, and books it directly on the calendar — zero homework setup.\n\nGoal: ${params.goal}. Drop "DEMO" or tap the link to ${cta.toLowerCase()}.`;
    } else {
      caption = `${cleanTopic}\n\nServing ${
        params.city || 'our local area'
      } with fast estimates, reliable arrival windows, and 5-star service at ${
        params.brandName
      }.\n\nTap our link to ${cta.toLowerCase()} in under 60 seconds.`;
    }

    const hashtags = params.isHQ
      ? ['#PocketDesk', '#LocalTrades', '#ServiceBusiness', '#MissedCallTextBack', '#HomeServices']
      : ['#LocalService', '#FiveStarService', `#${(params.city || 'Local').replace(/\s+/g, '')}`, '#BookedJobs'];

    return {
      title: cleanTopic.split(/\s+/).slice(0, 5).join(' '),
      caption,
      hashtags,
      shotIdea: params.platforms.includes('tiktok') || params.platforms.includes('youtube_shorts')
        ? '18-sec vertical clip: film a busy on-site job moment with text overlay showing a missed call turning into a booked calendar slot in 4 seconds.'
        : 'Clean before/after photo or dark-mode phone screen capture showing the instant SMS reply and confirmed booking.',
      bestPostingWindow: params.platforms.includes('linkedin')
        ? 'Tue / Thu · 8:45 AM local'
        : 'Tue / Thu · 11:30 AM local',
      ctaLabel: cta,
      aiModelUsed: 'local-fallback',
    };
  },

  async generatePhotoQuote(params: {
    imageBase64: string;
    mimeType?: string;
    notes?: string;
    tenant: Tenant;
  }): Promise<PhotoQuoteResult> {
    if (typeof window !== 'undefined') {
      try {
        const res = await fetch('/api/ai/photo-quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: params.imageBase64,
            mimeType: params.mimeType,
            notes: params.notes,
            businessName: params.tenant.name,
            vertical: params.tenant.vertical,
            services: params.tenant.services.map((s) => ({
              name: s.name,
              priceRange: s.priceRange,
              defaultPrice: s.defaultPrice,
            })),
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            fallback?: boolean;
            data?: PhotoQuoteResult;
          };
          if (json.data) {
            return { ...json.data, isFallback: Boolean(json.fallback) };
          }
        }
      } catch {
        // Fall through to deterministic quote
      }
    }

    const firstSvc = params.tenant.services[0];
    const secondSvc = params.tenant.services[1];
    const lowEstimate = Math.max(75, Math.round((firstSvc?.defaultPrice || 240) * 0.9));
    const highEstimate = Math.max(
      lowEstimate + 60,
      Math.round((secondSvc?.defaultPrice || (firstSvc?.defaultPrice || 240) * 1.45) * 1.05)
    );
    return {
      detectedScope: `Standard ${params.tenant.vertical} job scope from attached photo${
        params.notes?.trim() ? ` (${params.notes.trim()})` : ''
      }`,
      suggestedTier: secondSvc ? 'Better' : 'Good',
      lowEstimate,
      highEstimate,
      clarifyingQuestions: [
        'Any heavy buildup, stains, or access issues not visible in the photo?',
        'Preferred day/window for our crew to arrive?',
      ],
      draftSms: `Thanks for the photo! Based on what we see, ballpark pricing from ${params.tenant.name} is $${lowEstimate}–$${highEstimate}. Want us to send the official quote link?`,
      isFallback: true,
    };
  },

  async parseVoiceAction(params: {
    transcript: string;
    tenant: Tenant;
    contactName?: string;
  }): Promise<VoiceActionResult> {
    const remote = await callServerEndpoint<VoiceActionResult>(
      '/api/ai/chat-reply',
      {
        mode: 'voice_action',
        payload: {
          transcript: params.transcript,
          businessName: params.tenant.name,
          contactName: params.contactName || 'Customer',
        },
      }
    );
    if (remote?.draft) return remote;

    const text = params.transcript.trim();
    const firstName = (params.contactName || 'there').split(' ')[0];
    const etaMatch = text.match(/(\d{1,3})\s*(?:min|minute|mins|minutes)/i);
    const priceMatch = text.match(/\$\s*(\d{2,5})/);

    if (etaMatch) {
      const mins = Number(etaMatch[1]);
      return {
        draft: `Hey ${firstName}! Our crew from ${params.tenant.name} is on the way — ETA about ${mins} minutes.`,
        suggestedAction: {
          type: 'set_eta',
          label: `Set ETA ${mins}m`,
          value: mins,
        },
        isFallback: true,
      };
    }

    if (priceMatch) {
      const amount = Number(priceMatch[1]);
      return {
        draft: `Hey ${firstName}! Here is the $${amount.toLocaleString()} estimate we discussed from ${params.tenant.name}. Reply to confirm or tap the link to approve!`,
        suggestedAction: {
          type: 'attach_estimate',
          label: `Attach $${amount.toLocaleString()} Estimate`,
          value: amount,
        },
        isFallback: true,
      };
    }

    return {
      draft: `Hey ${firstName}, ${text.replace(/^tell\s+\w+\s*/i, '')}`,
      suggestedAction: { type: 'none' },
      isFallback: true,
    };
  },

  async translateMessage(params: {
    text: string;
    targetLanguage?: string;
  }): Promise<{ translatedText: string; originalLanguage: string }> {
    const targetLanguage = params.targetLanguage || 'English';
    const remote = await callServerEndpoint<{
      translatedText: string;
      originalLanguage: string;
    }>('/api/ai/chat-reply', {
      mode: 'translate',
      payload: {
        text: params.text,
        targetLanguage,
      },
    });
    if (remote?.translatedText) return remote;

    // Deterministic offline fallback indicator when GEMINI_API_KEY is absent
    return {
      translatedText: `[${targetLanguage} translation requires GEMINI_API_KEY] ${params.text}`,
      originalLanguage: 'Auto-detected',
    };
  },

  async summarizeThread(params: {
    tenant: Tenant;
    conversation: Conversation;
    messages: Message[];
  }): Promise<ThreadAiBrief> {
    const isHQ = params.tenant.id === 'hq';
    const remote = await callServerEndpoint<{
      summary: string;
      sentiment: ConversationSentiment;
      nextBestActionLabel: string;
      nextBestActionType: ThreadAiBrief['nextBestActionType'];
      suggestedDraft?: string;
    }>('/api/ai/chat-reply', {
      mode: 'summarize_thread',
      payload: {
        businessName: params.tenant.name,
        isHQ,
        contactName: params.conversation.contactName,
        requestedService: params.conversation.requestedService,
        estimatedValue: params.conversation.estimatedValue,
        status: params.conversation.status,
        channel: params.conversation.channel,
        recentMessages: params.messages.slice(-8).map((m) => ({
          sender: m.sender,
          systemType: m.systemType,
          body: m.body,
          timestamp: m.timestamp,
        })),
      },
    });
    if (remote?.summary && remote?.nextBestActionLabel) {
      return {
        ...remote,
        generatedAt: new Date().toISOString(),
        isFallback: false,
      };
    }

    // Deterministic local fallback summary
    const conv = params.conversation;
    const msgs = params.messages;
    const lastInbound = [...msgs].reverse().find((m) => m.sender === 'inbound');
    const lastCall = [...msgs]
      .reverse()
      .find((m) => m.systemType === 'call_logged' || m.systemType === 'missed_call');
    const allText = msgs.map((m) => m.body.toLowerCase()).join(' ');
    const firstName = conv.contactName.split(' ')[0] || 'there';
    const isRawPhone = /^[\d\s()+-]{7,}$/.test(conv.contactName.trim());
    const greetName = isRawPhone ? 'there' : firstName;

    let sentiment: ConversationSentiment = 'Warm';
    if (/asap|today|urgent|leak|emergency|now|broken/.test(allText)) {
      sentiment = 'Urgent';
    } else if (/price|cost|how much|cheap|budget|quote|discount/.test(allText)) {
      sentiment = 'Price Sensitive';
    } else if (/book|schedule|tomorrow|available|ready|slot|confirm|yes/.test(allText)) {
      sentiment = 'Ready to Book';
    } else if (msgs.length <= 1 || (!lastInbound && lastCall)) {
      sentiment = 'Cold';
    }

    let summary = '';
    if (msgs.length === 0) {
      summary = `Fresh ${conv.channel} thread for ${conv.requestedService} ($${conv.estimatedValue.toLocaleString()} est. value). No messages logged yet.`;
    } else if (lastInbound) {
      summary = `${isRawPhone ? conv.contactPhone : conv.contactName} last wrote: "${lastInbound.body.slice(
        0,
        95
      )}${lastInbound.body.length > 95 ? '…' : ''}" — $${conv.estimatedValue.toLocaleString()} ${conv.requestedService}.`;
    } else if (lastCall) {
      summary = `${lastCall.body.slice(0, 110)}${
        lastCall.body.length > 110 ? '…' : ''
      } No reply yet — est. value $${conv.estimatedValue.toLocaleString()}.`;
    } else {
      summary = `${msgs.length} message${
        msgs.length === 1 ? '' : 's'
      } on ${conv.channel} for ${conv.requestedService} ($${conv.estimatedValue.toLocaleString()} est. value).`;
    }

    let nextBestActionLabel = 'Send 2-sentence follow-up';
    let nextBestActionType: ThreadAiBrief['nextBestActionType'] = 'prefill_followup';
    let suggestedDraft = `Hey ${greetName}! Just checking back on ${conv.requestedService} from ${params.tenant.name} — want me to hold a spot or text over pricing?`;

    if (conv.status === 'booked') {
      nextBestActionLabel = 'Send Job Portal Link';
      nextBestActionType = 'send_portal';
      suggestedDraft = `Hey ${greetName}! Everything is confirmed for ${conv.requestedService}. Reach out right here anytime if you need to adjust details!`;
    } else if (sentiment === 'Ready to Book') {
      nextBestActionLabel = 'Offer Tomorrow 10 AM Slot';
      nextBestActionType = 'offer_slot';
      suggestedDraft = `Hey ${greetName}! We can get ${conv.requestedService} locked in — does tomorrow at 10:00 AM work? Or grab any open window: ${params.tenant.customValues.booking_url || ''}`;
    } else if (sentiment === 'Price Sensitive' || conv.status === 'estimate_sent') {
      nextBestActionLabel = `Drop $${conv.estimatedValue} Deposit Link`;
      nextBestActionType = 'drop_deposit';
      suggestedDraft = `Hey ${greetName}! Happy to lock in ${conv.requestedService} at $${conv.estimatedValue.toLocaleString()}. Want me to text the approval & deposit link?`;
    } else if (isHQ && !conv.prospectAudit?.promotedTenantId) {
      nextBestActionLabel = 'Send 2-sentence follow-up';
      nextBestActionType = 'prefill_followup';
      suggestedDraft = `Hey ${greetName}! Built a quick Pocket Desk preview showing how fast missed calls turn into booked jobs — want me to text your live link?`;
    }

    return {
      summary,
      sentiment,
      nextBestActionLabel,
      nextBestActionType,
      suggestedDraft,
      generatedAt: new Date().toISOString(),
      isFallback: true,
    };
  },

  async extractContactFacts(params: {
    conversation: Conversation;
    messages: Message[];
  }): Promise<ContactFact[]> {
    const remote = await callServerEndpoint<{
      facts: { label: string; value: string }[];
    }>('/api/ai/chat-reply', {
      mode: 'extract_facts',
      payload: {
        contactName: params.conversation.contactName,
        requestedService: params.conversation.requestedService,
        estimatedValue: params.conversation.estimatedValue,
        messages: params.messages.slice(-12).map((m) => ({
          sender: m.sender,
          body: m.body,
        })),
      },
    });
    if (remote?.facts && Array.isArray(remote.facts) && remote.facts.length > 0) {
      return remote.facts.slice(0, 6).map((f, idx) => ({
        id: `fact-ai-${idx}-${f.label.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        label: f.label,
        value: f.value,
      }));
    }

    // Deterministic extraction from thread text
    const facts: ContactFact[] = [];
    const joined = params.messages.map((m) => m.body).join('\n');

    if (params.conversation.requestedService) {
      facts.push({
        id: 'fact-service',
        label: 'Service Needed',
        value: params.conversation.requestedService,
      });
    }
    if (params.conversation.estimatedValue > 0) {
      facts.push({
        id: 'fact-budget',
        label: 'Est. Value',
        value: `$${params.conversation.estimatedValue.toLocaleString()}`,
      });
    }
    const vehicleMatch = joined.match(
      /\b(20\d{2}\s+[A-Z][a-z]+(?:\s+[A-Za-z0-9-]+)?|[A-Z]-150|SUV|truck|sedan|van|BMW|Audi|Toyota|Honda|Ford|Tesla)\b/i
    );
    if (vehicleMatch) {
      facts.push({
        id: 'fact-vehicle',
        label: 'Vehicle / Asset',
        value: vehicleMatch[0],
      });
    }
    const timeMatch = joined.match(
      /\b(today|tomorrow|this week|next week|weekend|morning|afternoon|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i
    );
    if (timeMatch) {
      facts.push({
        id: 'fact-time',
        label: 'Preferred Time',
        value: timeMatch[0].charAt(0).toUpperCase() + timeMatch[0].slice(1),
      });
    }
    const postalMatch = joined.match(/\b([A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d|\d{5})\b/);
    if (postalMatch) {
      facts.push({
        id: 'fact-postal',
        label: 'Postal / Area',
        value: postalMatch[0].toUpperCase(),
      });
    } else if (params.conversation.prospectAudit?.city) {
      facts.push({
        id: 'fact-city',
        label: 'City / Area',
        value: params.conversation.prospectAudit.city,
      });
    }
    return facts;
  },

  async rewriteDraft(params: {
    text: string;
    tone: 'shorter' | 'friendlier' | 'urgent' | 'grammar';
    channel: 'SMS' | 'Email' | 'Internal Note';
  }): Promise<string> {
    const clean = params.text.trim();
    if (!clean) return '';

    const remote = await callServerEndpoint<{ draft: string }>(
      '/api/ai/chat-reply',
      {
        mode: 'rewrite_draft',
        payload: {
          text: clean,
          tone: params.tone,
          channel: params.channel,
        },
      }
    );
    if (remote?.draft) return remote.draft;

    // Deterministic local tone rewrite fallback
    if (params.tone === 'shorter') {
      const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean;
      return firstSentence.length > 130
        ? `${firstSentence.slice(0, 127).trim()}…`
        : firstSentence;
    }
    if (params.tone === 'friendlier') {
      const base = clean.replace(/[.!]*$/, '');
      return `Hey there! ${base.replace(/^(hi|hey|hello)[,!\s]*/i, '')} — happy to help whenever works best for you 😊`;
    }
    if (params.tone === 'urgent') {
      const base = clean.replace(/[.!]*$/, '');
      return `${base}. We have one opening left this week — reply YES to grab it before it fills up!`;
    }
    // grammar cleanup
    const trimmed = clean
      .replace(/\s+/g, ' ')
      .replace(/\bi\b/g, 'I')
      .replace(/\bim\b/gi, "I'm")
      .replace(/\bdont\b/gi, "don't")
      .replace(/\bcant\b/gi, "can't")
      .replace(/\bwont\b/gi, "won't");
    const cap = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    return /[.!?]$/.test(cap) ? cap : `${cap}.`;
  },
};
