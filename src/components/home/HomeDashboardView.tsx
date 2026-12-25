import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  Pencil,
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
    applications,
    activityFeed,
    pendingApprovalCount,
    currency,
    reducedMotion,
    isSampleData,
    setActiveTab,
    setImportModalOpen,
    setManageHistoryOpen,
    setSelectedApplicationId,
    openPreflightForJob,
  } = useCareerStore();

  const currentRole = milestones.find((m) => m.isCurrent) ?? milestones[milestones.length - 1] ?? null;
  const selectedMilestone = milestones[selectedMilestoneIndex] ?? currentRole;
  const selectedMetrics = metrics[selectedMilestoneIndex] ?? null;

  const pendingApprovals = applications.filter((a) => a.approvalStatus === 'Pending review').slice(0, 3);
  const appliedCount = applications.filter((a) => a.approvalStatus === 'Applied').length;
  const interviewCount = applications.filter(
    (a) => a.approvalStatus === 'Applied' && (a.stage === 'Interview' || a.stage === 'Offer')
  ).length;
  const avgFit =
    filteredJobs.length > 0
      ? Math.round(filteredJobs.reduce((s, x) => s + x.match.total, 0) / filteredJobs.length)
      : 0;
  const topDiscoveries = filteredJobs.slice(0, 3);
  const firstName = profile.fullName.split(' ')[0] || 'there';

  const motivationalLine =
    pendingApprovalCount > 0
      ? `${pendingApprovalCount} tailored ${pendingApprovalCount === 1 ? 'application is' : 'applications are'} ready—review and approve when confident.`
      : currentRole
        ? `Strong upward momentum from ${milestones[0]?.company ?? 'your first role'} to ${currentRole.company}. Keep compounding your edge.`
        : 'Upload your resume once and CareerChoice organizes your journey, matches, and application packs.';

  return (
    <div className="flex flex-col gap-5">
      {/* Row 1: Compact Command Center Greeting & Status Banner */}
      <section className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#101827]/90 via-[#0E1729]/85 to-[#121933]/85 p-5 backdrop-blur-xl lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-slate-400">
            <span className="font-mono text-[#36E0D0]">Career Command Center</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Discover the right opportunity. Apply with confidence.</span>
            {isSampleData && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-500">Illustrative preview data</span>
              </>
            )}
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-white sm:text-[1.7rem]">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">{motivationalLine}</p>
          {currentRole && (
            <p className="mt-2 inline-flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
              <span className="font-semibold text-slate-200">{currentRole.role}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span style={{ color: currentRole.accentColor }}>{currentRole.company}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>{currentRole.employmentType}</span>
              {currentRole.location && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>{currentRole.location}</span>
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.09] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-[#36E0D0]" />
            <span>Import Resume</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (pendingApprovals[0]) setSelectedApplicationId(pendingApprovals[0].id);
              setActiveTab('applications');
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] transition-colors hover:bg-[#6CB5FF] whitespace-nowrap"
          >
            <span>Review Approvals</span>
            {pendingApprovalCount > 0 && (
              <span className="font-mono text-[11px]">({pendingApprovalCount})</span>
            )}
          </button>
        </div>
      </section>

      {/* Row 2: 4 Compact Horizontal KPI Cards */}
      <section aria-label="Career statistics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('discovery')}
          className="group flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101827]/72 p-4 text-left backdrop-blur-xl transition-colors hover:border-[#4DA3FF]/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Matched jobs</span>
            <Compass className="h-4 w-4 text-[#36E0D0]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-white">
              {filteredJobs.length}
            </span>
            <span className="font-mono tabular-nums text-[11px] text-[#36E0D0]">
              {avgFit}% avg fit
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('applications')}
          className="group flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101827]/72 p-4 text-left backdrop-blur-xl transition-colors hover:border-amber-400/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pending approvals</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-white">
              {pendingApprovalCount}
            </span>
            <span className="text-[11px] text-amber-300">Ready to review</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('applications')}
          className="group flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101827]/72 p-4 text-left backdrop-blur-xl transition-colors hover:border-[#9275FF]/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Applied pipeline</span>
            <Briefcase className="h-4 w-4 text-[#9275FF]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-white">
              {appliedCount}
            </span>
            <span className="text-[11px] text-slate-400">
              {interviewCount} in interview
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setManageHistoryOpen(true)}
          className="group flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101827]/72 p-4 text-left backdrop-blur-xl transition-colors hover:border-[#55E6A5]/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Career growth</span>
            <TrendingUp className="h-4 w-4 text-[#55E6A5]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-[#55E6A5]">
              {overallStats.totalGrowthPct !== null ? (
                <AnimatedCounter
                  value={overallStats.totalGrowthPct}
                  prefix="+"
                  suffix="%"
                  reducedMotion={reducedMotion}
                />
              ) : '—'}
            </span>
            <span className="font-mono tabular-nums text-[11px] text-slate-300">
              {formatSalary(overallStats.currentSalary, currency, true)}
            </span>
          </div>
        </button>
      </section>

      {/* Row 3: Asymmetric Dashboard Core — Interactive Graph (Left) + Queue & Activity (Right) */}
      <section className={compact ? 'flex flex-col gap-4' : 'grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_375px]'}>
        {/* Left: Compact Interactive Career Journey Graph + Selected Milestone Bar */}
        <div className="flex flex-col gap-3 min-w-0">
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
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">
                    {selectedMilestone.insight}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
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
                  title="Edit history / private salary"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-white"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Actionable Command Stack */}
        <div className="flex flex-col gap-4">
          {/* Pending Approvals */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-4 backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-white">Pending approvals</h2>
              <button
                type="button"
                onClick={() => setActiveTab('applications')}
                className="text-[11px] font-medium text-[#4DA3FF] hover:underline"
              >
                Open center
              </button>
            </div>
            {pendingApprovals.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl bg-[#070B14]/60 px-3 py-3 text-xs text-slate-400">
                <CheckCircle2 className="h-4 w-4 text-[#55E6A5]" />
                <span>All prepared applications are reviewed.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {pendingApprovals.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setSelectedApplicationId(app.id);
                      setActiveTab('applications');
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

          {/* Recent Job Discoveries */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-4 backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-white">Recent discoveries</h2>
              <button
                type="button"
                onClick={() => setActiveTab('discovery')}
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
                      {formatSalaryRange(job.salaryMin, job.salaryMax, currency, true)} · {job.workMode}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#55E6A5] shrink-0">
                    {match.total}%
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-4 backdrop-blur-xl">
            <h2 className="mb-2.5 font-display text-sm font-bold text-white">Recent activity</h2>
            <div className="divide-y divide-white/[0.06]">
              {activityFeed.slice(0, 4).map((ev) => (
                <div key={ev.id} className="py-2 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium text-slate-200">{ev.title}</span>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">{ev.timestamp}</span>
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
