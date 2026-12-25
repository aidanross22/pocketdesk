'use client';

import React, { useEffect, useState } from 'react';
import './marketing.css';
import { DEFAULT_SUPPORT_EMAIL } from '@/lib/domains';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { SmoothScrollProvider } from './SmoothScrollProvider';
import { FloatingNav } from './FloatingNav';
import { MarketingCommandPalette } from './MarketingCommandPalette';
import { SpatialHeroDeck } from './SpatialHeroDeck';
import { SpatialBentoGrid } from './SpatialBentoGrid';
import { LiveSandboxEngine, type SandboxScenarioId } from './LiveSandboxEngine';
import { FieldToBankCircuit } from './FieldToBankCircuit';
import { LostRevenueCalculator } from './LostRevenueCalculator';
import { FoundingPricingAndFooter } from './FoundingPricingAndFooter';
import { TelemetryBeacon, trackEvent } from '@/components/telemetry/TelemetryBeacon';

export function MarketingSite() {
  const { db, pushToast } = usePocketDesk();
  const siteOverrides = db.marketingSiteOverrides;

  // Apply custom/AI SEO metadata edited in HQ Landing Pages Studio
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

  // Interactive Future-Tech State
  const [commandOpen, setCommandOpen] = useState(false);
  const [heroMode, setHeroMode] = useState<'truck' | 'desk'>('truck');
  const [externalScenario, setExternalScenario] =
    useState<SandboxScenarioId | null>(null);
  const [scenarioNonce, setScenarioNonce] = useState(0);

  // Pricing Controls
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [includeWebsiteAddon, setIncludeWebsiteAddon] = useState(false);

  // Support Modal State
  const [supportOpen, setSupportOpen] = useState(false);

  // Global Cmd/Ctrl + K listener (scoped while MarketingSite is mounted)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => {
          if (!v) trackEvent('command_k_opened', { source: 'keyboard' });
          return !v;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTriggerScenario = (id: SandboxScenarioId) => {
    setExternalScenario(id);
    setScenarioNonce((n) => n + 1);
  };

  return (
    <SmoothScrollProvider>
      <TelemetryBeacon />
      <div className="marketing-shell min-h-screen overflow-x-hidden">
        {/* Crisp Architectural Micro-Grid Backdrop (zero blurred blobs) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 mkt-arch-grid"
        />

        <FloatingNav onOpenCommand={() => setCommandOpen(true)} />

        <MarketingCommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          heroMode={heroMode}
          onSetHeroMode={setHeroMode}
          onTriggerScenario={handleTriggerScenario}
          onOpenSupport={() => setSupportOpen(true)}
        />

        <main className="relative z-10">
          <SpatialHeroDeck
            heroMode={heroMode}
            onSetHeroMode={setHeroMode}
            overrides={siteOverrides}
          />

          <SpatialBentoGrid />

          <LiveSandboxEngine
            externalScenario={externalScenario}
            externalTriggerNonce={scenarioNonce}
          />

          <FieldToBankCircuit />

          <LostRevenueCalculator />

          <FoundingPricingAndFooter
            billingCycle={billingCycle}
            onBillingCycleChange={setBillingCycle}
            includeWebsiteAddon={includeWebsiteAddon}
            onToggleWebsiteAddon={() => setIncludeWebsiteAddon((v) => !v)}
            publicSupportEmail={publicSupportEmail}
            routingEmail={routingEmail}
            supportOpen={supportOpen}
            onSetSupportOpen={setSupportOpen}
            onOpenCommand={() => setCommandOpen(true)}
            onToast={pushToast}
            overrides={siteOverrides}
          />
        </main>
      </div>
    </SmoothScrollProvider>
  );
}
