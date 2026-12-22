'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Lock,
  LogOut,
  Phone,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { PocketDeskLogo } from '@/components/ui/PocketDeskLogo';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { isFounderUser } from '@/config/access';
import { dataService } from '@/services/dataService';
import {
  APP_DOMAIN,
  buildAppUrl,
  buildSiteUrl,
  DEFAULT_AGENCY_WEBSITE,
  DEFAULT_SUPPORT_EMAIL,
} from '@/lib/domains';
import { BusinessVertical, PlanTier } from '@/types/pocketdesk';

export function AgencySetupWizard() {
  const router = useRouter();
  const {
    db,
    hydrated,
    cloudHydrated,
    authUser,
    signInCloud,
    signOutCloud,
    pushToast,
  } = usePocketDesk();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 2: Agency profile
  const [agencyName, setAgencyName] = useState('Pocket Desk');
  const [supportEmail, setSupportEmail] = useState(DEFAULT_SUPPORT_EMAIL);
  const [agencyWebsite, setAgencyWebsite] = useState(DEFAULT_AGENCY_WEBSITE);
  const [customDomain, setCustomDomain] = useState(APP_DOMAIN);
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');

  // Step 3: Telephony & Google Workspace defaults
  const [telephonyMode, setTelephonyMode] = useState<
    'google_voice_bridge' | 'automated_voip'
  >('google_voice_bridge');
  const [googleVoiceNumber, setGoogleVoiceNumber] = useState('');
  const [autoAttachMeetToDemos, setAutoAttachMeetToDemos] = useState(true);
  const [sendOutreachFromGmail, setSendOutreachFromGmail] = useState(true);

  // Step 4: Optional first client sub-account
  const [createFirstClient, setCreateFirstClient] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientVertical, setClientVertical] =
    useState<BusinessVertical>('detailing');
  const [clientCity, setClientCity] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientPlan, setClientPlan] = useState<PlanTier>('full_os');
  const [createdClientLink, setCreatedClientLink] = useState('');
  const [finishing, setFinishing] = useState(false);

  const isFounder = isFounderUser(authUser);
  const setupCompleted = Boolean(db.agencySettings?.setupCompleted);

  useEffect(() => {
    if (hydrated && cloudHydrated && isFounder && setupCompleted && !finishing) {
      router.replace('/hq');
    }
  }, [hydrated, cloudHydrated, isFounder, setupCompleted, finishing, router]);

  if (!hydrated || !cloudHydrated) {
    return (
      <div className="min-h-screen bg-[#07080D] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (authUser && !isFounder) {
    return (
      <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] flex items-center justify-center p-4 dot-grid-bg">
        <div className="w-full max-w-md rounded-3xl bg-[#11131D]/95 backdrop-blur-xl border border-white/15 p-7 shadow-2xl space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-red-300" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-50">
              Founder Setup Restricted
            </h1>
            <p className="text-xs text-slate-400 mt-2">
              Signed in as <strong>{authUser.email}</strong>, which is not
              authorized for agency setup.
            </p>
          </div>
          <button
            type="button"
            onClick={() => signOutCloud()}
            className="w-full rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 py-2.5 text-sm font-medium text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Switch Google Account
          </button>
          <a
            href={buildSiteUrl('/')}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Website
          </a>
        </div>
      </div>
    );
  }

  if (isFounder && setupCompleted && !finishing) {
    return (
      <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] flex items-center justify-center p-4 dot-grid-bg">
        <div className="w-full max-w-md rounded-3xl bg-[#11131D]/95 border border-white/15 p-7 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-50">
            Agency Setup Already Completed
          </h1>
          <p className="text-xs text-slate-400">
            Opening Founder HQ...
          </p>
        </div>
      </div>
    );
  }

  const resolvedSupportEmail =
    supportEmail.trim() || authUser?.email || '';

  const handleFinish = () => {
    if (!authUser?.email) {
      pushToast({
        tone: 'warning',
        title: 'Sign in with Founder Google Account first',
      });
      setStep(1);
      return;
    }

    setFinishing(true);
    dataService.completeAgencySetup({
      agencyName: agencyName.trim() || 'Pocket Desk',
      supportEmail: resolvedSupportEmail,
      agencyWebsite: agencyWebsite.trim(),
      customDomain: customDomain.trim(),
      phone: phone.trim(),
      city: city.trim(),
      founderName: authUser.displayName || 'Founder',
      founderEmail: authUser.email,
      telephonyMode,
      googleVoiceNumber: googleVoiceNumber.trim() || phone.trim(),
      autoAttachMeetToDemos,
      sendOutreachFromGmail,
    });

    if (createFirstClient && clientName.trim()) {
      const snap = db.snapshots.find((s) => s.vertical === clientVertical);
      const created = dataService.createSubAccountFromConfig(
        {
          businessName: clientName.trim(),
          vertical: clientVertical,
          city: clientCity.trim(),
          phone: clientPhone.trim(),
          topServices: snap?.services ?? [],
          brandTone: snap?.brandTone ?? 'Friendly, trustworthy trade pro',
          customMissedCallScript:
            snap?.missedCallScript ??
            'Hey! Sorry we missed your call — how can we help today?',
          sampleJobRequests: [],
        },
        {
          planTier: clientPlan,
          snapshotId: snap?.id,
        }
      );

      if (typeof window !== 'undefined') {
        const link = buildAppUrl(
          `/app/${created.slug}?token=${encodeURIComponent(created.accessToken || '')}`
        );
        setCreatedClientLink(link);
      }
    }

    pushToast({
      title: 'Agency Setup Complete',
      description: 'Founder HQ is now active and locked to your account.',
    });

    if (!createFirstClient || !clientName.trim()) {
      router.replace('/hq');
    }
  };

  const stepsMeta = [
    { num: 1, label: 'Founder Auth' },
    { num: 2, label: 'Agency Profile' },
    { num: 3, label: 'Phone & Google' },
    { num: 4, label: 'Launch HQ' },
  ] as const;

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] flex items-center justify-center p-4 sm:p-8 dot-grid-bg">
      <div className="w-full max-w-2xl rounded-3xl bg-[#11131D]/95 backdrop-blur-xl border border-white/15 p-6 sm:p-8 shadow-[0_25px_70px_-20px_rgba(124,58,237,0.45)] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <PocketDeskLogo size={26} />
            <div>
              <p className="text-[11px] font-mono-num uppercase tracking-wider text-violet-300">
                First-Run Agency Setup
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-50">
                Initialize Pocket Desk HQ
              </h1>
            </div>
          </div>
          <a
            href={buildSiteUrl('/')}
            className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Website
          </a>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2">
          {stepsMeta.map((s) => {
            const active = step === s.num;
            const completed = step > s.num;
            return (
              <div
                key={s.num}
                className={`rounded-xl border px-3 py-2 text-xs transition-colors ${
                  active
                    ? 'bg-violet-600/20 border-violet-400/50 text-violet-100'
                    : completed
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-white/[0.02] border-white/10 text-slate-500'
                }`}
              >
                <span className="font-mono-num text-[10px] block">
                  Step {s.num}
                </span>
                <span className="font-medium truncate block">{s.label}</span>
              </div>
            );
          })}
        </div>

        {/* Step 1: Founder Google Auth */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <ShieldCheck className="w-4 h-4 text-violet-400" />
                Connect Super-Admin Identity
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Sign in with your authorized Founder Google Account so agency
                settings, sub-accounts, and specialized client links sync
                securely to Cloud Firestore.
              </p>

              {isFounder && authUser ? (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-emerald-100 truncate">
                        {authUser.displayName || 'Founder Account'}
                      </p>
                      <p className="text-xs text-emerald-300/80 font-mono-num truncate">
                        {authUser.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => signOutCloud()}
                    className="text-xs text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-lg border border-white/10 cursor-pointer"
                  >
                    Switch
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => signInCloud()}
                  className="w-full rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold py-3 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Sign In with Founder Google Account
                </button>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={!isFounder}
                onClick={() => setStep(2)}
                className="rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold px-5 py-2.5 inline-flex items-center gap-2 cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Agency Profile */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">
                  Agency Name
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    placeholder="Pocket Desk"
                    className="w-full rounded-xl bg-[#07080D] border border-white/15 pl-9 pr-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">
                  Public Support Email
                </label>
                <input
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  placeholder={DEFAULT_SUPPORT_EMAIL}
                  className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Displayed on your site; alerts route to {authUser?.email || 'direct.aidanross@gmail.com'}.
                </p>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">
                  Primary Business Phone
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (403) 555-0100"
                    className="w-full rounded-xl bg-[#07080D] border border-white/15 pl-9 pr-3 py-2 text-sm text-slate-100 font-mono-num focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">
                  Headquarters City
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Calgary, AB"
                  className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">
                  Agency Website URL
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    value={agencyWebsite}
                    onChange={(e) => setAgencyWebsite(e.target.value)}
                    className="w-full rounded-xl bg-[#07080D] border border-white/15 pl-9 pr-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">
                  White-Label App Domain (Optional)
                </label>
                <input
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  placeholder="app.yourdomain.com"
                  className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm text-slate-300 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold px-5 py-2.5 inline-flex items-center gap-2 cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Telephony & Google Workspace Defaults */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTelephonyMode('google_voice_bridge')}
                className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                  telephonyMode === 'google_voice_bridge'
                    ? 'bg-violet-600/15 border-violet-400/50'
                    : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                }`}
              >
                <p className="text-sm font-semibold text-slate-100">
                  Google Voice Bridge
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Launch calls/SMS via Google Voice & sync missed calls from
                  Gmail alerts.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setTelephonyMode('automated_voip')}
                className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                  telephonyMode === 'automated_voip'
                    ? 'bg-violet-600/15 border-violet-400/50'
                    : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                }`}
              >
                <p className="text-sm font-semibold text-slate-100">
                  Automated VoIP (Twilio)
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Use dedicated Twilio/Telnyx numbers with automated webhook
                  text-back.
                </p>
              </button>
            </div>

            {telephonyMode === 'google_voice_bridge' && (
              <div>
                <label className="text-xs text-slate-400 mb-1 block">
                  Founder Google Voice Number
                </label>
                <input
                  value={googleVoiceNumber}
                  onChange={(e) => setGoogleVoiceNumber(e.target.value)}
                  placeholder={phone || '+1 (403) 555-0100'}
                  className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-sm text-slate-100 font-mono-num focus:border-violet-500 focus:outline-none"
                />
              </div>
            )}

            <div className="space-y-2.5 rounded-2xl bg-white/[0.02] border border-white/10 p-4">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs text-slate-200">
                  Auto-attach Google Meet links to HQ sales demos (when Calendar
                  is connected)
                </span>
                <input
                  type="checkbox"
                  checked={autoAttachMeetToDemos}
                  onChange={(e) => setAutoAttachMeetToDemos(e.target.checked)}
                  className="accent-violet-500 w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs text-slate-200">
                  Send outreach & booking confirmations from connected Gmail
                </span>
                <input
                  type="checkbox"
                  checked={sendOutreachFromGmail}
                  onChange={(e) => setSendOutreachFromGmail(e.target.checked)}
                  className="accent-violet-500 w-4 h-4"
                />
              </label>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm text-slate-300 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold px-5 py-2.5 inline-flex items-center gap-2 cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Optional First Client Sub-Account */}
        {step === 4 && (
          <div className="space-y-4">
            {createdClientLink ? (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-5 space-y-3">
                <div className="flex items-center gap-2 text-emerald-200 font-semibold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  Agency Initialized & Client Sub-Account Ready
                </div>
                <p className="text-xs text-slate-300">
                  Share this private specialized link with{' '}
                  <strong>{clientName}</strong> so they can access only their
                  workspace:
                </p>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={createdClientLink}
                    className="flex-1 rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs font-mono-num text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(createdClientLink);
                      pushToast({ title: 'Specialized client link copied' });
                    }}
                    className="rounded-xl bg-white/10 hover:bg-white/15 px-3 py-2 text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </button>
                </div>
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => router.replace('/hq')}
                    className="rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold px-5 py-2.5 inline-flex items-center gap-2 cursor-pointer"
                  >
                    Enter Founder HQ
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <UserPlus className="w-4 h-4 text-violet-400" />
                      <div>
                        <p className="text-sm font-medium text-slate-100">
                          Provision your first client sub-account now (Optional)
                        </p>
                        <p className="text-xs text-slate-400">
                          You can also create sub-accounts anytime inside Founder
                          HQ.
                        </p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={createFirstClient}
                      onChange={(e) => setCreateFirstClient(e.target.checked)}
                      className="accent-violet-500 w-4 h-4"
                    />
                  </label>

                  {createFirstClient && (
                    <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                      <input
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Client Business Name"
                        className="rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                      />
                      <select
                        value={clientVertical}
                        onChange={(e) =>
                          setClientVertical(e.target.value as BusinessVertical)
                        }
                        className="rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                      >
                        <option value="detailing">Mobile Detailing</option>
                        <option value="cleaning">STR & Commercial Cleaning</option>
                        <option value="plumbing">Plumbing & Trades</option>
                        <option value="landscaping">Landscaping & Lawn</option>
                        <option value="trades">General Home Services</option>
                      </select>
                      <input
                        value={clientCity}
                        onChange={(e) => setClientCity(e.target.value)}
                        placeholder="City"
                        className="rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                      />
                      <input
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder="Client Business Phone"
                        className="rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-sm text-slate-100 font-mono-num focus:border-violet-500 focus:outline-none"
                      />
                      <select
                        value={clientPlan}
                        onChange={(e) =>
                          setClientPlan(e.target.value as PlanTier)
                        }
                        className="sm:col-span-2 rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                      >
                        <option value="full_os">Full Pocket Desk OS ($449/mo)</option>
                        <option value="wedge">Lead-Capture Wedge ($199/mo)</option>
                        <option value="sandbox">Internal Lab Sandbox ($0/mo)</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm text-slate-300 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleFinish}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold px-5 py-2.5 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    {createFirstClient && clientName.trim()
                      ? 'Complete Setup & Generate Client Link'
                      : 'Complete Setup & Launch Founder HQ'}
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
