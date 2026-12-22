import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPageShell } from '@/components/marketing/LegalPageShell';
import { DEFAULT_SUPPORT_EMAIL, SITE_ORIGIN } from '@/lib/domains';

export const metadata: Metadata = {
  title: 'Terms of Service | Pocket Desk',
  description:
    'Pocket Desk SaaS subscription terms, monthly/annual CAD billing, cancellation policy, SMS/voice acceptable use, CASL/TCPA responsibilities, and limitation of liability.',
  alternates: {
    canonical: '/terms',
  },
  openGraph: {
    title: 'Terms of Service | Pocket Desk',
    url: `${SITE_ORIGIN}/terms`,
    siteName: 'Pocket Desk',
  },
};

export default function TermsPage() {
  return (
    <LegalPageShell
      badge="Terms & Service Agreement"
      title="Terms of Service"
      effectiveDate="December 22, 2026"
      summary="Terms governing use of the Pocket Desk software platform, public booking pages, website builder, and automated SMS/voice tools."
    >
      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50">
          1. SaaS Subscriptions &amp; Billing
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Pocket Desk plans are billed in <strong>Canadian Dollars (CAD)</strong> on either a month-to-month or annual (20% discount) recurring cycle unless expressly stated otherwise on your order form. Optional add-ons (such as the Custom Service Website, Forms &amp; Surveys module) and pass-through carrier SMS, MMS, voice, or AI usage fees are billed transparently at cost without hidden lock-in fees.
        </p>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50">
          2. Cancellation Policy
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          There are no long-term lock-in contracts on standard monthly plans. You may cancel anytime prior to your next billing renewal date by emailing{' '}
          <a
            href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}
            className="text-sky-300 underline underline-offset-2"
          >
            {DEFAULT_SUPPORT_EMAIL}
          </a>
          . Access continues through the end of the paid billing period. Partial-period refunds are not automatically issued unless required by applicable Alberta/Canadian consumer protection law or under an agreed onboarding guarantee.
        </p>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50">
          3. Acceptable Use &amp; SMS/Voice Automation (CASL &amp; TCPA)
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          If you use Pocket Desk to send text messages, automated missed-call text-backs, quote follow-ups, review requests, or reactivation campaigns, you agree that:
        </p>
        <ul className="text-sm text-slate-300 space-y-2 list-disc pl-5">
          <li>
            You are responsible for obtaining valid express or implied consent from recipients in accordance with Canada&apos;s Anti-Spam Legislation (<strong>CASL</strong>), the U.S. Telephone Consumer Protection Act (<strong>TCPA</strong>), and applicable carrier A2P 10DLC guidelines.
          </li>
          <li>
            You must honor all opt-out requests immediately (including replies containing <code className="font-mono-num px-1 py-0.5 rounded bg-black/30">STOP</code>, <code className="font-mono-num px-1 py-0.5 rounded bg-black/30">UNSUBSCRIBE</code>, or equivalent wording).
          </li>
          <li>
            You may not use Pocket Desk for spam, phishing, unlawful telemarketing, deceptive offers, hate speech, or prohibited carrier content categories. We reserve the right to suspend sending privileges immediately if abuse or elevated carrier filtering occurs.
          </li>
        </ul>
        <p className="text-xs text-slate-400">
          See our{' '}
          <Link href="/privacy" className="text-sky-300 underline underline-offset-2">
            Privacy Policy &amp; SMS Compliance
          </Link>{' '}
          notice for full details on mobile opt-in protections.
        </p>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50">
          4. Accounts, Third-Party Integrations &amp; AI Outputs
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          You are responsible for safeguarding login credentials and reviewing AI-drafted replies, estimates, or schedules before relying on them for binding quotes or regulated trade work. Third-party services such as Google Calendar, Gmail, Twilio, and payment processors remain governed by their own terms of service.
        </p>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-50">
          5. Limitation of Liability
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          To the maximum extent permitted by applicable law in Alberta and Canada, Pocket Desk is provided &ldquo;as is&rdquo; without warranties of uninterrupted carrier delivery or guaranteed revenue outcomes. In no event shall Pocket Desk or its founder be liable for indirect, incidental, special, or consequential damages, or total cumulative liability exceeding the subscription fees paid by you in the three (3) months preceding the claim.
        </p>
      </section>

      <section className="rounded-2xl bg-[#11131D]/85 border border-white/[0.08] p-6 space-y-2">
        <h2 className="font-display text-lg font-bold text-slate-50">
          6. Contact &amp; Governing Law
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          These Terms are governed by the laws of the Province of Alberta and the federal laws of Canada applicable therein. Questions may be sent to{' '}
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
