'use client';

import React, { useEffect, useState } from 'react';
import './marketing.css';
import { geminiService } from '@/services/geminiService';
import { encodeMagicConfig } from '@/services/dataService';
import { buildAppUrl, DEFAULT_SUPPORT_EMAIL } from '@/lib/domains';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { ZeroOnboardingConfig } from '@/types/pocketdesk';
import { DEFAULT_PHONE_CONFIG } from './marketingData';
import { SmoothScrollProvider } from './SmoothScrollProvider';
import { FloatingNav } from './FloatingNav';
import { HeroHardwareReveal } from './HeroHardwareReveal';
import { WorkflowScrollytelling } from './WorkflowScrollytelling';
import { ModeMorphShowcase } from './ModeMorphShowcase';
import { LivingBentoGrid } from './LivingBentoGrid';
import { ClientPortalFlip } from './ClientPortalFlip';
import { LostRevenueCalculator } from './LostRevenueCalculator';
import { PricingAndFooter } from './PricingAndFooter';

export function MarketingSite() {
  const { db, pushToast } = usePocketDesk();
  const siteOverrides = db.marketingSiteOverrides;

  useEffect(() => {
    if (!siteOverrides) return;
    if (siteOverrides.seoTitle) {
      document.title = siteOverrides.seoTitle;
    }
    if (siteOverrides.seoDescription) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', siteOverrides.seoDescription);
    }
    if (siteOverrides.seoKeywords) {
      let kw = document.querySelector('meta[name="keywords"]');
      if (!kw) {
        kw = document.createElement('meta');
        kw.setAttribute('name', 'keywords');
        document.head.appendChild(kw);
      }
      kw.setAttribute('content', siteOverrides.seoKeywords);
    }
  }, [siteOverrides]);

  const publicSupportEmail =
    db.agencySettings?.supportEmail || DEFAULT_SUPPORT_EMAIL;
  const routingEmail =
    db.agencySettings?.routingTargetEmail || 'direct.aidanross@gmail.com';

  // Zero-Onboarding Live Builder State
  const [query, setQuery] = useState('');
  const [isBuilding, setIsBuilding] = useState(false);
  const [tickerStep, setTickerStep] = useState(0);
  const [activeConfig, setActiveConfig] =
    useState<ZeroOnboardingConfig>(DEFAULT_PHONE_CONFIG);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [copiedMagic, setCopiedMagic] = useState(false);
  const [auroraPulse, setAuroraPulse] = useState(false);
  const [simStep, setSimStep] = useState<'idle' | 'ringing' | 'rescued'>('idle');

  // Own-Phone Live 4s SMS Demo Tester
  const [smsDemoPhone, setSmsDemoPhone] = useState('');
  const [smsPreviewPhone, setSmsPreviewPhone] = useState('');
  const [smsDemoSending, setSmsDemoSending] = useState(false);
  const [smsDemoSent, setSmsDemoSent] = useState(false);
  const [smsDemoDispatched, setSmsDemoDispatched] = useState(false);

  // Pricing Controls
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [includeWebsiteAddon, setIncludeWebsiteAddon] = useState(false);

  // Support Modal State
  const [supportOpen, setSupportOpen] = useState(false);

  async function runAutoSetup(inputText: string) {
    const trimmed = inputText.trim();
    if (!trimmed || isBuilding) return;
    setQuery(trimmed);
    setIsBuilding(true);
    setTickerStep(0);
    setSimStep('idle');
    setSmsDemoSent(false);
    setSmsDemoDispatched(false);

    const stepTimer1 = window.setTimeout(() => setTickerStep(1), 420);
    const stepTimer2 = window.setTimeout(() => setTickerStep(2), 860);

    try {
      const config = await geminiService.generateZeroOnboarding(trimmed);
      window.setTimeout(() => {
        setActiveConfig(config);
        setHasGenerated(true);
        setIsBuilding(false);
        setSimStep('rescued');
        setAuroraPulse(true);
        window.setTimeout(() => setAuroraPulse(false), 2200);
        pushToast({
          title: `${config.businessName} is wired and ready`,
          description: `Loaded ${config.topServices.length} services and instant missed-call text-back.`,
        });
      }, 950);
    } catch {
      setIsBuilding(false);
    } finally {
      window.setTimeout(() => {
        window.clearTimeout(stepTimer1);
        window.clearTimeout(stepTimer2);
      }, 1000);
    }
  }

  function handleOpenFullOS() {
    const encoded = encodeMagicConfig(activeConfig);
    window.location.href = buildAppUrl(`/?config=${encoded}`);
  }

  function handleCopyMagicLink() {
    const encoded = encodeMagicConfig(activeConfig);
    const url = buildAppUrl(`/?config=${encoded}`);
    navigator.clipboard?.writeText(url);
    setCopiedMagic(true);
    pushToast({
      title: 'Personal setup link copied',
      description: `Opens straight into ${activeConfig.businessName}'s pre-built setup.`,
    });
    window.setTimeout(() => setCopiedMagic(false), 2000);
  }

  async function handleSendDemoSms(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = smsDemoPhone.trim();
    if (!cleanPhone || smsDemoSending) return;
    setSmsDemoSending(true);
    const encoded = encodeMagicConfig(activeConfig);
    const magicLinkUrl = buildAppUrl(`/?config=${encoded}`);

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'demo_lead',
          businessName: activeConfig.businessName,
          city: activeConfig.city,
          vertical: activeConfig.vertical,
          customerPhone: cleanPhone,
          magicLinkUrl,
          smsConsent: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        smsDispatched?: boolean;
      };
      const dispatched = Boolean(json.smsDispatched);
      setSmsPreviewPhone(cleanPhone);
      setSmsDemoDispatched(dispatched);
      setSmsDemoSent(true);
      setSmsDemoPhone('');
      pushToast({
        title: dispatched
          ? `Demo texted to ${cleanPhone}!`
          : `Instant preview ready for ${cleanPhone}`,
        description: dispatched
          ? `Check your messages — sent for ${activeConfig.businessName}.`
          : `Preview the exact 0:04s text-back while we queue your setup link.`,
      });
    } catch {
      setSmsPreviewPhone(cleanPhone);
      setSmsDemoDispatched(false);
      setSmsDemoSent(true);
      pushToast({
        title: 'Showing live iMessage preview',
        description: 'SMS delivery was unavailable, so here is the exact 0:04s text-back.',
      });
    } finally {
      setSmsDemoSending(false);
    }
  }

  function handleReplayRescue() {
    setSimStep('ringing');
    window.setTimeout(() => {
      setSimStep('rescued');
    }, 950);
  }

  return (
    <SmoothScrollProvider>
      <div className="marketing-shell min-h-screen">
        {/* Scoped Dot Matrix & Subtle Film Grain Texture */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 mkt-canvas-grid opacity-50" />
        <div aria-hidden="true" className="fixed inset-0 z-[1] mkt-canvas-grain" />

        <FloatingNav onOpenSupport={() => setSupportOpen(true)} />

        <main className="relative z-10">
          <HeroHardwareReveal
            query={query}
            onQueryChange={setQuery}
            isBuilding={isBuilding}
            tickerStep={tickerStep}
            activeConfig={activeConfig}
            hasGenerated={hasGenerated}
            copiedMagic={copiedMagic}
            auroraPulse={auroraPulse}
            simStep={simStep}
            onRunAutoSetup={runAutoSetup}
            onOpenFullOS={handleOpenFullOS}
            onCopyMagicLink={handleCopyMagicLink}
            onReplayRescue={handleReplayRescue}
            overrides={siteOverrides}
          />

          <WorkflowScrollytelling />

          <ModeMorphShowcase />

          <LivingBentoGrid
            activeConfig={activeConfig}
            smsDemoPhone={smsDemoPhone}
            onSmsDemoPhoneChange={setSmsDemoPhone}
            smsPreviewPhone={smsPreviewPhone}
            smsDemoSending={smsDemoSending}
            smsDemoSent={smsDemoSent}
            smsDemoDispatched={smsDemoDispatched}
            onSendDemoSms={handleSendDemoSms}
            onOpenFullOS={handleOpenFullOS}
          />

          <ClientPortalFlip />

          <LostRevenueCalculator />

          <PricingAndFooter
            billingCycle={billingCycle}
            onBillingCycleChange={setBillingCycle}
            includeWebsiteAddon={includeWebsiteAddon}
            onToggleWebsiteAddon={() => setIncludeWebsiteAddon((v) => !v)}
            onPreviewBusiness={runAutoSetup}
            publicSupportEmail={publicSupportEmail}
            routingEmail={routingEmail}
            supportOpen={supportOpen}
            onSetSupportOpen={setSupportOpen}
            onToast={pushToast}
            overrides={siteOverrides}
          />
        </main>
      </div>
    </SmoothScrollProvider>
  );
}
