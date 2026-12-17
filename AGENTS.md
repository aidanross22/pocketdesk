<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Pocket Desk Workspace Rules

## 1. Multi-Tenant Isolation Rules
- Every persisted entity (`Conversation`, `Message`, `NotificationItem`, `TaskItem`, `Appointment`, `AvailabilityRule`, `EstimateInvoice`, `GoogleReview`, `ReactivationContact`, `CrewMember`, `MaintenanceClubMember`, `TextSnippet`) MUST carry an explicit `tenantId` (`'hq'` for Founder HQ or a client tenant ID).
- All `dataService` queries and mutations MUST be scoped by `tenantId`. Cross-tenant aggregation is only permitted inside Founder HQ rollups.
- Feature flags resolve in strict precedence: `tenant.featureOverrides[flag]` -> tier default (`planTier`) -> global `featureFlags[flag].globalEnabled`.

## 2. Trade-Native Vocabulary Rules
- Inside Client Sub-Accounts (`/app/[slug]`), public booking pages (`/book/[slug]`), and the public marketing site (`/`), NEVER display corporate CRM jargon (`Pipelines`, `Funnels`, `MQLs`, `Leads`).
- Always use service-business terms: **"New Job Requests"**, **"Missed Calls"**, **"Sent Estimates"**, **"Booked Jobs"**, and **"5-Star Reviews"**.
- Founder HQ (`/hq`) may use SaaS operator metrics (`MRR`, `CAC`, `LTV`, `Outreach`, `Sub-Accounts`).

## 3. Service Layer Contracts
- `src/services/dataService.ts` is the sole persistence interface for UI components. Components must never read or write `localStorage` directly outside `dataService` or user UI preferences.
- `src/services/geminiService.ts` handles all AI workflows (Zero-Onboarding Auto-Setup, Daily Action Overview, Smart Chat Drafts, Value Proof Summary, Case Study Generator, Review Reply Drafts, Reactivation SMS Blasts) via `/api/ai` with deterministic local fallbacks when `GEMINI_API_KEY` is absent.
- Next.js 16 App Router rules: use `src/proxy.ts` (`export function proxy`), always `await params`, `await cookies()`, `await headers()`, and wrap dynamic runtime access in `<Suspense>` when `cacheComponents: true` is active.
