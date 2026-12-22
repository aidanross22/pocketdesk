import { Suspense } from 'react';
import { AgencySetupWizard } from '@/components/hq/AgencySetupWizard';

export default function SetupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
        </div>
      }
    >
      <AgencySetupWizard />
    </Suspense>
  );
}
