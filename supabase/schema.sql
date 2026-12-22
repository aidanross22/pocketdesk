-- Pocket Desk & Founder HQ — Production Supabase PostgreSQL Schema
-- Enables strict multi-tenant Row Level Security (RLS) and database-level booking conflict prevention.

create extension if not exists "pgcrypto";
create extension if not exists "btree_gist";

-- ---------------------------------------------------------------------------
-- 1. CORE MULTI-TENANT TABLES
-- ---------------------------------------------------------------------------

create table if not exists public.tenants (
  id text primary key,
  slug text unique not null,
  name text not null,
  vertical text not null check (vertical in ('detailing', 'cleaning', 'plumbing', 'landscaping', 'trades')),
  city text not null default '',
  phone text not null default '',
  twilio_number text unique,
  plan_tier text not null default 'wedge' check (plan_tier in ('wedge', 'full_os', 'sandbox', 'hq')),
  monthly_fee numeric(10, 2) not null default 199,
  is_sandbox boolean not null default false,
  brand_tone text not null default '',
  missed_call_script text not null default '',
  services jsonb not null default '[]'::jsonb,
  automations jsonb not null default '[]'::jsonb,
  stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tenant_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('super_admin', 'owner', 'crew')),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
create index if not exists idx_tenant_members_user on public.tenant_members(user_id, tenant_id);

create table if not exists public.custom_values (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  key text not null,
  value text not null default '',
  updated_at timestamptz not null default now(),
  unique (tenant_id, key)
);
create index if not exists idx_custom_values_tenant on public.custom_values(tenant_id);

