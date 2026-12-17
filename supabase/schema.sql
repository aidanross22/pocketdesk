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
