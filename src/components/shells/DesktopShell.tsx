import { useEffect, useState } from 'react';
import {
  BrainCircuit,
  FileText,
  Globe,
  Home,
  PanelLeftOpen,
  Settings,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { AppTab } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { TopHeader } from '../chrome/TopHeader';
import { HomeDashboardView } from '../home/HomeDashboardView';
import { JobDiscoveryView } from '../discover/JobDiscoveryView';
import { ApprovalCenterView } from '../applications/ApprovalCenterView';
import { ResumeStudioView } from '../resume/ResumeStudioView';
import { AiToolsView } from '../ai-tools/AiToolsView';
import { SettingsProfileView } from '../settings/SettingsProfileView';

// 5 core workspace destinations; Settings is pinned cleanly at the bottom
const PRIMARY_NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'jobs', label: 'Discovery', icon: Globe },
  { id: 'ai-tools', label: 'AI Tools', icon: BrainCircuit },
  { id: 'apply-bot', label: 'Applications', icon: Sparkles },
  { id: 'resume', label: 'My Career', icon: FileText },
];

interface DesktopShellProps {
  onOpenCommandPalette: () => void;
  onNavigatePath: (path: string) => void;
}

const RAIL_STORAGE_KEY = 'cc_os_sidebar_closed_v1';

export function DesktopShell({ onOpenCommandPalette, onNavigatePath }: DesktopShellProps) {
  const {
    activeTab,
    setActiveTab,
    milestones,
    selectedMilestoneIndex,
    setSelectedMilestoneIndex,
    setImportModalOpen,
    filteredJobs,
    unreadReplyCount,
    projectedFutureJobs,
    openPreflightForJob,
  } = useCareerStore();

  const [railClosed, setRailClosed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(RAIL_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleRail = (next: boolean) => {
    setRailClosed(next);
    try {
      window.localStorage.setItem(RAIL_STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return;
      if (activeTab !== 'home') return;
      if (e.key === 'ArrowLeft') {
        setSelectedMilestoneIndex(Math.max(0, selectedMilestoneIndex - 1));
      } else if (e.key === 'ArrowRight') {
        setSelectedMilestoneIndex(Math.min(milestones.length - 1, selectedMilestoneIndex + 1));
      } else if (e.key === 'Enter' && projectedFutureJobs[0]) {
        openPreflightForJob(projectedFutureJobs[0].job.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab, selectedMilestoneIndex, milestones.length, setSelectedMilestoneIndex, projectedFutureJobs, openPreflightForJob]);

  const isSettingsActive = activeTab === 'settings';

  return (
    <div className="relative z-10 flex min-h-screen flex-col bg-[#090D16]">
      <TopHeader
        onOpenCommandPalette={onOpenCommandPalette}
        onNavigatePath={onNavigatePath}
      />

      <div className="relative flex flex-1">
        {/* Clean compact expand handle shown only when the sidebar rail is closed */}
        {railClosed && (
          <button
            type="button"
            onClick={() => toggleRail(false)}
            title="Open navigation menu"
            aria-label="Open navigation menu"
            className="fixed left-3 top-[4.25rem] z-30 hidden h-9 w-9 items-center justify-center rounded-lg border border-white/[0.12] bg-[#0E1422]/95 text-slate-300 shadow-lg backdrop-blur-md transition-colors hover:border-[#4DA3FF]/50 hover:text-white md:flex"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        <aside
          className={`sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 flex-col justify-between border-r border-white/[0.07] bg-[#0B101B] transition-[width,opacity,padding] duration-200 md:flex ${
            railClosed ? 'w-0 overflow-hidden border-r-0 px-0 py-0 opacity-0 pointer-events-none' : 'w-56 px-3 py-3 opacity-100'
          }`}
        >
          <div className="flex flex-col gap-2">
            {/* Subtle header row with clean X close mark */}
            <div className="flex items-center justify-between px-2 pb-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Workspace
              </span>
              <button
                type="button"
                onClick={() => toggleRail(true)}
                title="Close navigation sidebar"
                aria-label="Close navigation sidebar"
                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-white/[0.07] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <nav aria-label="Primary navigation" className="flex flex-col gap-1">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isAct = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex h-9 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium transition-colors ${
                      isAct
                        ? 'bg-white/[0.08] text-white'
                        : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isAct ? 'text-[#4DA3FF]' : 'text-slate-500'}`} />
                    <span className="flex-1 truncate whitespace-nowrap text-left">{item.label}</span>
                    {item.id === 'jobs' && (
                      <span className="font-mono text-[11px] tabular-nums text-slate-400">
                        {filteredJobs.length}
                      </span>
                    )}
                    {item.id === 'apply-bot' && unreadReplyCount > 0 && (
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-amber-300">
                        {unreadReplyCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Settings pinned cleanly at the bottom */}
          <div className="border-t border-white/[0.07] pt-3 pb-1">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium transition-colors ${
                isSettingsActive
                  ? 'bg-white/[0.08] text-white'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              <Settings className={`h-4 w-4 shrink-0 ${isSettingsActive ? 'text-[#4DA3FF]' : 'text-slate-500'}`} />
              <span className="truncate whitespace-nowrap text-left">Settings</span>
            </button>
          </div>
        </aside>

        <main className={`min-w-0 flex-1 py-6 transition-[padding] duration-200 ${railClosed ? 'px-6 md:pl-16 lg:px-10 lg:pl-16' : 'px-6 lg:px-8'}`}>
          <div className="mx-auto max-w-[1320px]">
            {activeTab !== 'home' && activeTab !== 'jobs' && (
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                    {activeTab === 'ai-tools' && 'AI Tools'}
                    {activeTab === 'apply-bot' && 'Applications'}
                    {activeTab === 'resume' && 'My Career'}
                    {activeTab === 'settings' && 'Settings'}
                  </h1>
                  <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                    {activeTab === 'ai-tools' && 'Reality AI, Interview Coach, Skill Gaps, ATS Scan, connected brands, and plans.'}
                    {activeTab === 'apply-bot' && 'Sent roles wait in Applied until a company replies, then move to Approved, Interview, and one Offer.'}
                    {activeTab === 'resume' && 'Your master resume, role-specific tracks, and public portfolio.'}
                    {activeTab === 'settings' && 'Account, cloud sync, connected job boards, multi-channel alerts, and privacy.'}
                  </p>
                </div>
                {activeTab === 'resume' && (
                  <button
                    type="button"
                    onClick={() => setImportModalOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14] transition-colors hover:bg-[#6CB5FF]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Resume</span>
                  </button>
                )}
              </div>
            )}

            {activeTab === 'home' && <HomeDashboardView />}
            {activeTab === 'jobs' && <JobDiscoveryView />}
            {activeTab === 'ai-tools' && <AiToolsView onNavigatePath={onNavigatePath} />}
            {activeTab === 'apply-bot' && <ApprovalCenterView />}
            {activeTab === 'resume' && <ResumeStudioView onNavigatePath={onNavigatePath} />}
            {activeTab === 'settings' && <SettingsProfileView onNavigatePath={onNavigatePath} />}
          </div>
        </main>
      </div>
    </div>
  );
}
