import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Eye,
  FileText,
  Globe,
  Home,
  Search,
  Settings,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigatePath: (path: string) => void;
}

interface PaletteAction {
  id: string;
  label: string;
  hint: string;
  group: string;
  icon: typeof Home;
  run: () => void;
}

export function CommandPalette({ open, onClose, onNavigatePath }: CommandPaletteProps) {
  const {
    setActiveTab,
    setImportModalOpen,
    togglePrivacyBlur,
    privacyBlur,
    searchLiveJobsForResume,
    scoredJobs,
    openPreflightForJob,
    publishedPortfolioSlug,
  } = useCareerStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const actions = useMemo<PaletteAction[]>(() => {
    const base: PaletteAction[] = [
      { id: 'nav-home', label: 'Go to Home — Career Command Center', hint: 'Graph', group: 'Navigate', icon: Home, run: () => setActiveTab('home') },
      { id: 'nav-jobs', label: 'Go to Discovery — Matched Jobs', hint: 'Live Search', group: 'Navigate', icon: Globe, run: () => setActiveTab('jobs') },
      { id: 'nav-ai', label: 'Go to AI Tools & Plans', hint: 'Suite', group: 'Navigate', icon: Sparkles, run: () => setActiveTab('ai-tools') },
      { id: 'nav-bot', label: 'Go to Applications — Approval Center', hint: 'Progress', group: 'Navigate', icon: Sparkles, run: () => setActiveTab('apply-bot') },
      { id: 'nav-resume', label: 'Go to My Career — Resume & Portfolio', hint: 'Clean', group: 'Navigate', icon: FileText, run: () => setActiveTab('resume') },
      { id: 'nav-settings', label: 'Go to Settings & Profile', hint: 'Sessions', group: 'Navigate', icon: Settings, run: () => setActiveTab('settings') },
      { id: 'act-upload', label: 'Upload / Paste Resume', hint: 'Gemini AI', group: 'Actions', icon: Upload, run: () => setImportModalOpen(true) },
      { id: 'act-search', label: 'Run Live Job Search for Resume', hint: 'ATS + Web', group: 'Actions', icon: Search, run: () => { setActiveTab('jobs'); void searchLiveJobsForResume(); } },
      { id: 'act-blur', label: privacyBlur ? 'Show Salary Figures' : 'Blur All Salary Figures (Privacy)', hint: 'Toggle', group: 'Actions', icon: Eye, run: () => togglePrivacyBlur() },
    ];
    if (publishedPortfolioSlug) {
      base.push({
        id: 'act-portfolio',
        label: 'Open Public Portfolio (/u/' + publishedPortfolioSlug + ')',
        hint: 'Public',
        group: 'Actions',
        icon: FileText,
        run: () => onNavigatePath(`/u/${publishedPortfolioSlug}`),
      });
    }
    const jobActions: PaletteAction[] = scoredJobs.slice(0, 8).map(({ job, match }) => ({
      id: `job-${job.id}`,
      label: `${job.company} — ${job.role}`,
      hint: `${match.total}% fit`,
      group: 'Top Matched Jobs',
      icon: Briefcase,
      run: () => openPreflightForJob(job.id),
    }));
    return [...base, ...jobActions];
  }, [setActiveTab, setImportModalOpen, searchLiveJobsForResume, privacyBlur, togglePrivacyBlur, scoredJobs, openPreflightForJob, publishedPortfolioSlug, onNavigatePath]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#04070D]/75 px-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Global command palette"
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-enter w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-[#0D1526]/98 shadow-[0_32px_90px_-16px_rgba(0,0,0,0.9)]"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <Search className="h-4 w-4 text-[#4DA3FF]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a view, action, or matched role…"
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scroll max-h-96 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">No matching commands found.</p>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.07]"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#4DA3FF]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">{item.label}</p>
                    <p className="text-[10px] text-slate-500">{item.group}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    {item.hint}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
