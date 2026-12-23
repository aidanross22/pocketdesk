import { ZeroOnboardingConfig } from '@/types/pocketdesk';

export const PRESET_CHIPS = [
  { label: 'Auto Detailing', query: 'Summit Mobile Detailing Calgary' },
  { label: 'Plumbing', query: 'Alpine Plumbing & Heating Calgary' },
  { label: 'Lawn & Snow', query: 'Apex Lawn & Snow Calgary' },
] as const;

export const TICKER_STEPS = [
  'Finding services & pricing',
  'Wiring 4-second missed-call text-back',
  'Loading your Booked Jobs workspace',
] as const;

export const DEFAULT_PHONE_CONFIG: ZeroOnboardingConfig = {
  businessName: 'Summit Mobile Detailing',
  vertical: 'detailing',
  city: 'Calgary, AB',
  phone: '+1 (403) 555-0142',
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
  customMissedCallScript:
    'Hey! Sorry we missed your call at Summit Mobile Detailing — our crew is finishing a wash. What vehicle & package do you need quoted?',
  sampleJobRequests: [
    {
      contactName: 'Jordan Vance',
      contactPhone: '+1 (403) 555-0419',
      service: '3-Year Ceramic Coating',
      estimatedValue: 890,
      inboundMessage:
        '2024 Porsche Macan in chalk grey — can you do my driveway Thursday?',
    },
  ],
};

export interface WorkflowBeat {
  stepNum: string;
  title: string;
  subtitle: string;
  badge: string;
  timer: string;
  accent: 'red' | 'sky' | 'emerald';
  peaceOfMind: string;
}

export const WORKFLOW_BEATS: WorkflowBeat[] = [
  {
    stepNum: '01 / 04',
    title: 'You miss the call while hands are full.',
    subtitle:
      'You are under a sink, running a pressure washer, or driving between jobs. Pocket Desk catches the hang-up and filters spam telemarketers instantly.',
    badge: 'Hands full on the job',
    timer: '0:00s',
    accent: 'red',
    peaceOfMind: 'Blocks spam & robocalls before sending a single SMS.',
  },
  {
    stepNum: '02 / 04',
    title: 'Instant, human-sounding text in 4 seconds.',
    subtitle:
      'Before the homeowner calls the next Google listing, they receive a warm SMS using your business name, tone, and service menu.',
    badge: 'SMS Auto-Reply Fired',
    timer: '0:04s',
    accent: 'sky',
    peaceOfMind: 'Sounds 100% like you — zero robotic scripts.',
  },
  {
    stepNum: '03 / 04',
    title: 'Photo-to-Quote AI scopes & prices the job.',
    subtitle:
      'The homeowner replies with a quick photo. Vision AI reads your live price sheet, drafts a 3-tier Good/Better/Best ballpark, and sends clear options.',
    badge: 'Photo-to-Quote AI',
    timer: '0:18s',
    accent: 'sky',
    peaceOfMind: 'Trained directly on your real service catalog and rates.',
  },
  {
    stepNum: '04 / 04',
    title: 'Deposit locks in. Calendar synced.',
    subtitle:
      'The homeowner taps an open afternoon slot synced with Google Calendar, pays a 25% deposit in two taps, and lands straight in your Booked Jobs queue.',
    badge: 'Booked Job Confirmed',
    timer: '0:29s',
    accent: 'emerald',
    peaceOfMind: 'Never double-books your Google Calendar or travel buffers.',
  },
];

export const FAQ_ITEMS = [
  {
    q: 'Do I have to change my business phone number?',
    a: 'No. Keep the exact number printed on your truck and Google Business Profile via simple missed-call forwarding, or add a dedicated local number.',
  },
  {
    q: "Will homeowners know they're texting AI?",
    a: 'No. Every message uses your business name, plain-English trade terminology, and your actual price ranges.',
  },
  {
    q: 'How fast can I go live?',
    a: 'About 15 minutes. Enter your business name and city in our builder and we pre-load your services, missed-call text script, and booking calendar automatically.',
  },
  {
    q: "What if I'm already booked out on Tuesday?",
    a: 'Pocket Desk checks your Google Calendar 2-way in real time and applies your travel buffers so no customer can ever double-book a busy hour.',
  },
  {
    q: 'Am I locked into an annual contract?',
    a: 'Never. Stay month-to-month with one-click cancellation, or switch to annual billing anytime to save 20%.',
  },
] as const;
