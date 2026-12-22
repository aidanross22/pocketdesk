import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { LegalPageShell } from '@/components/marketing/LegalPageShell';
import { DEFAULT_SUPPORT_EMAIL, SITE_ORIGIN } from '@/lib/domains';

export const metadata: Metadata = {
  title: 'Privacy Policy & SMS Compliance | Pocket Desk',
  description:
    'Pocket Desk Privacy Policy covering data collection, cookies, Google Workspace API usage, and Twilio A2P 10DLC & CASL SMS opt-in protections.',
  alternates: {
    canonical: '/privacy',
  },
  openGraph: {
    title: 'Privacy Policy & SMS Compliance | Pocket Desk',
    url: `${SITE_ORIGIN}/privacy`,
    siteName: 'Pocket Desk',
  },
};

export default function PrivacyPage() {
  return (
    <LegalPageShell
      badge="Privacy & SMS Compliance"
      title="Privacy Policy"
      effectiveDate="December 22, 2026"
      summary="How Pocket Desk collects, protects, and handles information across getpocketdesk.ca, getpocketdesk.app, booking links, and automated SMS/voice tools."
    >
      {/* Mandatory A2P 10DLC & CASL Callout */}
      <section className="rounded-2xl bg-emerald-500/10 border border-emerald-400/35 p-6 space-y-3">
        <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
          <ShieldCheck className="w-5 h-5 shrink-0" />
          <span>SMS / Mobile Messaging Privacy (A2P 10DLC &amp; CASL)</span>
        </div>
        <p className="text-sm text-slate-100 leading-relaxed font-medium">
          Mobile information, SMS opt-in data, and consent will NOT be shared with, sold to, or rented to third parties or affiliates for marketing or promotional purposes.
        </p>
        <p className="text-xs text-slate-300 leading-relaxed">
          All text message programs operated through Pocket Desk include clear opt-in consent when a customer calls a participating service business, submits a booking or quote request, or requests a live demo link via SMS.
        </p>
        <ul className="text-xs text-slate-200 space-y-1.5 list-disc pl-5">
          <li>
            <strong>Opt Out:</strong> Reply <code className="font-mono-num px-1.5 py-0.5 rounded bg-black/30 text-emerald-200">STOP</code> at any time to immediately stop receiving SMS messages.
          </li>
          <li>
            <strong>Help:</strong> Reply <code className="font-mono-num px-1.5 py-0.5 rounded bg-black/30 text-emerald-200">HELP</code> for assistance or email{' '}
            <a
              href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}
              className="text-sky-300 underline underline-offset-2"
            >
              {DEFAULT_SUPPORT_EMAIL}
            </a>
            .
          </li>
          <li>
            <strong>Rates &amp; Frequency:</strong> Message frequency varies based on active job requests, bookings, or inquiries. Standard message and data rates may apply.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50">
          1. Information We Collect
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Depending on how you interact with Pocket Desk, we may collect:
        </p>
        <ul className="text-sm text-slate-300 space-y-2 list-disc pl-5">
          <li>
            <strong>Account &amp; Business Details:</strong> Business name, city, service catalog, pricing ranges, owner contact name, email address, and phone number.
          </li>
          <li>
            <strong>Booking &amp; Job Request Details:</strong> Name, phone number, optional email, service address/postal code, requested service, preferred appointment slot, and optional photos submitted for estimates.
          </li>
          <li>
            <strong>Messaging &amp; Call Logs:</strong> Inbound and outbound SMS transcripts, missed-call events, email messages, and appointment confirmations stored inside the relevant business workspace.
          </li>
          <li>
            <strong>Technical Data:</strong> Browser type, device viewport, IP-derived routing headers, and session cookies necessary to keep authenticated workspaces secure.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50">
          2. Cookies &amp; Local Storage
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Pocket Desk uses essential cookies and browser storage to maintain workspace sign-in sessions, remember UI preferences (such as sidebar layout and calendar view), and prevent duplicate form submissions. We do not sell behavioral advertising profiles.
        </p>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50">
          3. Google Workspace API Usage (Calendar &amp; Gmail)
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          When a workspace owner voluntarily connects their Google account via OAuth 2.0, Pocket Desk accesses only the permissions explicitly approved:
        </p>
        <ul className="text-sm text-slate-300 space-y-2 list-disc pl-5">
          <li>
            <strong>Google Calendar (`calendar.readonly`, `calendar.events`):</strong> Used solely to check busy times to prevent double bookings, display synced appointments, and generate Google Meet links when requested.
          </li>
          <li>
            <strong>Gmail (`gmail.send`, `gmail.readonly`):</strong> Used solely to send booking confirmations, estimates, or follow-ups from your connected address and sync designated Support/Sales or Google Voice alert emails into your workspace inbox.
          </li>
        </ul>
        <p className="text-xs text-slate-400 leading-relaxed">
          Pocket Desk&apos;s use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements. Connected tokens are encrypted at rest and can be revoked anytime from Workspace Settings or your Google Account security page.
        </p>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50">
          4. How We Share &amp; Protect Information
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          We share data only with essential infrastructure sub-processors strictly required to operate the service (such as cloud hosting, encrypted database storage, Google APIs when connected by you, and SMS/voice carriers like Twilio to deliver requested texts). Tenant workspaces are strictly isolated so one service business cannot view another business&apos;s customer records.
        </p>
        <p className="text-sm text-slate-300 leading-relaxed">
          We retain data for as long as an account remains active or as needed to meet legal, accounting, or carrier compliance obligations. You may request access, correction, or deletion of your personal data at any time.
        </p>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-2">
        <h2 className="font-display text-lg font-bold text-slate-50">
          5. Contact Us
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          For privacy requests, CASL/SMS compliance questions, or data removal requests, contact our Calgary, AB team at{' '}
          <a
            href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}
            className="text-sky-300 font-medium underline underline-offset-2"
          >
            {DEFAULT_SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
