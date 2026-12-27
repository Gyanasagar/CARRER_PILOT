import { useState } from 'react';
import {
  BrainCircuit,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Home,
  Monitor,
  Settings,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { AppTab } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { HomeDashboardView } from '../home/HomeDashboardView';
import { MilestoneDetailCard } from '../common/MilestoneDetailCard';
import { JobDiscoveryView } from '../discover/JobDiscoveryView';
import { ApprovalCenterView } from '../applications/ApprovalCenterView';
import { ResumeStudioView } from '../resume/ResumeStudioView';
import { AiToolsView } from '../ai-tools/AiToolsView';
import { SettingsProfileView } from '../settings/SettingsProfileView';
import { PWAInstallButton } from '../common/PWAInstallButton';

const TABS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'jobs', label: 'Jobs', icon: Globe },
  { id: 'ai-tools', label: 'AI Tools', icon: BrainCircuit },
  { id: 'apply-bot', label: 'Apps', icon: Sparkles },
  { id: 'resume', label: 'Career', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface MobileShellProps {
  previewFrame?: boolean;
  onNavigatePath?: (path: string) => void;
}

export function MobileShell({ previewFrame = false, onNavigatePath = () => {} }: MobileShellProps) {
  const {
    activeTab,
    setActiveTab,
    milestones,
    metrics,
    selectedMilestoneIndex,
    currency,
    isSampleData,
    reducedMotion,
    setManageHistoryOpen,
    setImportModalOpen,
    setShellPreview,
    privacyBlur,
    togglePrivacyBlur,
  } = useCareerStore();

  const [sheetOpen, setSheetOpen] = useState(false);

  const selectedMilestone = milestones[selectedMilestoneIndex] ?? null;
  const selectedMetrics = metrics[selectedMilestoneIndex] ?? null;
  const activeIdx = TABS.findIndex((t) => t.id === activeTab);

  const shellContent = (
    <div
      className={`relative z-10 flex w-full flex-col bg-[#070B14] ${
        previewFrame
          ? 'mx-auto h-[calc(100vh-2rem)] max-w-[412px] overflow-hidden rounded-[2rem] border border-white/15 shadow-[0_32px_90px_-16px_rgba(0,0,0,0.9)]'
          : 'min-h-screen'
      }`}
    >
      <header className="sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#070B14]/88 px-4 backdrop-blur-md">
        <span className="whitespace-nowrap font-display text-base font-extrabold tracking-tight text-white">
          Career<span className="text-[#4DA3FF]">Choice</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePrivacyBlur}
            aria-label={privacyBlur ? 'Show salaries' : 'Blur salaries'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-bold ${
              privacyBlur
                ? 'border-[#36E0D0]/50 bg-[#36E0D0]/15 text-[#36E0D0]'
                : 'border-white/10 bg-white/[0.04] text-slate-300'
            }`}
          >
            {privacyBlur ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            aria-label="Upload Resume"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-[#4DA3FF]"
          >
            <Upload className="h-4 w-4" />
          </button>
          {previewFrame && (
            <button
              type="button"
              onClick={() => setShellPreview('desktop')}
              title="Back to Desktop Command Center"
              aria-label="Switch to desktop view"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4DA3FF] text-[#060A14]"
            >
              <Monitor className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      <main
        className={`custom-scroll flex-1 overflow-y-auto px-3.5 py-4 ${
          previewFrame ? 'pb-20' : 'pb-24'
        }`}
      >
        {activeTab === 'home' && (
          <HomeDashboardView compact onMilestoneTap={() => setSheetOpen(true)} />
        )}
        {activeTab === 'jobs' && <JobDiscoveryView isMobileMode />}
        {activeTab === 'ai-tools' && <AiToolsView onNavigatePath={onNavigatePath} />}
        {activeTab === 'apply-bot' && <ApprovalCenterView isMobileMode />}
        {activeTab === 'resume' && <ResumeStudioView onNavigatePath={onNavigatePath} />}
        {activeTab === 'settings' && <SettingsProfileView onNavigatePath={onNavigatePath} />}
      </main>

      <nav
        aria-label="Mobile navigation"
        className={`${
          previewFrame ? 'absolute' : 'fixed'
        } bottom-0 left-0 right-0 z-30 h-16 border-t border-white/[0.08] bg-[#080D18]/94 px-1 backdrop-blur-xl`}
      >
        <div className="relative grid h-full grid-cols-6 items-center">
          <div
            className="pointer-events-none absolute left-0 top-0 flex w-1/6 justify-center transition-transform duration-300"
            style={{
              transform: `translateX(${Math.max(0, activeIdx) * 100}%)`,
              transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            aria-hidden="true"
          >
            <div className="h-0.5 w-7 rounded-full bg-gradient-to-r from-[#36E0D0] to-[#4DA3FF]" />
          </div>
          {TABS.map((t) => {
            const Icon = t.icon;
            const act = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  act ? 'text-[#4DA3FF]' : 'text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {sheetOpen && (
        <div
          className={`${
            previewFrame ? 'absolute' : 'fixed'
          } inset-0 z-40 flex items-end bg-[#04070D]/75 backdrop-blur-sm`}
          onClick={() => setSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-panel-enter custom-scroll max-h-[80%] w-full overflow-y-auto rounded-t-3xl border-t border-white/15 bg-[#0C1322] p-3"
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <div className="mx-auto h-1.5 w-10 rounded-full bg-white/20" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close detail sheet"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <MilestoneDetailCard
              milestone={selectedMilestone}
              metrics={selectedMetrics}
              currency={currency}
              totalCount={milestones.length}
              isSampleData={isSampleData}
              reducedMotion={reducedMotion}
              compact
              onEditClick={() => {
                setSheetOpen(false);
                setManageHistoryOpen(true);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );

  return previewFrame ? (
    <div className="relative z-10 flex min-h-screen items-center justify-center p-4">
      {shellContent}
    </div>
  ) : (
    shellContent
  );
}
