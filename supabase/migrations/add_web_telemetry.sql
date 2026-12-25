-- Pocket Desk HQ — First-Party, Cookieless Web Telemetry & Core Web Vitals
-- Run inside the Supabase SQL Editor or via `supabase db push`.
-- Privacy: Zero cookies, zero raw IP addresses stored. Daily rotating SHA-256 session_hash only.
-- Depends on `public.is_super_admin()` defined in supabase/schema.sql.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. SITE EVENTS (Pageviews & High-Intent Interactions)
-- ---------------------------------------------------------------------------

create table if not exists public.site_events (
  id uuid primary key default gen_random_uuid(),
  site_id text not null default 'getpocketdesk.ca',
  session_hash text not null,
  event_type text not null,
  path text not null,
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  device_type text check (device_type in ('desktop', 'mobile', 'tablet')),
  browser text,
  os text,
  country text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_site_events_site_created
  on public.site_events (site_id, created_at desc);

create index if not exists idx_site_events_session_created
  on public.site_events (session_hash, created_at desc);

create index if not exists idx_site_events_event_type_created
  on public.site_events (site_id, event_type, created_at desc);

-- ---------------------------------------------------------------------------
-- 2. CORE WEB VITALS (LCP, INP, CLS, FCP, TTFB)
-- ---------------------------------------------------------------------------

create table if not exists public.site_web_vitals (
  id uuid primary key default gen_random_uuid(),
  site_id text not null default 'getpocketdesk.ca',
  path text not null,
  metric_name text not null check (metric_name in ('LCP', 'INP', 'CLS', 'FCP', 'TTFB')),
  value numeric not null,
  rating text not null check (rating in ('good', 'needs-improvement', 'poor')),
  created_at timestamptz not null default now()
);

create index if not exists idx_site_web_vitals_site_created
  on public.site_web_vitals (site_id, created_at desc);

create index if not exists idx_site_web_vitals_metric
  on public.site_web_vitals (site_id, metric_name, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS)
-- ---------------------------------------------------------------------------
-- Reads: Authenticated HQ super_admins only.
-- Writes: Handled strictly server-side via /api/telemetry using SUPABASE_SERVICE_ROLE_KEY
--         (which bypasses RLS safely after bot/internal-path filtering and IP hashing).

alter table public.site_events enable row level security;
alter table public.site_web_vitals enable row level security;

drop policy if exists "site_events_select_hq_admin" on public.site_events;
create policy "site_events_select_hq_admin" on public.site_events
  for select
  to authenticated
  using (public.is_super_admin());

drop policy if exists "site_events_no_anon_write" on public.site_events;
drop policy if exists "site_events_service_insert" on public.site_events;
create policy "site_events_service_insert" on public.site_events
  for insert
  to service_role
  with check (
    path not like '/hq%'
    and length(session_hash) >= 16
    and length(event_type) between 1 and 80
  );

drop policy if exists "site_web_vitals_select_hq_admin" on public.site_web_vitals;
create policy "site_web_vitals_select_hq_admin" on public.site_web_vitals
  for select
  to authenticated
  using (public.is_super_admin());

drop policy if exists "site_web_vitals_service_insert" on public.site_web_vitals;
create policy "site_web_vitals_service_insert" on public.site_web_vitals
  for insert
  to service_role
  with check (
    path not like '/hq%'
    and metric_name in ('LCP', 'INP', 'CLS', 'FCP', 'TTFB')
  );
