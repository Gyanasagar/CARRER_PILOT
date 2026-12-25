import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  APPLICATION_STAGES,
  APPROVAL_STATUS_TABS,
  type ApplicationStage,
  type ApprovalStatus,
} from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { formatSalaryRange } from '../../data/sampleData';
import { CompanyMark } from '../CompanyMark';

interface ApprovalCenterViewProps {
  isMobileMode?: boolean;
}

export function ApprovalCenterView({ isMobileMode = false }: ApprovalCenterViewProps) {
  const {
    applications,
    selectedApplicationId,
    setSelectedApplicationId,
    approveApplication,
    editApplicationContent,
    submitApprovedApplication,
    setApplicationApprovalStatus,
    deleteApplication,
    updateApplicationStage,
    scoredJobs,
    currency,
    setActiveTab,
  } = useCareerStore();

  const [statusFilter, setStatusFilter] = useState<'All' | ApprovalStatus>('All');

  const filtered = useMemo(
    () =>
      statusFilter === 'All'
        ? applications
        : applications.filter((a) => a.approvalStatus === statusFilter),
    [applications, statusFilter]
  );

  const active =
    filtered.find((a) => a.id === selectedApplicationId) ?? filtered[0] ?? null;

  const activeJobScored = useMemo(
    () => (active ? scoredJobs.find((s) => s.job.id === active.jobId) ?? null : null),
    [active, scoredJobs]
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: applications.length };
    for (const s of APPROVAL_STATUS_TABS) {
      if (s !== 'All') map[s] = applications.filter((a) => a.approvalStatus === s).length;
    }
    return map;
  }, [applications]);

  const isVersionApproved =
    active !== null &&
    active.approvalStatus === 'Approved' &&
    active.approvedVersion === active.versionNumber;

  const statusTone = (st: ApprovalStatus) => {
    switch (st) {
      case 'Approved': return 'text-[#36E0D0]';
      case 'Applied': return 'text-[#55E6A5]';
      case 'Pending review': return 'text-amber-300';
      case 'Rejected': return 'text-rose-400';
      case 'Expired': return 'text-slate-500';
      default: return 'text-[#4DA3FF]';
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 6-State Filter Bar */}
      <div
        role="tablist"
        aria-label="Application approval states"
        className="custom-scroll flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#101827]/70 p-1 backdrop-blur-md"
      >
        {APPROVAL_STATUS_TABS.map((tab) => {
          const act = statusFilter === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={act}
              onClick={() => setStatusFilter(tab)}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                act
                  ? 'bg-[#4DA3FF]/18 text-white ring-1 ring-[#4DA3FF]/45'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              <span>{tab}</span>
              <span className="font-mono text-[10px] opacity-75">{counts[tab] ?? 0}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/70 p-10 text-center">
          <p className="font-display text-base font-bold text-white">No applications in &ldquo;{statusFilter}&rdquo;</p>
          <p className="mt-1 text-xs text-slate-400">
            Discover matching roles and prepare an application pack to review here.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('discovery')}
            className="mt-4 h-9 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14]"
          >
            Go to Discovery
          </button>
        </div>
      ) : (
        <div className={isMobileMode ? 'flex flex-col gap-4' : 'grid grid-cols-1 items-start gap-5 lg:grid-cols-[330px_minmax(0,1fr)]'}>
          {/* Left Queue */}
          <div className="custom-scroll flex flex-col gap-2 lg:max-h-[650px] lg:overflow-y-auto lg:pr-1">
            {filtered.map((app) => {
              const sel = active?.id === app.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedApplicationId(app.id)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    sel
                      ? 'border-[#4DA3FF]/50 bg-[#141E30]'
                      : 'border-white/[0.07] bg-[#101827]/60 hover:border-white/15'
                  }`}
                >
                  <CompanyMark company={app.company} monogram={app.monogram} accentColor={app.accentColor} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-display text-sm font-bold text-white">{app.company}</span>
                      <span className="font-mono text-[11px] font-semibold text-[#55E6A5]">{app.matchScore}%</span>
                    </div>
                    <p className="truncate text-xs text-slate-300">{app.role}</p>
                    <div className="mt-1 flex items-center justify-between text-[11px]">
                      <span className={`font-medium ${statusTone(app.approvalStatus)}`}>
                        {app.approvalStatus}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">v{app.versionNumber}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Approval & Exact-Version Preview Pane */}
          {active && (
            <section className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5 backdrop-blur-xl">
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] pb-4">
                <div className="flex items-start gap-3">
                  <CompanyMark company={active.company} monogram={active.monogram} accentColor={active.accentColor} size="lg" />
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono">
                      <span className={statusTone(active.approvalStatus)}>{active.approvalStatus}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-300">Version v{active.versionNumber}</span>
                      {active.approvedVersion === active.versionNumber && (
                        <>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[#36E0D0]">
                            <Lock className="h-3 w-3" /> Locked & approved
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-0.5 font-display text-xl font-bold text-white">
                      {active.company} — {active.role}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {formatSalaryRange(active.salaryMin, active.salaryMax, currency)} · {active.workMode} · {active.location} · {active.channel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {active.approvalStatus !== 'Applied' && active.approvalStatus !== 'Rejected' && (
                    <button
                      type="button"
                      onClick={() => setApplicationApprovalStatus(active.id, 'Rejected')}
                      title="Reject application"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-xs text-slate-300 hover:border-rose-400/40 hover:text-rose-300"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteApplication(active.id)}
                    aria-label="Delete application"
                    title="Delete record"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:border-rose-400/40 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Revocation warning if user edited after approval */}
              {active.approvalRevokedReason && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{active.approvalRevokedReason}</span>
                </div>
              )}

              {/* Match Explanation */}
              {activeJobScored && (
                <div className="rounded-xl border border-white/[0.06] bg-[#070B14]/70 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      Transparent match explanation ({activeJobScored.match.total}%)
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Skills {activeJobScored.match.skillsScore} · Exp {activeJobScored.match.experienceScore} · Role {activeJobScored.match.roleScore} · Mode {activeJobScored.match.locationScore} · Comp {activeJobScored.match.compensationScore}
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-300">{activeJobScored.match.explanation}</p>
                </div>
              )}

              {/* Editable Tailored Resume Summary (Editing revokes approval automatically!) */}
              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label className="font-semibold text-slate-200">Tailored resume summary ({active.resumeVersion})</label>
                    <span className="text-[10px] text-slate-500">Editing revokes existing approval</span>
                  </div>
                  <textarea
                    rows={3}
                    value={active.tailoredSummary}
                    onChange={(e) => editApplicationContent(active.id, { tailoredSummary: e.target.value })}
                    disabled={active.approvalStatus === 'Applied'}
                    className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs leading-relaxed text-slate-200 focus:border-[#4DA3FF] focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-200">
                    Cover letter / recruiter outreach
                  </label>
                  <textarea
                    rows={5}
                    value={active.coverLetter}
                    onChange={(e) => editApplicationContent(active.id, { coverLetter: e.target.value })}
                    disabled={active.approvalStatus === 'Applied'}
                    className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs leading-relaxed text-slate-200 focus:border-[#4DA3FF] focus:outline-none disabled:opacity-60"
                  />
                </div>

                {active.formResponses.length > 0 && (
                  <div className="space-y-2.5 border-t border-white/[0.06] pt-3">
                    <p className="text-xs font-semibold text-slate-200">Verified form responses</p>
                    {active.formResponses.map((fr, idx) => (
                      <div key={idx}>
                        <p className="mb-1 text-[11px] text-slate-400">{fr.question}</p>
                        <input
                          type="text"
                          value={fr.answer}
                          disabled={active.approvalStatus === 'Applied'}
                          onChange={(e) => {
                            const updated = active.formResponses.map((item, i) =>
                              i === idx ? { ...item, answer: e.target.value } : item
                            );
                            editApplicationContent(active.id, { formResponses: updated });
                          }}
                          className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-slate-200 focus:border-[#4DA3FF] focus:outline-none disabled:opacity-60"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Footer: Explicit Approval -> Authorized Submission OR Post-Apply Pipeline Stage */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                {active.approvalStatus === 'Applied' ? (
                  <>
                    <div className="flex items-center gap-2 text-xs text-[#55E6A5]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        Submitted {active.appliedAt ?? ''} · Pipeline stage:
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={active.stage}
                        onChange={(e) => updateApplicationStage(active.id, e.target.value as ApplicationStage)}
                        className="h-9 rounded-lg border border-white/12 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                      >
                        {APPLICATION_STAGES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                      {active.stage !== 'Offer Accepted' && (
                        <button
                          type="button"
                          onClick={() => updateApplicationStage(active.id, 'Offer Accepted')}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#55E6A5] px-3.5 text-xs font-bold text-[#060A14] hover:bg-[#76EBB6]"
                        >
                          <span>Mark Offer Accepted</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-slate-400">
                      Never submitted without your explicit approval of v{active.versionNumber}.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => approveApplication(active.id)}
                        disabled={isVersionApproved}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#36E0D0]/45 bg-[#36E0D0]/12 px-4 text-xs font-semibold text-[#36E0D0] transition-colors hover:bg-[#36E0D0]/22 disabled:opacity-50"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>{isVersionApproved ? `v${active.versionNumber} Approved` : `Approve v${active.versionNumber}`}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => submitApprovedApplication(active.id)}
                        disabled={!isVersionApproved}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] transition-colors hover:bg-[#6CB5FF] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Authorize & Submit</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
