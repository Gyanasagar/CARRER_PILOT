import { useState } from 'react';
import {
  ArrowRight,
  Award,
  Calculator,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  KeyRound,
  Mail,
  Pencil,
  Send,
  Sparkles,
  TrainFront,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCareerStore } from '../../store/useCareerStore';
import { formatDateRange, formatSalary, formatSalaryRange } from '../../data/sampleData';
import { CareerJourneyGraph } from '../graph/CareerJourneyGraph';
import { CompanyMark } from '../CompanyMark';
import { FormFillKitCard } from '../common/FormFillKitCard';
import { SalaryEstimatorCard } from '../common/SalaryEstimatorCard';

interface HomeDashboardViewProps {
  compact?: boolean;
  onMilestoneTap?: (idx: number) => void;
}

export function HomeDashboardView({ compact = false, onMilestoneTap }: HomeDashboardViewProps) {
  const { isCloudConnected, authBusy, signInWithGoogle } = useAuth();
  const {
    profile,
    milestones,
    metrics,
    selectedMilestoneIndex,
    filteredJobs,
    liveJobs,
    jobFeedMode,
    applications,
    activeAcceptedOffer,
    unreadReplyCount,
    companyReplies,
    openReplyInboxForApp,
    openApplicationsAt,
    currency,
    isSampleData,
    setActiveTab,
    setImportModalOpen,
    setManageHistoryOpen,
    setResumeSubTabRequest,
    openPreflightForJob,
    draftResumeAudit,
    overdueFollowUps,
  } = useCareerStore();

  const [homeUtility, setHomeUtility] = useState<'none' | 'vault' | 'salary'>('none');

  const currentRole = milestones.find((m) => m.isCurrent) ?? milestones[milestones.length - 1] ?? null;
  const selectedMilestone = milestones[selectedMilestoneIndex] ?? currentRole;
  const selectedMetrics = metrics[selectedMilestoneIndex] ?? null;

  const waitingReplyApps = applications.filter(
    (a) => a.approvalStatus === 'Applied' && a.stage === 'Applied'
  );
  const approvedApps = applications.filter(
    (a) => a.approvalStatus === 'Applied' && a.stage === 'Screening'
  );
  const interviewApps = applications.filter(
    (a) => a.approvalStatus === 'Applied' && a.stage === 'Interview'
  );
  const openOffers = applications.filter(
    (a) => a.approvalStatus === 'Applied' && (a.stage === 'Offer' || a.stage === 'Offer Accepted')
  );
  const pendingDecisionOffer = openOffers.find((a) => a.stage === 'Offer') ?? null;
  const appliedTotal = applications.filter((a) => a.approvalStatus === 'Applied').length;

  const latestUnreadReply = companyReplies.find((r) => !r.read && !r.actioned) ?? null;

  const avgFit =
    filteredJobs.length > 0
      ? Math.round(filteredJobs.reduce((s, x) => s + x.match.total, 0) / filteredJobs.length)
      : 0;
  const topMatches = filteredJobs.slice(0, 5);
  const firstName = (profile.fullName || '').split(' ')[0] || 'there';

  const journeySteps = [
    {
      id: 'discover',
      step: '1',
      label: 'Discover',
      sub: 'Find matched roles',
      count: filteredJobs.length,
      icon: Globe,
      color: 'text-[#4DA3FF]',
      ring: 'hover:border-[#4DA3FF]/45 hover:bg-[#101E38]',
      onClick: () => setActiveTab('jobs'),
    },
    {
      id: 'applied',
      step: '2',
      label: 'Applied',
      sub: 'Waiting for reply',
      count: waitingReplyApps.length,
      icon: Send,
      color: 'text-[#818CF8]',
      ring: 'hover:border-indigo-400/45 hover:bg-[#161A35]',
      onClick: () => openApplicationsAt('applied'),
    },
    {
      id: 'approved',
      step: '3',
      label: 'Approved',
      sub: 'Company shortlisted',
      count: approvedApps.length,
      icon: CheckCircle2,
      color: 'text-[#36E0D0]',
      ring: 'hover:border-[#36E0D0]/45 hover:bg-[#0D2126]',
      onClick: () => openApplicationsAt('approved'),
    },
    {
      id: 'interview',
      step: '4',
      label: 'Interview',
      sub: 'Update round result',
      count: interviewApps.length,
      icon: UserCheck,
      color: 'text-amber-300',
      ring: 'hover:border-amber-300/45 hover:bg-[#211C12]',
      onClick: () => openApplicationsAt('interviews'),
    },
    {
      id: 'offer',
      step: '5',
      label: 'One Offer',
      sub: activeAcceptedOffer ? activeAcceptedOffer.company : 'Accept only one',
      count: openOffers.length,
      icon: Award,
      color: 'text-[#55E6A5]',
      ring: 'hover:border-[#55E6A5]/45 hover:bg-[#0D221D]',
      onClick: () => openApplicationsAt('offers', pendingDecisionOffer?.id ?? activeAcceptedOffer?.id ?? null),
    },
  ];

  const quickTools = [
    {
      label: draftResumeAudit ? `Draft Audit (${draftResumeAudit.scoreBefore}→${draftResumeAudit.scoreAfter})` : 'Resume Audit',
      hint: draftResumeAudit ? `${draftResumeAudit.issues.length} flaws found & fixed` : 'Auto-runs on upload',
      icon: Sparkles,
      accent: 'text-[#55E6A5]',
      bg: 'from-[#0D211B] to-[#0E1422]',
      onClick: () => {
        setResumeSubTabRequest('ai-tools');
        setActiveTab('resume');
      },
    },
    {
      label: '3D Career Train',
      hint: `${milestones.filter((m) => m.employmentType !== 'Employment Break').length} real company stations`,
      icon: TrainFront,
      accent: 'text-[#36E0D0]',
      bg: 'from-[#0D2024] to-[#0E1422]',
      onClick: () => {
        setResumeSubTabRequest('portfolio');
        setActiveTab('resume');
      },
    },
    {
      label: overdueFollowUps.length > 0 ? `${overdueFollowUps.length} Follow-Ups Due` : 'Follow-Up Tracker',
      hint: overdueFollowUps.length > 0 ? '3-day polite Gmail nudge ready' : 'All caught up',
      icon: Clock,
      accent: overdueFollowUps.length > 0 ? 'text-amber-300' : 'text-[#4DA3FF]',
      bg: overdueFollowUps.length > 0 ? 'from-[#241B10] to-[#0E1422]' : 'from-[#101D36] to-[#0E1422]',
      onClick: () => openApplicationsAt('applied'),
    },
    {
      label: 'Form-Fill Kit',
      hint: homeUtility === 'vault' ? 'Click to collapse vault' : '1-click copy saved resume info',
      icon: KeyRound,
      accent: 'text-[#C4B5FD]',
      bg: 'from-[#191632] to-[#0E1422]',
      onClick: () => setHomeUtility((u) => (u === 'vault' ? 'none' : 'vault')),
    },
    {
      label: 'Salary Estimator',
      hint: homeUtility === 'salary' ? 'Click to collapse estimator' : 'Private band (Fresher → CEO)',
      icon: Calculator,
      accent: 'text-[#55E6A5]',
      bg: 'from-[#0F2120] to-[#0E1422]',
      onClick: () => setHomeUtility((u) => (u === 'salary' ? 'none' : 'salary')),
    },
    {
      label: 'Resume Studio',
      hint: 'Edit profile & PDF export',
      icon: FileText,
      accent: 'text-[#4DA3FF]',
      bg: 'from-[#101D36] to-[#0E1422]',
      onClick: () => {
        setResumeSubTabRequest('studio');
        setActiveTab('resume');
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Honest Google Auth Connect Banner when in Demo Sandbox */}
      {!isCloudConnected && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4DA3FF]/35 bg-gradient-to-r from-[#11203B] via-[#0E182E] to-[#0C1322] px-5 py-3.5 shadow-[0_12px_36px_rgba(77,163,255,0.12)]">
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-white">
              You are in Demo Sandbox — Google account not connected yet
            </p>
            <p className="text-xs text-slate-300">
              Sign in with Google to save your resume, job applications, and replies privately in the cloud.
            </p>
          </div>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void signInWithGoogle()}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-slate-900 shadow transition-transform hover:-translate-y-0.5 hover:bg-slate-100 disabled:opacity-60"
          >
            <span>{authBusy ? 'Connecting…' : 'Connect Google'}</span>
          </button>
        </div>
      )}

      {/* Hero Greeting + Actions */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            {jobFeedMode === 'live' && liveJobs.length > 0
              ? `${liveJobs.length} live jobs ready`
              : `${filteredJobs.length} preview roles matched`}
            <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
            <span className="tabular-nums text-[#55E6A5]">{avgFit}% avg fit</span>
            <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
            <span className="tabular-nums text-slate-300">{appliedTotal} active applied</span>
            {isSampleData && (
              <>
                <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
                <span className="text-amber-300/90">Sample profile</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openReplyInboxForApp(null)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/12 bg-[#0F182A] px-3.5 text-xs font-medium text-white transition-all hover:-translate-y-0.5 hover:border-[#4DA3FF]/45"
          >
            <Mail className="h-3.5 w-3.5 text-[#4DA3FF]" />
            <span>Replies</span>
            {unreadReplyCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#060A14]">
                {unreadReplyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] transition-all hover:-translate-y-0.5 hover:bg-[#6CB5FF]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Resume</span>
          </button>
        </div>
      </section>

      {/* Interactive 5-Step Journey Flow ("How this app works" visually in 5 seconds) */}
      <section aria-label="Application journey flow" className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#0F172A] to-[#0B101C] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-xs font-semibold text-white">
            Your Job Search Flow — click any stage to jump in
          </p>
          <span className="text-[11px] text-slate-400">
            One-click apply · wait for reply · one accepted offer
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {journeySteps.map((node) => {
            const Icon = node.icon;
            return (
              <button
                key={node.id}
                type="button"
                onClick={node.onClick}
                className={`group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0B1220]/90 p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${node.ring}`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                    <span className="font-mono text-[10px] text-slate-500">0{node.step}</span>
                    <span>{node.label}</span>
                  </span>
                  <Icon className={`h-4 w-4 ${node.color}`} />
                </div>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <span className={`font-mono text-2xl font-bold tabular-nums ${node.color}`}>
                    {node.count}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-300" />
                </div>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">{node.sub}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Popping Offer Banner OR New Company Reply Card */}
      {pendingDecisionOffer ? (
        <button
          type="button"
          onClick={() => openApplicationsAt('offers', pendingDecisionOffer.id)}
          className="animate-offer-float flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/40 bg-gradient-to-r from-[#241C0E] to-[#111927] px-5 py-4 text-left shadow-[0_14px_38px_rgba(251,191,36,0.14)] transition-colors hover:border-amber-300/60"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <Award className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-white">
                Offer waiting from {pendingDecisionOffer.company}!
              </p>
              <p className="truncate text-xs text-amber-100/80">
                {pendingDecisionOffer.role} · Tap to accept (fireworks!) or decline
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-[#060A14]">
            <span>Review Offer</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>
      ) : latestUnreadReply ? (
        <button
          type="button"
          onClick={() => openReplyInboxForApp(null)}
          className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4DA3FF]/35 bg-gradient-to-r from-[#111E36] to-[#0D1628] px-5 py-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#4DA3FF]/55"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4DA3FF]/15 text-[#4DA3FF]">
              <Mail className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-white">
                New reply from {latestUnreadReply.company}: {latestUnreadReply.subject}
              </p>
              <p className="truncate text-xs text-slate-300">
                {latestUnreadReply.message}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#4DA3FF] px-3.5 py-2 text-xs font-bold text-[#060A14]">
            <span>Open Inbox</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>
      ) : null}

      {/* Main 2-column workspace: Career Graph + Matches / Waiting Replies */}
      <section
        className={
          compact
            ? 'flex flex-col gap-5'
            : 'grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_360px]'
        }
      >
        <div className="flex min-w-0 flex-col gap-5">
          <CareerJourneyGraph compact={compact} onMilestoneTap={onMilestoneTap} />

          {selectedMilestone && !compact && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <CompanyMark
                  company={selectedMilestone.company}
                  monogram={selectedMilestone.monogram}
                  accentColor={selectedMilestone.accentColor}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs text-slate-300">
                    <span className="font-semibold text-white">{selectedMilestone.company}</span>
                    <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                    <span>{selectedMilestone.role}</span>
                    <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {formatDateRange(selectedMilestone, true)}
                    </span>
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {selectedMilestone.insight}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-mono text-sm font-semibold tabular-nums text-white">
                  {formatSalary(selectedMilestone.salary, currency, true)}
                  {selectedMetrics?.growthPercent !== null &&
                    selectedMetrics?.growthPercent !== undefined && (
                      <span className="ml-2 text-xs text-[#55E6A5]">
                        +{selectedMetrics.growthPercent}%
                      </span>
                    )}
                </span>
                <button
                  type="button"
                  onClick={() => setManageHistoryOpen(true)}
                  aria-label="Edit career history"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Interactive Command Tiles */}
          {!compact && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {quickTools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.label}
                      type="button"
                      onClick={tool.onClick}
                      className={`group flex flex-col items-start gap-2 rounded-2xl border border-white/[0.08] bg-gradient-to-br ${tool.bg} p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <Icon className={`h-4 w-4 ${tool.accent}`} />
                        <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                      </div>
                      <div>
                        <p className="font-display text-xs font-semibold text-white">{tool.label}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">{tool.hint}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {homeUtility === 'vault' && <FormFillKitCard />}
              {homeUtility === 'salary' && <SalaryEstimatorCard />}
            </div>
          )}
        </div>

        {/* Right panel: Top Matches + Waiting for Reply */}
        <div className="flex flex-col gap-6 rounded-2xl border border-white/[0.08] bg-[#0E1422] p-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-white">Top matches</h2>
              <button
                type="button"
                onClick={() => setActiveTab('jobs')}
                className="text-[11px] font-medium text-[#4DA3FF] hover:text-[#7EC0FF]"
              >
                Explore all
              </button>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Preview once and apply in one click.
            </p>
            <div className="mt-3 divide-y divide-white/[0.06]">
              {topMatches.map(({ job, match }) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => openPreflightForJob(job.id)}
                  className="flex w-full items-center gap-3 rounded-lg py-2.5 text-left transition-all duration-150 hover:bg-white/[0.04] hover:px-1.5"
                >
                  <CompanyMark
                    company={job.company}
                    monogram={job.monogram}
                    accentColor={job.accentColor}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-white">{job.role}</p>
                    <p className="truncate text-[11px] text-slate-400">
                      {job.company}
                      <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                      {job.salaryDisclosed !== false
                        ? formatSalaryRange(job.salaryMin, job.salaryMax, currency, true)
                        : 'Undisclosed'}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#55E6A5]">
                    {match.total}%
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/[0.07] pt-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-white">Waiting for reply</h2>
              <button
                type="button"
                onClick={() => openApplicationsAt('applied')}
                className="text-[11px] font-medium text-slate-400 hover:text-white"
              >
                Open tracker
              </button>
            </div>
            <div className="mt-2.5 divide-y divide-white/[0.06]">
              {waitingReplyApps.slice(0, 4).map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => openApplicationsAt('applied', app.id)}
                  className="flex w-full items-center gap-3 rounded-lg py-2.5 text-left transition-all duration-150 hover:bg-white/[0.04] hover:px-1.5"
                >
                  <CompanyMark
                    company={app.company}
                    monogram={app.monogram}
                    accentColor={app.accentColor}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-white">{app.company}</p>
                    <p className="truncate text-[11px] text-slate-400">{app.role}</p>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-indigo-300">
                    Waiting
                  </span>
                </button>
              ))}
              {waitingReplyApps.length === 0 && (
                <p className="py-3 text-xs text-slate-500">
                  No applications waiting on replies right now.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
