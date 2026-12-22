import {
  Tenant,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeCategory,
  WorkflowNodeType,
} from '@/types/pocketdesk';

export interface WorkflowTemplateDef {
  id: string;
  name: string;
  category: 'Rescue' | 'Follow-Up' | 'Booking & Reviews' | 'Reactivation' | 'Agency HQ';
  description: string;
  hqOnly?: boolean;
  build: (tenant: Pick<Tenant, 'id' | 'name' | 'city' | 'vertical' | 'services'>) => {
    nodes: WorkflowNode[];
    edges: WorkflowEdge[];
  };
}

export function createWorkflowNode(
  type: WorkflowNodeType,
  tenant: Pick<Tenant, 'name' | 'city' | 'services'>,
  x: number,
  y: number
): WorkflowNode {
  const id = `node-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const businessName = tenant.name || 'Your Business';
  const firstSvc = tenant.services[0]?.name || 'Service Estimate';

  const defs: Record<
    WorkflowNodeType,
    Omit<WorkflowNode, 'id' | 'x' | 'y'>
  > = {
    trigger: {
      type: 'trigger',
      category: 'triggers',
      label: 'Missed Call Trigger',
      subtitle: 'Trigger',
      config: { triggerEvent: 'missed_call' },
    },
    ai_agent: {
      type: 'ai_agent',
      category: 'core',
      label: 'AI Assistant',
      subtitle: 'AI Agent',
      config: {
        promptOrMessage: `Classify if the customer needs urgent dispatch or a standard ${firstSvc} quote, then draft a friendly reply for ${businessName}.`,
      },
    },
    end: {
      type: 'end',
      category: 'core',
      label: 'End Workflow',
      subtitle: 'End',
      config: {},
    },
    note: {
      type: 'note',
      category: 'core',
      label: 'Canvas Note',
      subtitle: 'Note',
      config: {
        noteText: 'Document how this branch handles local customer replies.',
      },
    },
    if_else: {
      type: 'if_else',
      category: 'logic',
      label: 'If / Else',
      subtitle: 'Condition',
      config: {
        branches: ['Urgent Job', 'Quote Request', 'Else'],
      },
    },
    wait: {
      type: 'wait',
      category: 'logic',
      label: 'Wait / Delay',
      subtitle: 'Timing',
      config: { waitAmount: 48, waitUnit: 'hours' },
    },
    approval: {
      type: 'approval',
      category: 'logic',
      label: 'Owner Approval',
      subtitle: 'Approval',
      config: {
        promptOrMessage: 'Pause and ping owner before blasting batch offer.',
      },
    },
    send_sms: {
      type: 'send_sms',
      category: 'actions',
      label: 'Send SMS',
      subtitle: 'SMS Action',
      config: {
        promptOrMessage: `Hey! Sorry we missed you at {{business_name}} — grab an open slot here: {{booking_url}}`,
      },
    },
    send_email: {
      type: 'send_email',
      category: 'actions',
      label: 'Send Gmail',
      subtitle: 'Email Action',
      config: {
        subject: `Your Estimate from {{business_name}}`,
        promptOrMessage: `Hi there,\n\nThanks for reaching out to {{business_name}}! Pick an open arrival window anytime here: {{booking_url}}`,
      },
    },
    assign_tag: {
      type: 'assign_tag',
      category: 'actions',
      label: 'Assign Contact Tag',
      subtitle: 'Tag Data',
      config: { tagName: 'Followed Up' },
    },
    create_task: {
      type: 'create_task',
      category: 'actions',
      label: 'Create Owner Task',
      subtitle: 'Task',
      config: { taskTitle: `Follow up with customer (${firstSvc})` },
    },
    webhook: {
      type: 'webhook',
      category: 'actions',
      label: 'Webhook / API',
      subtitle: 'HTTP POST',
      config: { webhookUrl: 'https://api.example.com/hook' },
    },
  };

  return {
    id,
    x,
    y,
    ...defs[type],
  };
}

export const WORKFLOW_PALETTE: {
  category: WorkflowNodeCategory;
  heading: string;
  items: { type: WorkflowNodeType; label: string }[];
}[] = [
  {
    category: 'triggers',
    heading: 'Triggers',
    items: [{ type: 'trigger', label: 'Start Trigger' }],
  },
  {
    category: 'core',
    heading: 'Core & AI',
    items: [
      { type: 'ai_agent', label: 'AI Agent' },
      { type: 'note', label: 'Sticky Note' },
      { type: 'end', label: 'End' },
    ],
  },
  {
    category: 'logic',
    heading: 'Logic & Timing',
    items: [
      { type: 'if_else', label: 'If / Else' },
      { type: 'wait', label: 'Wait / Delay' },
      { type: 'approval', label: 'Owner Approval' },
    ],
  },
  {
    category: 'actions',
    heading: 'Actions & Data',
    items: [
      { type: 'send_sms', label: 'Send SMS' },
      { type: 'send_email', label: 'Send Gmail' },
      { type: 'assign_tag', label: 'Assign Tag' },
      { type: 'create_task', label: 'Create Task' },
      { type: 'webhook', label: 'Webhook' },
    ],
  },
];

export const WORKFLOW_TEMPLATES: WorkflowTemplateDef[] = [
  {
    id: 'tpl-missed-call-rescue',
    name: 'Missed-Call 30s Job Rescue',
    category: 'Rescue',
    description:
      'Auto-texts missed callers in 4s, classifies urgent vs quote requests with AI, and routes to SMS booking or owner alert.',
    build: (tenant) => {
      const b = tenant.name || 'Your Business';
      const nodes: WorkflowNode[] = [
        {
          id: 'n-note-1',
          type: 'note',
          category: 'core',
          label: 'Sticky Note',
          subtitle: 'Note',
          x: 240,
          y: 44,
          config: {
            noteText: `Texts missed callers back in <5s so ${b} never loses a job to voicemail.`,
          },
        },
        {
          id: 'n-note-2',
          type: 'note',
          category: 'core',
          label: 'Sticky Note',
          subtitle: 'Note',
          x: 680,
          y: 44,
          config: {
            noteText: 'Route urgent jobs straight to an owner task while standard quotes get instant booking links.',
          },
        },
        {
          id: 'n-trig',
          type: 'trigger',
          category: 'triggers',
          label: 'Missed Call Detected',
          subtitle: 'Trigger',
          x: 40,
          y: 220,
          config: { triggerEvent: 'missed_call' },
        },
        {
          id: 'n-ai',
          type: 'ai_agent',
          category: 'core',
          label: 'Classify Job Request',
          subtitle: 'AI Agent',
          x: 310,
          y: 220,
          config: {
            promptOrMessage: `Read caller reply and classify whether it is Urgent Today, a Standard Estimate, or Question for ${b}.`,
          },
        },
        {
          id: 'n-if',
          type: 'if_else',
          category: 'logic',
          label: 'If / Else Triage',
          subtitle: 'If',
          x: 590,
          y: 190,
          config: { branches: ['Urgent Today', 'Standard Quote', 'Else'] },
        },
        {
          id: 'n-task',
          type: 'create_task',
          category: 'actions',
          label: 'Call Back Immediately',
          subtitle: 'Owner Task',
          x: 900,
          y: 110,
          config: { taskTitle: 'Urgent missed caller — call back ASAP' },
        },
        {
          id: 'n-sms',
          type: 'send_sms',
          category: 'actions',
          label: 'Send Estimate & Link',
          subtitle: 'SMS Action',
          x: 900,
          y: 230,
          config: {
            promptOrMessage: `Hey! At {{business_name}} our rates start transparently — grab an open slot anytime here: {{booking_url}}`,
          },
        },
        {
          id: 'n-tag',
          type: 'assign_tag',
          category: 'actions',
          label: 'Tag Missed Caller',
          subtitle: 'Tag Data',
          x: 900,
          y: 350,
          config: { tagName: 'Missed Call Auto-Replied' },
        },
      ];
      const edges: WorkflowEdge[] = [
        { id: 'e-1', sourceId: 'n-trig', targetId: 'n-ai' },
        { id: 'e-2', sourceId: 'n-ai', targetId: 'n-if' },
        {
          id: 'e-3',
          sourceId: 'n-if',
          sourceBranch: 'Urgent Today',
          targetId: 'n-task',
        },
        {
          id: 'e-4',
          sourceId: 'n-if',
          sourceBranch: 'Standard Quote',
          targetId: 'n-sms',
        },
        {
          id: 'e-5',
          sourceId: 'n-if',
          sourceBranch: 'Else',
          targetId: 'n-tag',
        },
      ];
      return { nodes, edges };
    },
  },
  {
    id: 'tpl-quote-followup-48h',
    name: '48-Hour Unanswered Quote Chase',
    category: 'Follow-Up',
    description:
      'Waits 48 hours after an estimate is sent, checks if the customer booked, and sends a warm SMS check-in if not.',
    build: () => {
      const nodes: WorkflowNode[] = [
        {
          id: 'n-trig',
          type: 'trigger',
          category: 'triggers',
          label: 'Estimate / Quote Sent',
          subtitle: 'Trigger',
          x: 50,
          y: 210,
          config: { triggerEvent: 'quote_submitted' },
        },
        {
          id: 'n-wait',
          type: 'wait',
          category: 'logic',
          label: 'Wait 48 Hours',
          subtitle: 'Delay',
          x: 320,
          y: 210,
          config: { waitAmount: 48, waitUnit: 'hours' },
        },
        {
          id: 'n-if',
          type: 'if_else',
          category: 'logic',
          label: 'Booked Yet?',
          subtitle: 'If',
          x: 590,
          y: 190,
          config: { branches: ['Booked Job', 'Not Booked'] },
        },
        {
          id: 'n-end',
          type: 'end',
          category: 'core',
          label: 'Done (Booked)',
          subtitle: 'End',
          x: 880,
          y: 120,
          config: {},
        },
        {
          id: 'n-sms',
          type: 'send_sms',
          category: 'actions',
          label: '48h Friendly Check-In',
          subtitle: 'SMS Action',
          x: 880,
          y: 260,
          config: {
            promptOrMessage: `Hey! Just checking in from {{business_name}} — still looking to get this done this week? Grab an open time here: {{booking_url}}`,
          },
        },
      ];
      const edges: WorkflowEdge[] = [
        { id: 'e-1', sourceId: 'n-trig', targetId: 'n-wait' },
        { id: 'e-2', sourceId: 'n-wait', targetId: 'n-if' },
        {
          id: 'e-3',
          sourceId: 'n-if',
          sourceBranch: 'Booked Job',
          targetId: 'n-end',
        },
        {
          id: 'e-4',
          sourceId: 'n-if',
          sourceBranch: 'Not Booked',
          targetId: 'n-sms',
        },
      ];
      return { nodes, edges };
    },
  },
  {
    id: 'tpl-reminder-and-review',
    name: '2h Arrival Reminder + 5-Star Review',
    category: 'Booking & Reviews',
    description:
      'Sends a 2-hour arrival reminder text before every booked job, then asks for a 5-star Google review after completion.',
    build: () => {
      const nodes: WorkflowNode[] = [
        {
          id: 'n-trig',
          type: 'trigger',
          category: 'triggers',
          label: 'Job Booked on Calendar',
          subtitle: 'Trigger',
          x: 40,
          y: 200,
          config: { triggerEvent: 'appointment_booked' },
        },
        {
          id: 'n-rem',
          type: 'send_sms',
          category: 'actions',
          label: 'Send 2h Arrival Text',
          subtitle: 'SMS Action',
          x: 320,
          y: 200,
          config: {
            promptOrMessage: `Hey! Quick heads up from {{business_name}} — our crew is scheduled to arrive in about 2 hours. Reply here if anything changed!`,
          },
        },
        {
          id: 'n-wait',
          type: 'wait',
          category: 'logic',
          label: 'Wait Post-Job (4h)',
          subtitle: 'Delay',
          x: 600,
          y: 200,
          config: { waitAmount: 4, waitUnit: 'hours' },
        },
        {
          id: 'n-rev',
          type: 'send_sms',
          category: 'actions',
          label: 'Ask for 5-Star Review',
          subtitle: 'SMS Action',
          x: 880,
          y: 200,
          config: {
            promptOrMessage: `Thanks for choosing {{business_name}}! If we took great care of you today, a quick 5-star review helps a ton: {{review_link}}`,
          },
        },
      ];
      const edges: WorkflowEdge[] = [
        { id: 'e-1', sourceId: 'n-trig', targetId: 'n-rem' },
        { id: 'e-2', sourceId: 'n-rem', targetId: 'n-wait' },
        { id: 'e-3', sourceId: 'n-wait', targetId: 'n-rev' },
      ];
      return { nodes, edges };
    },
  },
  {
    id: 'tpl-website-quote-intake',
    name: 'Service Website Instant Quote Routing',
    category: 'Booking & Reviews',
    description:
      'Turns website & Quick Quote submissions into tagged contacts, AI-drafted SMS confirmations, and Gmail summaries.',
    build: () => {
      const nodes: WorkflowNode[] = [
        {
          id: 'n-trig',
          type: 'trigger',
          category: 'triggers',
          label: 'Website Quote Submitted',
          subtitle: 'Trigger',
          x: 40,
          y: 200,
          config: { triggerEvent: 'quote_submitted' },
        },
        {
          id: 'n-tag',
          type: 'assign_tag',
          category: 'actions',
          label: 'Tag Website Request',
          subtitle: 'Tag Data',
          x: 310,
          y: 200,
          config: { tagName: 'Website Estimate' },
        },
        {
          id: 'n-ai',
          type: 'ai_agent',
          category: 'core',
          label: 'Draft Scope & Price',
          subtitle: 'AI Agent',
          x: 580,
          y: 200,
          config: {
            promptOrMessage:
              'Greet customer by first name, confirm their requested package price range, and invite them to lock an open calendar window.',
          },
        },
        {
          id: 'n-sms',
          type: 'send_sms',
          category: 'actions',
          label: 'Send SMS + Book Link',
          subtitle: 'SMS Action',
          x: 860,
          y: 130,
          config: {
            promptOrMessage: `Got your quote request at {{business_name}}! Grab your preferred time right here: {{booking_url}}`,
          },
        },
        {
          id: 'n-mail',
          type: 'send_email',
          category: 'actions',
          label: 'Send Gmail Confirmation',
          subtitle: 'Email Action',
          x: 860,
          y: 270,
          config: {
            subject: 'Your Estimate Request — {{business_name}}',
            promptOrMessage:
              'Thanks for requesting an estimate! Pick any open slot on our live calendar: {{booking_url}}',
          },
        },
      ];
      const edges: WorkflowEdge[] = [
        { id: 'e-1', sourceId: 'n-trig', targetId: 'n-tag' },
        { id: 'e-2', sourceId: 'n-tag', targetId: 'n-ai' },
        { id: 'e-3', sourceId: 'n-ai', targetId: 'n-sms' },
        { id: 'e-4', sourceId: 'n-ai', targetId: 'n-mail' },
      ];
      return { nodes, edges };
    },
  },
  {
    id: 'tpl-reactivation-winback',
    name: 'Seasonal Reactivation Campaign',
    category: 'Reactivation',
    description:
      'Triggers when a past-customer tag is applied, pauses for owner approval, and sends a seasonal win-back SMS offer.',
    build: () => {
      const nodes: WorkflowNode[] = [
        {
          id: 'n-trig',
          type: 'trigger',
          category: 'triggers',
          label: 'Past Customer Tagged',
          subtitle: 'Trigger',
          x: 40,
          y: 200,
          config: { triggerEvent: 'tag_added' },
        },
        {
          id: 'n-app',
          type: 'approval',
          category: 'logic',
          label: 'Owner Approves Offer',
          subtitle: 'Approval',
          x: 320,
          y: 200,
          config: {
            promptOrMessage:
              'Review seasonal $40 VIP offer before sending to past customers.',
          },
        },
        {
          id: 'n-sms',
          type: 'send_sms',
          category: 'actions',
          label: 'Send Seasonal SMS Blast',
          subtitle: 'SMS Action',
          x: 610,
          y: 200,
          config: {
            promptOrMessage: `Hey from {{business_name}}! We opened 4 VIP slots this week ($40 off for returning customers). Book here: {{booking_url}}`,
          },
        },
        {
          id: 'n-end',
          type: 'end',
          category: 'core',
          label: 'Complete',
          subtitle: 'End',
          x: 890,
          y: 200,
          config: {},
        },
      ];
      const edges: WorkflowEdge[] = [
        { id: 'e-1', sourceId: 'n-trig', targetId: 'n-app' },
        { id: 'e-2', sourceId: 'n-app', targetId: 'n-sms' },
        { id: 'e-3', sourceId: 'n-sms', targetId: 'n-end' },
      ];
      return { nodes, edges };
    },
  },
  {
    id: 'tpl-hq-prospect-magic',
    name: 'HQ Prospect Magic-Link Outreach',
    category: 'Agency HQ',
    hqOnly: true,
    description:
      'Sends a pre-configured Magic Link & custom website link to a new local business prospect, waits 24h, and routes replies to Demo Booking.',
    build: () => {
      const nodes: WorkflowNode[] = [
        {
          id: 'n-trig',
          type: 'trigger',
          category: 'triggers',
          label: 'Prospect Tagged Outreach',
          subtitle: 'Trigger',
          x: 40,
          y: 200,
          config: { triggerEvent: 'tag_added' },
        },
        {
          id: 'n-sms',
          type: 'send_sms',
          category: 'actions',
          label: 'Send Magic Link + Site',
          subtitle: 'SMS Action',
          x: 310,
          y: 200,
          config: {
            promptOrMessage:
              'Built a live missed-call text-back & booking demo with your exact local pricing — want the link?',
          },
        },
        {
          id: 'n-wait',
          type: 'wait',
          category: 'logic',
          label: 'Wait 24 Hours',
          subtitle: 'Delay',
          x: 580,
          y: 200,
          config: { waitAmount: 24, waitUnit: 'hours' },
        },
        {
          id: 'n-if',
          type: 'if_else',
          category: 'logic',
          label: 'Replied / Opened?',
          subtitle: 'If',
          x: 840,
          y: 185,
          config: { branches: ['Opened Link', 'No Reply'] },
        },
        {
          id: 'n-task',
          type: 'create_task',
          category: 'actions',
          label: 'Send Demo Calendar',
          subtitle: 'Founder Task',
          x: 1120,
          y: 120,
          config: { taskTitle: 'Send /book/pocket-desk demo link' },
        },
        {
          id: 'n-mail',
          type: 'send_email',
          category: 'actions',
          label: 'Gmail Follow-Up',
          subtitle: 'Email Action',
          x: 1120,
          y: 260,
          config: {
            subject: 'Quick walkthrough for your crew',
            promptOrMessage:
              'Wanted to bump this in case you were on a job — grab 15 mins anytime: /book/pocket-desk',
          },
        },
      ];
      const edges: WorkflowEdge[] = [
        { id: 'e-1', sourceId: 'n-trig', targetId: 'n-sms' },
        { id: 'e-2', sourceId: 'n-sms', targetId: 'n-wait' },
        { id: 'e-3', sourceId: 'n-wait', targetId: 'n-if' },
        {
          id: 'e-4',
          sourceId: 'n-if',
          sourceBranch: 'Opened Link',
          targetId: 'n-task',
        },
        {
          id: 'e-5',
          sourceId: 'n-if',
          sourceBranch: 'No Reply',
          targetId: 'n-mail',
        },
      ];
      return { nodes, edges };
    },
  },
];
