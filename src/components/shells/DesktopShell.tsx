import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Home,
  Layers,
  Monitor,
  Settings,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react';
import type { AppTab } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { HomeDashboardView } from '../home/HomeDashboardView';
import { JobDiscoveryView } from '../discover/JobDiscoveryView';
import { ApprovalCenterView } from '../applications/ApprovalCenterView';
import { MyCareerView } from '../career/MyCareerView';
import { SettingsProfileView } from '../settings/SettingsProfileView';
import { PWAInstallButton } from '../common/PWAInstallButton';

// Exactly 5 primary destinations — zero duplicates
const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'discovery', label: 'Discovery', icon: Compass },
  { id: 'applications', label: 'Applications', icon: ShieldCheck },
  { id: 'my-career', label: 'My Career', icon: Layers },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function DesktopShell() {
  const {
    activeTab,
    setActiveTab,
    milestones,
    selectedMilestoneIndex,
    setSelectedMilestoneIndex,
    setImportModalOpen,
    setShellPreview,
    filteredJobs,
    pendingApprovalCount,
    projectedFutureJobs,
    openPreflightForJob,
  } = useCareerStore();

  const [railCollapsed, setRailCollapsed] = useState(false);

  // Desktop keyboard navigation on Home graph
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (activeTab !== 'home') return;
      if (e.key === 'ArrowLeft') {
        setSelectedMilestoneIndex(Math.max(0, selectedMilestoneIndex - 1));
      } else if (e.key === 'ArrowRight') {
        setSelectedMilestoneIndex(Math.min(milestones.length - 1, selectedMilestoneIndex + 1));
      } else if (e.key === 'Enter' && projectedFutureJobs[0] && tag !== 'BUTTON' && tag !== 'A') {
        openPreflightForJob(projectedFutureJobs[0].job.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab, selectedMilestoneIndex, milestones.length, setSelectedMilestoneIndex, projectedFutureJobs, openPreflightForJob]);

  const activeNavIdx = NAV_ITEMS.findIndex((item) => item.id === activeTab);

  return (
    <div className="relative z-10 flex min-h-screen flex-col">
      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#070B14]/84 px-5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-4">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('home');
            }}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Career<span className="text-[#4DA3FF]">Choice</span>
          </a>
          <span className="hidden h-4 w-px bg-white/12 lg:block" aria-hidden="true" />
          <span className="hidden truncate text-xs text-slate-400 lg:inline">
            Discover the right opportunity. Apply with confidence.
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-3 text-xs font-semibold text-[#060A14] transition-colors hover:bg-[#6CB5FF] whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import Resume</span>
          </button>

          <div
            role="group"
            aria-label="Interface preview mode"
            className="ml-1 flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#0D1424] p-0.5"
          >
            <button
              type="button"
              onClick={() => setShellPreview('desktop')}
              title="Desktop Command Center"
              aria-label="Desktop view"
              className="flex h-7 w-7 items-center justify-center rounded-md bg-white/12 text-white"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShellPreview('mobile')}
              title="Preview Mobile Companion"
              aria-label="Mobile preview"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:text-white"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Collapsible Left Navigation Rail — 5 Primary Destinations */}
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
                    <span className="flex-1 truncate text-left whitespace-nowrap">{item.label}</span>
                  )}
                  {!railCollapsed && item.id === 'discovery' && (
                    <span className="font-mono text-[10px] text-[#36E0D0]">{filteredJobs.length}</span>
                  )}
                  {!railCollapsed && item.id === 'applications' && pendingApprovalCount > 0 && (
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

        {/* Main Workspace */}
        <main className="min-w-0 flex-1 px-5 py-5 lg:px-7">
          <div className="mx-auto max-w-[1380px]">
            {activeTab !== 'home' && (
              <div className="mb-4">
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
                  {activeTab === 'discovery' && 'AI Job Discovery'}
                  {activeTab === 'applications' && 'Application Approval Center'}
                  {activeTab === 'my-career' && 'My Career'}
                  {activeTab === 'settings' && 'Settings & Profile'}
                </h1>
                <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
                  {activeTab === 'discovery' && 'Filter matched opportunities using transparent weighted scoring synced to your resume.'}
                  {activeTab === 'applications' && 'Review tailored packs, verify exact versions, and authorize submission before anything is sent.'}
                  {activeTab === 'my-career' && 'Resume Studio, Interactive Portfolio Builder, AI Advisor, Interview Prep, and Analytics.'}
                  {activeTab === 'settings' && 'Configure profile details, match weights, notifications, integrations, and data privacy.'}
                </p>
              </div>
            )}

            {activeTab === 'home' && <HomeDashboardView />}
            {activeTab === 'discovery' && <JobDiscoveryView />}
            {activeTab === 'applications' && <ApprovalCenterView />}
            {activeTab === 'my-career' && <MyCareerView />}
            {activeTab === 'settings' && <SettingsProfileView />}
          </div>
        </main>
      </div>
    </div>
  );
}
