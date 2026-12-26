import { useEffect, useState } from 'react';
import {
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  FileText,
  Globe,
  Home,
  Settings,
  Sparkles,
  Upload,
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

// 6 crisp top-level destinations — AI Tools now has its own home
const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'jobs', label: 'Discovery', icon: Globe },
  { id: 'ai-tools', label: 'AI Tools', icon: BrainCircuit },
  { id: 'apply-bot', label: 'Applications', icon: Sparkles },
  { id: 'resume', label: 'My Career', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface DesktopShellProps {
  onOpenCommandPalette: () => void;
  onNavigatePath: (path: string) => void;
}

export function DesktopShell({ onOpenCommandPalette, onNavigatePath }: DesktopShellProps) {
  const {
    activeTab,
    setActiveTab,
    milestones,
    selectedMilestoneIndex,
    setSelectedMilestoneIndex,
    setImportModalOpen,
    filteredJobs,
    pendingApprovalCount,
    projectedFutureJobs,
    openPreflightForJob,
  } = useCareerStore();

  const [railCollapsed, setRailCollapsed] = useState(false);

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

  const activeNavIdx = NAV_ITEMS.findIndex((item) => item.id === activeTab);

  return (
    <div className="relative z-10 flex min-h-screen flex-col">
      <TopHeader
        onOpenCommandPalette={onOpenCommandPalette}
        onNavigatePath={onNavigatePath}
      />

      <div className="flex flex-1">
        <aside
          className={`sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 flex-col justify-between border-r border-white/[0.06] bg-[#080D18]/82 py-4 backdrop-blur-md transition-[width] duration-200 md:flex ${
            railCollapsed ? 'w-16 px-2' : 'w-56 px-3'
          }`}
        >
          <nav aria-label="Primary navigation" className="relative flex flex-col gap-1">
            <div
              className="pointer-events-none absolute inset-x-0 h-10 rounded-xl border border-[#4DA3FF]/35 bg-[#4DA3FF]/14 transition-transform duration-300"
              style={{
                transform: `translateY(${Math.max(0, activeNavIdx) * 44}px)`,
                transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              aria-hidden="true"
            />
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isAct = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative z-10 flex h-10 items-center gap-3 rounded-xl px-3 text-xs font-semibold transition-colors ${
                    isAct ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  } ${railCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isAct ? 'text-[#4DA3FF]' : ''}`} />
                  {!railCollapsed && (
                    <span className="flex-1 truncate whitespace-nowrap text-left">{item.label}</span>
                  )}
                  {!railCollapsed && item.id === 'jobs' && (
                    <span className="font-mono text-[10px] text-[#36E0D0]">{filteredJobs.length}</span>
                  )}
                  {!railCollapsed && item.id === 'apply-bot' && pendingApprovalCount > 0 && (
                    <span className="font-mono text-[10px] text-amber-300">{pendingApprovalCount}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setRailCollapsed((v) => !v)}
            aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex h-9 w-full items-center gap-3 rounded-lg border-t border-white/[0.06] px-3 pt-3 text-xs text-slate-500 transition-colors hover:text-slate-300 ${
              railCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            {railCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <>
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Collapse rail</span>
              </>
            )}
          </button>
        </aside>

        <main className="min-w-0 flex-1 px-5 py-5 lg:px-7">
          <div className="mx-auto max-w-[1380px]">
            {activeTab !== 'home' && activeTab !== 'jobs' && (
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
                    {activeTab === 'ai-tools' && 'AI Tools & Plans'}
                    {activeTab === 'apply-bot' && 'Applications'}
                    {activeTab === 'resume' && 'My Career'}
                    {activeTab === 'settings' && 'Settings & Account'}
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
                    {activeTab === 'ai-tools' && 'Your dedicated AI suite — Discovery Bot, Resume Tailoring, Reality AI, Interview Coach, Portfolio Builder, partner brands, and plans.'}
                    {activeTab === 'apply-bot' && 'Review tailored packs, lock approved versions, track progress, and manage recruiter follow-ups.'}
                    {activeTab === 'resume' && 'Simple, calm workspace for your master resume, role tracks, and public portfolio.'}
                    {activeTab === 'settings' && 'Manage Google Sign-In, connected job boards, privacy blur, and active sessions.'}
                  </p>
                </div>
                {activeTab === 'resume' && (
                  <button
                    type="button"
                    onClick={() => setImportModalOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] hover:bg-[#6CB5FF]"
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