create table if not exists public.snapshots (
  id text primary key,
  name text not null,
  vertical text not null,
  description text not null default '',
  brand_tone text not null default '',
  missed_call_script text not null default '',
  services jsonb not null default '[]'::jsonb,
  automation_defaults jsonb not null default '{}'::jsonb,
  deployed_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. INBOX, MESSAGES, NOTIFICATIONS & TASKS
-- ---------------------------------------------------------------------------

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  contact_name text not null,
  contact_phone text not null,
  contact_email text,
  channel text not null default 'SMS' check (channel in ('SMS', 'Web', 'DM')),
  status text not null default 'needs_owner' check (status in ('needs_owner', 'ai_handling', 'estimate_sent', 'booked')),
  ai_autopilot boolean not null default true,
  requested_service text not null default '',
  estimated_value numeric(10, 2) not null default 0,
  booked_revenue numeric(10, 2),
  unread_count integer not null default 0,
  last_message_at timestamptz not null default now(),
  last_message_preview text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_conversations_tenant_last on public.conversations(tenant_id, last_message_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender text not null check (sender in ('inbound', 'ai', 'owner', 'system')),
  system_type text,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_tenant_conv on public.messages(tenant_id, conversation_id, created_at asc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  category text not null check (category in ('reply', 'booking', 'alert')),
  title text not null,
  body text not null,
  read boolean not null default false,
  target_view text,
  target_id text,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_tenant on public.notifications(tenant_id, created_at desc);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  title text not null,
  task_group text not null default 'due_today' check (task_group in ('due_today', 'upcoming', 'completed')),
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  due_time text not null default 'Today',
  contact_name text,
  conversation_id uuid references public.conversations(id) on delete set null,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_tasks_tenant on public.tasks(tenant_id, completed);

-- ---------------------------------------------------------------------------
-- 3. CALENDAR, AVAILABILITY & EXCLUSION-CONSTRAINED APPOINTMENTS
-- ---------------------------------------------------------------------------

create table if not exists public.availability_rules (
  tenant_id text primary key references public.tenants(id) on delete cascade,
  timezone text not null default 'America/Edmonton',
  slot_duration_mins integer not null default 60,
  buffer_mins integer not null default 15,
  weekly_hours jsonb not null default '{}'::jsonb,
  look_busy_enabled boolean not null default false,
  look_busy_visible_pct integer not null default 60 check (look_busy_visible_pct between 40 and 100),
  updated_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  title text not null,
  service_id text not null,
  service_name text not null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('confirmed', 'pending', 'completed', 'no_show', 'cancelled')),
  price numeric(10, 2) not null default 0,
  deposit_paid numeric(10, 2),
  location text,
  notes text,
  conversation_id uuid references public.conversations(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Prevent overlapping bookings per tenant at the database level
  constraint appointments_no_overlap exclude using gist (
    tenant_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status <> 'cancelled')
);
create index if not exists idx_appointments_tenant_time on public.appointments(tenant_id, starts_at);

-- ---------------------------------------------------------------------------
-- 4. FOUNDER HQ OUTREACH, MARKETING & FEATURE LAB
-- ---------------------------------------------------------------------------

create table if not exists public.hq_prospects (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null default 'hq' references public.tenants(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  business_name text not null,
  vertical text not null,
  city text not null,
  phone text not null,
  stage text not null default 'needs_reply' check (stage in ('needs_reply', 'magic_link_sent', 'demo_booked', 'closed_won')),
  audit_summary jsonb not null default '{}'::jsonb,
  magic_config_url text not null default '',
  promoted_tenant_id text references public.tenants(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_hq_prospects_tenant on public.hq_prospects(tenant_id, stage);

create table if not exists public.hq_campaigns (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null default 'hq' references public.tenants(id) on delete cascade,
  name text not null,
  channel text not null,
  spend numeric(10, 2) not null default 0,
  leads integer not null default 0,
  demos_booked integer not null default 0,
  clients_closed integer not null default 0,
  ltv_per_client numeric(10, 2) not null default 4200,
  status text not null default 'active' check (status in ('active', 'paused')),
  created_at timestamptz not null default now()
);

create table if not exists public.feature_flags (
  key text primary key,
  name text not null,
  description text not null default '',
  stage text not null check (stage in ('GA', 'Beta', 'Lab')),
  tier_label text not null,
  default_tiers text[] not null default array['sandbox'],
  global_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.tenant_feature_overrides (
  tenant_id text not null references public.tenants(id) on delete cascade,
  flag_key text not null references public.feature_flags(key) on delete cascade,
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, flag_key)
);
create index if not exists idx_tfo_tenant on public.tenant_feature_overrides(tenant_id);

-- ---------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) HELPERS & POLICIES
-- ---------------------------------------------------------------------------

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.tenant_members tm
    where tm.user_id = auth.uid()
      and tm.role = 'super_admin'
  );
$$;

create or replace function public.is_tenant_member(target_tenant text)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.tenant_members tm
    where tm.user_id = auth.uid()
      and tm.tenant_id = target_tenant
  );
$$;

alter table public.tenants enable row level security;
alter table public.tenant_members enable row level security;
alter table public.custom_values enable row level security;
alter table public.snapshots enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.tasks enable row level security;
alter table public.availability_rules enable row level security;
alter table public.appointments enable row level security;
alter table public.hq_prospects enable row level security;
alter table public.hq_campaigns enable row level security;
alter table public.feature_flags enable row level security;
alter table public.tenant_feature_overrides enable row level security;

-- Tenants: super_admin sees all; members see their own tenant
create policy "tenants_select" on public.tenants
  for select using (public.is_super_admin() or public.is_tenant_member(id));
create policy "tenants_all_super_admin" on public.tenants
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- Tenant Members
create policy "tenant_members_select" on public.tenant_members
  for select using (public.is_super_admin() or user_id = auth.uid());
create policy "tenant_members_super_admin" on public.tenant_members
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- Tenant-scoped tables policy macro
create policy "custom_values_isolation" on public.custom_values
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "conversations_isolation" on public.conversations
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "messages_isolation" on public.messages
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "notifications_isolation" on public.notifications
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "tasks_isolation" on public.tasks
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "availability_rules_isolation" on public.availability_rules
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "appointments_isolation" on public.appointments
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "tenant_feature_overrides_read" on public.tenant_feature_overrides
  for select using (public.is_super_admin() or public.is_tenant_member(tenant_id));
create policy "tenant_feature_overrides_admin" on public.tenant_feature_overrides
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- HQ-only tables
create policy "snapshots_super_admin" on public.snapshots
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy "hq_prospects_super_admin" on public.hq_prospects
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy "hq_campaigns_super_admin" on public.hq_campaigns
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy "feature_flags_read" on public.feature_flags
  for select using (auth.uid() is not null);
create policy "feature_flags_super_admin" on public.feature_flags
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- 6. AGENCY SETTINGS, GOOGLE INTEGRATIONS & PHONE CALL LOGS
-- ---------------------------------------------------------------------------

create table if not exists public.agency_settings (
  id text primary key default 'hq',
  agency_name text not null default 'Pocket Desk',
  support_email text not null default '',
  agency_website text not null default '',
  custom_domain text not null default '',
  cname_verified boolean not null default false,
  logo_url text not null default '/pocketdesk-logo.png',
  accent_theme text not null default 'violet',
  auto_attach_meet_to_demos boolean not null default true,
  send_outreach_from_gmail boolean not null default true,
  telephony_mode text not null default 'google_voice_bridge',
  google_voice_number text not null default '',
  auto_sync_google_voice_alerts boolean not null default true,
  dialer_behavior text not null default 'google_voice_web',
  sms_markup_pct numeric not null default 35,
  ai_markup_pct numeric not null default 40,
  settings_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.tenant_integrations (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  provider text not null check (provider in ('google_calendar', 'google_meet', 'gmail', 'google_voice', 'twilio')),
  connected_email text,
  access_token_encrypted text,
  refresh_token_encrypted text,
  token_expires_at timestamptz,
  settings_json jsonb not null default '{}'::jsonb,
  status text not null default 'disconnected' check (status in ('connected', 'demo_connected', 'disconnected', 'error')),
  updated_at timestamptz not null default now(),
  unique (tenant_id, provider)
);
create index if not exists idx_tenant_integrations_tenant on public.tenant_integrations(tenant_id);

create table if not exists public.call_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  direction text not null check (direction in ('inbound', 'outbound')),
  from_number text not null,
  to_number text not null,
  duration_secs integer not null default 0,
  outcome text not null check (outcome in ('connected', 'missed', 'voicemail', 'handoff')),
  notes text not null default '',
  provider text not null check (provider in ('google_voice', 'twilio', 'webrtc_sim')),
  created_at timestamptz not null default now()
);
create index if not exists idx_call_logs_tenant_created on public.call_logs(tenant_id, created_at desc);

alter table public.agency_settings enable row level security;
alter table public.tenant_integrations enable row level security;
alter table public.call_logs enable row level security;

create policy "agency_settings_super_admin" on public.agency_settings
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy "tenant_integrations_isolation" on public.tenant_integrations
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "call_logs_isolation" on public.call_logs
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

-- ---------------------------------------------------------------------------
-- 7. SOCIAL MEDIA MANAGER (CHANNELS & SCHEDULED POSTS)
-- ---------------------------------------------------------------------------

create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null default 'hq' references public.tenants(id) on delete cascade,
  platform text not null check (platform in ('instagram', 'facebook', 'linkedin', 'tiktok', 'youtube_shorts', 'x', 'google_business')),
  handle text not null,
  display_name text not null,
  profile_url text,
  webhook_url text,
  status text not null default 'connected' check (status in ('connected', 'paused')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_social_accounts_tenant on public.social_accounts(tenant_id, platform);

create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null default 'hq' references public.tenants(id) on delete cascade,
  title text,
  caption text not null,
  hashtags text[] not null default array[]::text[],
  platforms text[] not null default array[]::text[],
  status text not null default 'draft' check (status in ('draft', 'needs_approval', 'scheduled', 'published')),
  scheduled_for timestamptz,
  published_at timestamptz,
  cta_label text,
  cta_url text,
  media_url text,
  media_type text not null default 'image' check (media_type in ('image', 'video', 'carousel', 'text')),
  media_label text,
  ai_topic text,
  campaign_id uuid references public.hq_campaigns(id) on delete set null,
  metrics_json jsonb not null default '{"impressions":0,"likes":0,"comments":0,"clicks":0}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_social_posts_tenant_status on public.social_posts(tenant_id, status, scheduled_for);

alter table public.social_accounts enable row level security;
alter table public.social_posts enable row level security;

create policy "social_accounts_isolation" on public.social_accounts
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "social_posts_isolation" on public.social_posts
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

-- ---------------------------------------------------------------------------
-- 8. ANTIGRAVITY AI AGENTS, EXECUTION LOGS, CUSTOM FORMS/SURVEYS & PAYMENTS
-- ---------------------------------------------------------------------------

create table if not exists public.antigravity_agents (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null default 'hq' references public.tenants(id) on delete cascade,
  name text not null,
  role_type text not null,
  model text not null default 'gemini-2.5-flash',
  antigravity_skill text not null default '',
  endpoint_url text,
  system_prompt text not null default '',
  tools_enabled text[] not null default array[]::text[],
  temperature numeric(3, 2) not null default 0.35,
  auto_pilot boolean not null default true,
  status text not null default 'active' check (status in ('active', 'paused')),
  attached_member_id text,
  run_count integer not null default 0,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.execution_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null default 'hq' references public.tenants(id) on delete cascade,
  category text not null,
  action text not null,
  actor text not null,
  agent_id text,
  status text not null default 'success' check (status in ('success', 'warning', 'error')),
  duration_ms integer,
  summary text not null,
  payload_json text,
  timestamp timestamptz not null default now()
);
create index if not exists idx_execution_logs_tenant_ts on public.execution_logs(tenant_id, timestamp desc);

create table if not exists public.custom_forms (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  name text not null,
  description text,
  submit_label text not null default 'Submit',
  success_message text not null default 'Thanks! We received your request.',
  route_to_inbox boolean not null default true,
  fields_json jsonb not null default '[]'::jsonb,
  submission_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.custom_surveys (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  name text not null,
  description text,
  display_mode text not null default 'step_by_step' check (display_mode in ('single_page', 'step_by_step')),
  submit_label text not null default 'Submit Feedback',
  thank_you_message text not null default 'Thank you for completing our quick survey!',
  questions_json jsonb not null default '[]'::jsonb,
  response_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.form_survey_submissions (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  kind text not null check (kind in ('form', 'survey')),
  item_id text not null,
  item_name text not null,
  respondent_name text,
  respondent_contact text,
  answers_json jsonb not null default '{}'::jsonb,
  score_summary text,
  submitted_at timestamptz not null default now()
);

create table if not exists public.payment_gateways (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  label text not null,
  account_identifier text not null,
  checkout_base_url text,
  instructions text,
  fee_pct numeric(4, 2) not null default 2.9,
  is_default boolean not null default false,
  status text not null default 'connected' check (status in ('connected', 'paused')),
  supports_recurring boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.antigravity_agents enable row level security;
alter table public.execution_logs enable row level security;
alter table public.custom_forms enable row level security;
alter table public.custom_surveys enable row level security;
alter table public.form_survey_submissions enable row level security;
alter table public.payment_gateways enable row level security;

create policy "antigravity_agents_isolation" on public.antigravity_agents
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "execution_logs_isolation" on public.execution_logs
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "custom_forms_isolation" on public.custom_forms
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "custom_surveys_isolation" on public.custom_surveys
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "form_survey_submissions_isolation" on public.form_survey_submissions
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

create policy "payment_gateways_super_admin" on public.payment_gateways
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- =============================================================================
-- FIELD-EXECUTION & RETENTION EXPANSION
-- =============================================================================

-- Booking geofencing, cluster mode & reschedule window
alter table public.availability_rules
  add column if not exists service_area_prefixes text[] not null default array[]::text[],
  add column if not exists out_of_area_behavior text not null default 'travel_fee'
    check (out_of_area_behavior in ('block', 'travel_fee', 'waitlist')),
  add column if not exists travel_fee_amount numeric(10, 2) not null default 35,
  add column if not exists cluster_mode_enabled boolean not null default false,
  add column if not exists reschedule_window_hours integer not null default 24;

-- Job portal token, live ETA, field photos, outdoor rainout flag, review shield
alter table public.appointments
  add column if not exists postal_code text,
  add column if not exists is_outdoor boolean not null default false,
  add column if not exists portal_token text unique,
  add column if not exists tech_name text,
  add column if not exists eta_mins integer,
  add column if not exists before_photos jsonb not null default '[]'::jsonb,
  add column if not exists after_photos jsonb not null default '[]'::jsonb,
  add column if not exists review_feedback jsonb;

create index if not exists idx_appointments_portal_token on public.appointments(portal_token);

-- Message image attachments & bilingual translation cache
alter table public.messages
  add column if not exists image_url text,
  add column if not exists translated_text text,
  add column if not exists original_language text;

-- Automated ROI digest schedule on agency_settings
alter table public.agency_settings
  add column if not exists auto_send_roi_digest boolean not null default false,
  add column if not exists roi_digest_frequency text not null default 'monthly'
    check (roi_digest_frequency in ('weekly', 'monthly'));

-- Tiered Estimates & Deposit Invoices
create table if not exists public.estimates (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  conversation_id text,
  appointment_id text,
  customer_name text not null,
  service_name text not null,
  amount numeric(10, 2) not null,
  status text not null default 'sent' check (status in ('draft', 'sent', 'approved', 'paid')),
  line_items jsonb not null default '[]'::jsonb,
  tiers jsonb not null default '[]'::jsonb,
  selected_tier_id text,
  approved_by_name text,
  approved_at timestamptz,
  portal_token text,
  is_deposit boolean not null default false,
  deposit_pct numeric(5, 2),
  payment_link text,
  photo_quote_summary text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_estimates_tenant_id on public.estimates(tenant_id);
create index if not exists idx_estimates_portal_token on public.estimates(portal_token);

alter table public.estimates enable row level security;
create policy "estimates_isolation" on public.estimates
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));

-- Reviews & Website Publish Toggle
create table if not exists public.google_reviews (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  author_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  review_date text not null,
  ai_reply_draft text,
  replied boolean not null default false,
  published_to_site boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_google_reviews_tenant_id on public.google_reviews(tenant_id);

alter table public.google_reviews enable row level security;
create policy "google_reviews_isolation" on public.google_reviews
  for all using (public.is_super_admin() or public.is_tenant_member(tenant_id))
  with check (public.is_super_admin() or public.is_tenant_member(tenant_id));




