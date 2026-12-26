import {
  ArrowRight,
  BrainCircuit,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Globe,
  Pencil,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { formatDateRange, formatSalary, formatSalaryRange } from '../../data/sampleData';
import { CareerJourneyGraph } from '../graph/CareerJourneyGraph';
import { CompanyMark } from '../CompanyMark';
import { AnimatedCounter } from '../AnimatedCounter';

interface HomeDashboardViewProps {
  compact?: boolean;
  onMilestoneTap?: (idx: number) => void;
}

export function HomeDashboardView({ compact = false, onMilestoneTap }: HomeDashboardViewProps) {
  const {
    profile,
    milestones,
    metrics,
    overallStats,
    selectedMilestoneIndex,
    filteredJobs,
    liveJobs,
    jobFeedMode,
    applications,
    activityFeed,
    pendingApprovalCount,
    currency,
    reducedMotion,
    isSampleData,
    engineHealth,
    setActiveTab,
    setImportModalOpen,
    setManageHistoryOpen,
    setSelectedApplicationId,
    openPreflightForJob,
    scanAllConnectedPlatforms,
    launchRealityCheckForJobs,
  } = useCareerStore();

  const currentRole = milestones.find((m) => m.isCurrent) ?? milestones[milestones.length - 1] ?? null;
  const selectedMilestone = milestones[selectedMilestoneIndex] ?? currentRole;
  const selectedMetrics = metrics[selectedMilestoneIndex] ?? null;

  const pendingApprovals = applications
    .filter((a) => a.approvalStatus === 'Pending review' || a.approvalStatus === 'Approved')
    .slice(0, 3);
  const appliedCount = applications.filter((a) => a.approvalStatus === 'Applied').length;
  const avgFit =
    filteredJobs.length > 0
      ? Math.round(filteredJobs.reduce((s, x) => s + x.match.total, 0) / filteredJobs.length)
      : 0;
  const topDiscoveries = filteredJobs.slice(0, 3);
  const firstName = (profile.fullName || '').split(' ')[0] || 'there';
  const todayStr = new Date().toISOString().slice(0, 10);
  const followUpReminders = applications
    .filter((a) => Boolean(a.followUpDate))
    .sort((a, b) => (a.followUpDate || '').localeCompare(b.followUpDate || ''))
    .slice(0, 3);

  return (
    <div className="flex flex-col gap-5">
      {/* Row 1: Engine Core Loop Banner (Upload Resume -> Live Jobs -> One-Button Apply Bot) */}
      <section className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#101827]/90 via-[#0E1729]/85 to-[#121933]/85 p-5 backdrop-blur-xl lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-slate-400">
            <span className="font-mono text-[#36E0D0]">CareerChoice Engine</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{engineHealth.aiConfigured ? 'Gemini AI ready' : 'Local extractor ready'}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{jobFeedMode === 'live' && liveJobs.length > 0 ? `${liveJobs.length} live web jobs` : 'Live search ready'}</span>
            {isSampleData && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-amber-300/90">Sample profile loaded</span>
              </>
            )}
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-white sm:text-[1.7rem]">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">
            1. Upload your resume &rarr; 2. Match real live jobs &rarr; 3. Preview in Apply Bot &amp; export in one button.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] transition-colors hover:bg-[#6CB5FF]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Resume</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('jobs');
              void scanAllConnectedPlatforms();
            }}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#36E0D0]/40 bg-[#36E0D0]/12 px-3.5 text-xs font-semibold text-[#36E0D0] transition-colors hover:bg-[#36E0D0]/20"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Scan All Platforms</span>
          </button>
          <button
            type="button"
            onClick={() => launchRealityCheckForJobs(filteredJobs.slice(0, 2).map((s) => s.job.id))}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#9275FF]/45 bg-[#9275FF]/15 px-3.5 text-xs font-semibold text-[#DDD6FE] transition-colors hover:bg-[#9275FF]/25"
          >
            <BrainCircuit className="h-3.5 w-3.5 text-[#A78BFA]" />
            <span>Ask Reality AI</span>
          </button>
        </div>
      </section>

      {/* Row 2: 4 Focused KPI Tiles */}
      <section aria-label="Engine metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('jobs')}
          className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101827]/72 p-4 text-left backdrop-blur-xl transition-colors hover:border-[#36E0D0]/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{jobFeedMode === 'live' && liveJobs.length > 0 ? 'Live matched jobs' : 'Matched jobs'}</span>
            <Globe className="h-4 w-4 text-[#36E0D0]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-white">{filteredJobs.length}</span>
            <span className="font-mono text-[11px] tabular-nums text-[#36E0D0]">{avgFit}% avg fit</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('apply-bot')}
          className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101827]/72 p-4 text-left backdrop-blur-xl transition-colors hover:border-[#9275FF]/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Ready in Apply Bot</span>
            <Sparkles className="h-4 w-4 text-[#9275FF]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-white">{pendingApprovalCount}</span>
            <span className="text-[11px] text-amber-300">Preview &amp; apply</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('apply-bot')}
          className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101827]/72 p-4 text-left backdrop-blur-xl transition-colors hover:border-[#4DA3FF]/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Packs exported / applied</span>
            <Briefcase className="h-4 w-4 text-[#4DA3FF]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-white">{appliedCount}</span>
            <span className="text-[11px] text-slate-400">Tracked locally</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setManageHistoryOpen(true)}
          className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101827]/72 p-4 text-left backdrop-blur-xl transition-colors hover:border-[#55E6A5]/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Career growth</span>
            <TrendingUp className="h-4 w-4 text-[#55E6A5]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#55E6A5]">
              {overallStats.totalGrowthPct !== null ? (
                <AnimatedCounter
                  value={overallStats.totalGrowthPct}
                  prefix="+"
                  suffix="%"
                  reducedMotion={reducedMotion}
                />
              ) : '—'}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-slate-300">
              {formatSalary(overallStats.currentSalary, currency, true)}
            </span>
          </div>
        </button>
      </section>

      {/* Row 3: Interactive Graph (Left) + Action Queue (Right) */}
      <section className={compact ? 'flex flex-col gap-4' : 'grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_375px]'}>
        <div className="flex min-w-0 flex-col gap-3">
          <CareerJourneyGraph compact={compact} onMilestoneTap={onMilestoneTap} />

          {selectedMilestone && !compact && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#101827]/65 px-4 py-3 backdrop-blur-md">
              <div className="flex min-w-0 items-center gap-3">
                <CompanyMark
                  company={selectedMilestone.company}
                  monogram={selectedMilestone.monogram}
                  accentColor={selectedMilestone.accentColor}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs">
                    <span className="font-display font-bold text-white">{selectedMilestone.company}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-300">{selectedMilestone.role}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {formatDateRange(selectedMilestone, true)}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">{selectedMilestone.insight}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <div className="text-right font-mono tabular-nums">
                  <span className="text-sm font-bold text-white">
                    {formatSalary(selectedMilestone.salary, currency, true)}
                  </span>
                  {selectedMetrics?.growthPercent !== null && selectedMetrics?.growthPercent !== undefined && (
                    <span className="ml-2 text-xs font-semibold text-[#55E6A5]">
                      +{selectedMetrics.growthPercent}%
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setManageHistoryOpen(true)}
                  aria-label="Edit milestone history"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-white"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {followUpReminders.length > 0 && (
            <div className="rounded-2xl border border-amber-400/25 bg-amber-400/6 p-4 backdrop-blur-xl">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
                  <CalendarClock className="h-4 w-4 text-amber-300" />
                  <span>Follow-Up Reminders</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('apply-bot')}
                  className="text-[11px] font-medium text-amber-300 hover:underline"
                >
                  Manage CRM
                </button>
              </div>
              <div className="space-y-1.5">
                {followUpReminders.map((app) => {
                  const overdue = (app.followUpDate || '') < todayStr;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        setSelectedApplicationId(app.id);
                        setActiveTab('apply-bot');
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#070B14]/70 px-3 py-2 text-left text-xs hover:border-amber-400/40"
                    >
                      <span className="truncate font-semibold text-white">{app.company} — {app.role}</span>
                      <span className={`shrink-0 font-mono text-[10px] ${overdue ? 'text-rose-300' : 'text-amber-300'}`}>
                        {overdue ? 'Overdue' : app.followUpDate}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-4 backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-white">Apply Bot Queue</h2>
              <button
                type="button"
                onClick={() => setActiveTab('apply-bot')}
                className="text-[11px] font-medium text-[#4DA3FF] hover:underline"
              >
                Open bot
              </button>
            </div>
            {pendingApprovals.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl bg-[#070B14]/60 px-3 py-3 text-xs text-slate-400">
                <CheckCircle2 className="h-4 w-4 text-[#55E6A5]" />
                <span>Queue empty — select any matched job to prepare.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {pendingApprovals.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setSelectedApplicationId(app.id);
                      setActiveTab('apply-bot');
                    }}
                    className="flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-[#070B14]/70 p-2.5 text-left transition-colors hover:border-[#4DA3FF]/45"
                  >
                    <CompanyMark company={app.company} monogram={app.monogram} accentColor={app.accentColor} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{app.company} · {app.matchScore}%</p>
                      <p className="truncate text-[11px] text-slate-400">{app.role}</p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4DA3FF]" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-4 backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-white">Top Resume Matches</h2>
              <button
                type="button"
                onClick={() => setActiveTab('jobs')}
                className="text-[11px] font-medium text-[#36E0D0] hover:underline"
              >
                See all
              </button>
            </div>
            <div className="space-y-2">
              {topDiscoveries.map(({ job, match }) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => openPreflightForJob(job.id)}
                  className="flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-[#070B14]/70 p-2.5 text-left transition-colors hover:border-[#36E0D0]/40"
                >
                  <CompanyMark company={job.company} monogram={job.monogram} accentColor={job.accentColor} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">{job.company}</p>
                    <p className="truncate text-[11px] text-slate-400">
                      {job.salaryDisclosed !== false
                        ? formatSalaryRange(job.salaryMin, job.salaryMax, currency, true)
                        : 'Undisclosed'}{' '}
                      · {job.isLive ? job.source : 'Preview'}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-[#55E6A5]">{match.total}%</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-4 backdrop-blur-xl">
            <h2 className="mb-2.5 font-display text-sm font-bold text-white">Recent activity</h2>
            <div className="divide-y divide-white/[0.06]">
              {activityFeed.slice(0, 4).map((ev) => (
                <div key={ev.id} className="py-2 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium text-slate-200">{ev.title}</span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-500">{ev.timestamp}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">{ev.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
