import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Kanban,
  List,
  Loader2,
  Lock,
  PauseCircle,
  PlayCircle,
  Receipt,
  ShieldCheck,
  Sparkles,
  Table as TableIcon,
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
import { safeExternalUrl } from '../../utils/resumeExport';
import { shortenHash } from '../../utils/crypto';
import { CompanyMark } from '../CompanyMark';

interface ApprovalCenterViewProps {
  isMobileMode?: boolean;
}

type ViewLayout = 'queue' | 'kanban' | 'table';

export function ApprovalCenterView({ isMobileMode = false }: ApprovalCenterViewProps) {
  const {
    applications,
    selectedApplicationId,
    setSelectedApplicationId,
    tailorApplicationWithAI,
    aiTailoringAppId,
    approveApplication,
    pauseApplicationForVerification,
    resumeApplicationAfterVerification,
    updateApplicationMeta,
    editApplicationContent,
    oneButtonApproveAndPack,
    setApplicationApprovalStatus,
    deleteApplication,
    updateApplicationStage,
    scoredJobs,
    profile,
    currency,
    privacyBlur,
    engineHealth,
    setActiveTab,
  } = useCareerStore();

  const [statusFilter, setStatusFilter] = useState<'All' | ApprovalStatus>('All');
  const [layout, setLayout] = useState<ViewLayout>('queue');
  const [showDiff, setShowDiff] = useState(false);

  const filtered = useMemo(
    () =>
      statusFilter === 'All'
        ? applications
        : applications.filter((a) => a.approvalStatus === statusFilter),
    [applications, statusFilter]
  );

  const active = filtered.find((a) => a.id === selectedApplicationId) ?? filtered[0] ?? null;
  const activeJobScored = useMemo(
    () => (active ? scoredJobs.find((s) => s.job.id === active.jobId) ?? null : null),
    [active, scoredJobs]
  );
  const activeApplyUrl = safeExternalUrl(active?.applyUrl ?? activeJobScored?.job.applyUrl);

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: applications.length };
    for (const s of APPROVAL_STATUS_TABS) {
      if (s !== 'All') map[s] = applications.filter((a) => a.approvalStatus === s).length;
    }
    return map;
  }, [applications]);

  const statusTone = (st: ApprovalStatus) => {
    switch (st) {
      case 'Approved': return 'text-[#36E0D0]';
      case 'Applied': return 'text-[#55E6A5]';
      case 'Paused Verification': return 'text-amber-300';
      case 'Pending review': return 'text-amber-200';
      case 'Rejected': return 'text-rose-400';
      case 'Expired': return 'text-slate-500';
      default: return 'text-[#4DA3FF]';
    }
  };

  const salaryClass = privacyBlur ? 'privacy-blur' : 'privacy-blur-active';

  return (
    <div className="flex flex-col gap-4">
      {/* Status Tabs + Queue/Kanban/Table View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Apply Bot status filter"
          className="custom-scroll flex flex-1 items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#101827]/70 p-1 backdrop-blur-md"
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
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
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

        {!isMobileMode && (
          <div className="flex items-center gap-0.5 rounded-xl border border-white/[0.08] bg-[#101827]/80 p-1">
            {[
              { id: 'queue' as const, label: 'Queue', icon: List },
              { id: 'kanban' as const, label: 'Kanban', icon: Kanban },
              { id: 'table' as const, label: 'Table', icon: TableIcon },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setLayout(v.id)}
                  className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                    layout === v.id ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{v.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/70 p-10 text-center">
          <p className="font-display text-base font-bold text-white">No application packs in &ldquo;{statusFilter}&rdquo;</p>
          <p className="mt-1 text-xs text-slate-400">
            Find live jobs matching your resume and click &ldquo;Prepare Preview in Apply Bot&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('jobs')}
            className="mt-4 h-9 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14]"
          >
            Find Jobs
          </button>
        </div>
      ) : layout === 'kanban' && !isMobileMode ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {APPLICATION_STAGES.map((stage) => {
            const colApps = filtered.filter((a) => a.stage === stage);
            return (
              <div key={stage} className="rounded-2xl border border-white/[0.08] bg-[#0D1526]/80 p-3">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{stage}</span>
                  <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {colApps.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {colApps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        setSelectedApplicationId(app.id);
                        setLayout('queue');
                      }}
                      className="w-full rounded-xl border border-white/[0.07] bg-[#101827] p-3 text-left transition-colors hover:border-[#4DA3FF]/45"
                    >
                      <p className="truncate text-xs font-bold text-white">{app.company}</p>
                      <p className="truncate text-[11px] text-slate-400">{app.role}</p>
                      <div className="mt-2 flex items-center justify-between text-[10px]">
                        <span className={statusTone(app.approvalStatus)}>{app.approvalStatus}</span>
                        <span className="font-mono text-[#55E6A5]">{app.matchScore}%</span>
                      </div>
                    </button>
                  ))}
                  {colApps.length === 0 && (
                    <p className="py-6 text-center text-[10px] text-slate-600">Empty</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : layout === 'table' && !isMobileMode ? (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0D1526]/85">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Company / Role</th>
                <th className="px-4 py-3">Fit</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">SHA-256</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Compensation</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <p className="font-bold text-white">{app.company}</p>
                    <p className="text-[11px] text-slate-400">{app.role}</p>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#55E6A5]">{app.matchScore}%</td>
                  <td className={`px-4 py-3 font-semibold ${statusTone(app.approvalStatus)}`}>{app.approvalStatus}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-slate-400">{shortenHash(app.sha256Hash)}</td>
                  <td className="px-4 py-3 text-slate-300">{app.stage}</td>
                  <td className={`px-4 py-3 font-mono text-slate-300 ${salaryClass}`}>
                    {formatSalaryRange(app.salaryMin, app.salaryMax, currency)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedApplicationId(app.id);
                        setLayout('queue');
                      }}
                      className="rounded-lg bg-[#4DA3FF]/15 px-2.5 py-1 text-[11px] font-semibold text-[#4DA3FF] hover:bg-[#4DA3FF]/25"
                    >
                      Open Pack
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={isMobileMode ? 'flex flex-col gap-4' : 'grid grid-cols-1 items-start gap-5 lg:grid-cols-[315px_minmax(0,1fr)]'}>
          {/* Queue List */}
          <div className="custom-scroll flex flex-col gap-2 lg:max-h-[680px] lg:overflow-y-auto lg:pr-1">
            {filtered.map((app) => {
              const sel = active?.id === app.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedApplicationId(app.id)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    sel ? 'border-[#4DA3FF]/50 bg-[#141E30]' : 'border-white/[0.07] bg-[#101827]/60 hover:border-white/15'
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
                      <span className={`font-medium ${statusTone(app.approvalStatus)}`}>{app.approvalStatus}</span>
                      <span className="font-mono text-[10px] text-slate-500">v{app.versionNumber}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail Preview, SHA-256 Lock, Verification Gate, CRM & Audit Receipt */}
          {active && (
            <section className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5 backdrop-blur-xl">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] pb-4">
                <div className="flex items-start gap-3">
                  <CompanyMark company={active.company} monogram={active.monogram} accentColor={active.accentColor} size="lg" />
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 font-mono text-[11px]">
                      <span className={statusTone(active.approvalStatus)}>{active.approvalStatus}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300">Pack v{active.versionNumber}</span>
                      {active.sha256Hash && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span className="inline-flex items-center gap-1 text-[#36E0D0]">
                            <Lock className="h-3 w-3" /> SHA-256: {shortenHash(active.sha256Hash)}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-0.5 font-display text-xl font-bold text-white">
                      {active.company} — {active.role}
                    </h2>
                    <p className="text-xs text-slate-400">
                      <span className={salaryClass}>{formatSalaryRange(active.salaryMin, active.salaryMax, currency)}</span>{' '}
                      · {active.workMode} · {active.location}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={aiTailoringAppId === active.id || !engineHealth.aiConfigured}
                    onClick={() => void tailorApplicationWithAI(active.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#9275FF]/45 bg-[#9275FF]/15 px-3 text-xs font-semibold text-white hover:bg-[#9275FF]/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {aiTailoringAppId === active.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[#C4B5FD]" />
                    )}
                    <span>AI Tailor</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void approveApplication(active.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#36E0D0]/45 bg-[#36E0D0]/12 px-3 text-xs font-semibold text-[#36E0D0] hover:bg-[#36E0D0]/20"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Lock SHA-256</span>
                  </button>

                  {active.approvalStatus !== 'Paused Verification' ? (
                    <button
                      type="button"
                      onClick={() => pauseApplicationForVerification(active.id, 'Email OTP')}
                      title="Simulate OTP/CAPTCHA verification pause"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-400/30 px-2.5 text-xs text-amber-300 hover:bg-amber-400/10"
                    >
                      <PauseCircle className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Pause OTP</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => resumeApplicationAfterVerification(active.id)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-400 px-3 text-xs font-bold text-[#060A14]"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>Resume</span>
                    </button>
                  )}

                  {active.approvalStatus !== 'Applied' && active.approvalStatus !== 'Rejected' && (
                    <button
                      type="button"
                      onClick={() => setApplicationApprovalStatus(active.id, 'Rejected')}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-xs text-slate-300 hover:border-rose-400/40 hover:text-rose-300"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Skip</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteApplication(active.id)}
                    aria-label="Delete application"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:border-rose-400/40 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {active.approvalStatus === 'Paused Verification' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
                  <span className="flex items-center gap-2">
                    <PauseCircle className="h-4 w-4 text-amber-400" />
                    Paused awaiting <strong>{active.pausedVerificationReason || 'OTP/CAPTCHA'}</strong> verification on employer portal.
                  </span>
                  <button
                    type="button"
                    onClick={() => resumeApplicationAfterVerification(active.id)}
                    className="rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-bold text-[#060A14]"
                  >
                    Mark Verified &amp; Resume
                  </button>
                </div>
              )}

              {active.approvalRevokedReason && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{active.approvalRevokedReason}</span>
                </div>
              )}

              {activeJobScored && (
                <div className="rounded-xl border border-white/[0.06] bg-[#070B14]/70 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">Resume match breakdown ({activeJobScored.match.total}%)</span>
                    <span className="text-[#55E6A5]">
                      Matched: {activeJobScored.match.matchedKeywords.slice(0, 5).join(', ') || '—'}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300">{activeJobScored.match.explanation}</p>
                </div>
              )}

              {/* Editable Bot Preview (editing revokes SHA-256 lock automatically!) */}
              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <label className="font-semibold text-slate-200">Tailored ATS Resume Summary</label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDiff((v) => !v)}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          showDiff
                            ? 'border-[#36E0D0]/50 bg-[#36E0D0]/15 text-[#36E0D0]'
                            : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                        }`}
                      >
                        {showDiff ? 'Hide Diff' : 'Compare Original vs. Tailored'}
                      </button>
                      <span className="text-[10px] text-slate-500">Editing revokes SHA-256 lock</span>
                    </div>
                  </div>
                  {showDiff && (
                    <div className="mb-2 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg border border-white/[0.08] bg-[#070B14]/80 p-2.5 text-[11px]">
                        <p className="mb-1 font-mono text-[10px] font-bold uppercase text-slate-500">
                          Original Master Summary
                        </p>
                        <p className="leading-relaxed text-slate-400">
                          {profile.summary || 'No master summary set yet.'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#36E0D0]/30 bg-[#36E0D0]/5 p-2.5 text-[11px]">
                        <p className="mb-1 font-mono text-[10px] font-bold uppercase text-[#36E0D0]">
                          Tailored (Highlighted New Terms)
                        </p>
                        <p className="leading-relaxed text-slate-200">
                          {(() => {
                            const origWords = new Set(
                              (profile.summary || '')
                                .toLowerCase()
                                .split(/\W+/)
                                .filter((w) => w.length > 2)
                            );
                            return active.tailoredSummary.split(/\s+/).map((word, idx) => {
                              const clean = word.toLowerCase().replace(/\W+/g, '');
                              const isNew = clean.length > 2 && !origWords.has(clean);
                              return (
                                <span
                                  key={`${idx}-${word}`}
                                  className={
                                    isNew
                                      ? 'rounded bg-[#55E6A5]/20 px-0.5 text-[#55E6A5]'
                                      : undefined
                                  }
                                >
                                  {word}{' '}
                                </span>
                              );
                            });
                          })()}
                        </p>
                      </div>
                    </div>
                  )}
                  <textarea
                    rows={3}
                    value={active.tailoredSummary}
                    onChange={(e) => editApplicationContent(active.id, { tailoredSummary: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs leading-relaxed text-slate-200 focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-200">
                    Cover Letter / Outreach Draft
                  </label>
                  <textarea
                    rows={4}
                    value={active.coverLetter}
                    onChange={(e) => editApplicationContent(active.id, { coverLetter: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs leading-relaxed text-slate-200 focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>

                {/* Recruiter CRM Notes & Follow-Up */}
                <div className="grid gap-2.5 rounded-xl border border-white/[0.06] bg-[#070B14]/60 p-3 sm:grid-cols-3">
                  <input
                    value={active.recruiterName || ''}
                    onChange={(e) => updateApplicationMeta(active.id, { recruiterName: e.target.value })}
                    placeholder="Recruiter name"
                    className="h-8 rounded-lg border border-white/10 bg-[#0D1424] px-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none"
                  />
                  <input
                    type="date"
                    value={active.followUpDate || ''}
                    onChange={(e) => updateApplicationMeta(active.id, { followUpDate: e.target.value })}
                    className="h-8 rounded-lg border border-white/10 bg-[#0D1424] px-2.5 text-xs text-white focus:outline-none"
                  />
                  <input
                    value={active.recruiterNotes || ''}
                    onChange={(e) => updateApplicationMeta(active.id, { recruiterNotes: e.target.value })}
                    placeholder="CRM follow-up notes…"
                    className="h-8 rounded-lg border border-white/10 bg-[#0D1424] px-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Permanent Audit Receipt */}
              {active.auditReceipt && (
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/8 p-3.5 text-[11px] text-emerald-100">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#55E6A5]">
                      <Receipt className="h-3.5 w-3.5" />
                      Audit Receipt: {active.auditReceipt.receiptId}
                    </span>
                    <span className="text-[10px] text-emerald-200/80">
                      Hash: {shortenHash(active.auditReceipt.sha256Hash)}
                    </span>
                  </div>
                  <p className="mt-1 text-emerald-100/85">
                    v{active.auditReceipt.versionNumber} exported as <code>{active.auditReceipt.fileName}</code> · {active.auditReceipt.note}
                  </p>
                </div>
              )}

              {/* One-Button Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={active.approvalStatus === 'Paused Verification'}
                    onClick={() => oneButtonApproveAndPack(active.id)}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#4DA3FF] px-5 text-xs font-bold text-[#060A14] transition-colors hover:bg-[#6CB5FF] disabled:opacity-45"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {active.approvalStatus === 'Applied'
                        ? `Re-Download Tailored Pack (v${active.versionNumber})`
                        : `Approve, Download ATS Resume & Issue Receipt`}
                    </span>
                  </button>

                  {activeApplyUrl && (
                    <a
                      href={activeApplyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#55E6A5]/45 bg-[#55E6A5]/12 px-4 text-xs font-semibold text-[#55E6A5] hover:bg-[#55E6A5]/20"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open Employer Portal</span>
                    </a>
                  )}
                </div>

                {active.approvalStatus === 'Applied' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-[#55E6A5]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Applied {active.appliedAt ?? ''}
                    </span>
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
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#55E6A5] px-3 text-xs font-bold text-[#060A14] hover:bg-[#76EBB6]"
                      >
                        <span>Offer Accepted</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
