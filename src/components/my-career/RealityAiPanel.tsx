import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Loader2,
  Scale,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { runRealityCheckViaAI } from '../../services/aiService';
import type { RealityCheckResult } from '../../types/career';
import { formatSalaryRange } from '../../data/sampleData';

export function RealityAiPanel() {
  const {
    profile,
    milestones,
    scoredJobs,
    currency,
    privacyBlur,
    realityTargetJobIds,
    setRealityTargetJobIds,
    prepareApplicationForJob,
    setActiveTab,
  } = useCareerStore();

  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (realityTargetJobIds.length > 0) return realityTargetJobIds.slice(0, 3);
    return scoredJobs.slice(0, 1).map((s) => s.job.id);
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RealityCheckResult | null>(null);

  useEffect(() => {
    if (realityTargetJobIds.length > 0) {
      setSelectedIds(realityTargetJobIds.slice(0, 3));
      setResult(null);
      setRealityTargetJobIds([]);
    }
  }, [realityTargetJobIds, setRealityTargetJobIds]);

  const selectedScored = useMemo(
    () => scoredJobs.filter((s) => selectedIds.includes(s.job.id)).slice(0, 3),
    [scoredJobs, selectedIds]
  );

  const toggleJob = (jobId: string) => {
    setResult(null);
    setSelectedIds((prev) => {
      if (prev.includes(jobId)) {
        return prev.length === 1 ? prev : prev.filter((id) => id !== jobId);
      }
      if (prev.length >= 3) return [...prev.slice(1), jobId];
      return [...prev, jobId];
    });
  };

  const handleAnalyze = async () => {
    if (selectedScored.length === 0 || busy) return;
    setBusy(true);
    try {
      const res = await runRealityCheckViaAI({
        profile,
        milestones,
        jobs: selectedScored.map((s) => ({
          id: s.job.id,
          company: s.job.company,
          role: s.job.role,
          location: s.job.location,
          workMode: s.job.workMode,
          salaryMin: s.job.salaryMin,
          salaryMax: s.job.salaryMax,
          requiredSkills: s.job.requiredSkills,
          match: s.match,
        })),
      });
      setResult(res);
    } finally {
      setBusy(false);
    }
  };

  const winnerScored = result?.recommendedJobId
    ? selectedScored.find((s) => s.job.id === result.recommendedJobId) ?? selectedScored[0]
    : selectedScored[0];

  const verdictColor =
    result?.verdict === 'Apply Now' || result?.verdict === 'Pick Winner'
      ? 'border-[#55E6A5]/45 bg-[#55E6A5]/12 text-[#55E6A5]'
      : result?.verdict === 'Stretch Bet'
        ? 'border-amber-400/45 bg-amber-400/12 text-amber-300'
        : 'border-rose-400/45 bg-rose-500/12 text-rose-300';

  const salaryClass = privacyBlur ? 'privacy-blur' : 'privacy-blur-active';

  return (
    <section className="rounded-2xl border border-[#9275FF]/35 bg-gradient-to-br from-[#131830]/90 via-[#0F172A]/95 to-[#0D1A2B]/90 p-5 shadow-xl">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#C4B5FD]">
            <BrainCircuit className="h-3.5 w-3.5 text-[#A78BFA]" />
            <span>Reality AI · Brutally Honest Decision Engine</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-white">
            Should I apply — or which role should I choose?
          </h2>
          <p className="text-xs text-slate-400">
            Select 1 role for a candid go/no-go verdict, or pick 2–3 jobs to compare head-to-head.
          </p>
        </div>
        <button
          type="button"
          disabled={busy || selectedScored.length === 0}
          onClick={() => void handleAnalyze()}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#9275FF] to-[#36E0D0] px-5 text-xs font-bold text-[#060A14] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : selectedScored.length > 1 ? <Scale className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
          <span>
            {busy
              ? 'Weighing Reality…'
              : selectedScored.length > 1
                ? `Compare ${selectedScored.length} Roles Honestly`
                : 'Give Me the Honest Verdict'}
          </span>
        </button>
      </div>

      {/* Role Selector (Pick 1 to 3) */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {scoredJobs.slice(0, 10).map(({ job, match }) => {
          const active = selectedIds.includes(job.id);
          return (
            <button
              key={job.id}
              type="button"
              onClick={() => toggleJob(job.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-[#36E0D0]/60 bg-[#36E0D0]/15 text-white'
                  : 'border-white/10 bg-[#070B14]/70 text-slate-400 hover:border-white/25 hover:text-slate-200'
              }`}
            >
              <span className="font-semibold">{job.company}</span>
              <span className="text-slate-400">· {job.role.slice(0, 22)}</span>
              <span className="font-mono text-[10px] text-[#55E6A5]">{match.total}%</span>
            </button>
          );
        })}
      </div>

      {/* Comparison Strip when 2-3 roles chosen */}
      {selectedScored.length > 1 && (
        <div className="mb-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {selectedScored.map(({ job, match }) => {
            const isWinner = result?.recommendedJobId === job.id;
            return (
              <div
                key={job.id}
                className={`rounded-xl border p-3 text-xs ${
                  isWinner
                    ? 'border-[#55E6A5]/55 bg-[#55E6A5]/10'
                    : 'border-white/[0.08] bg-[#070B14]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-display font-bold text-white">{job.company}</span>
                  {isWinner && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#55E6A5]">
                      <Trophy className="h-3 w-3" /> Winner
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-slate-400">{job.role}</p>
                <div className="mt-2 flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#55E6A5]">{match.total}% fit</span>
                  <span className={`text-slate-300 ${salaryClass}`}>
                    {job.salaryDisclosed !== false
                      ? formatSalaryRange(job.salaryMin, job.salaryMax, currency)
                      : 'Undisclosed'}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  {job.workMode} · Gaps: {match.missingKeywords.slice(0, 2).join(', ') || 'None'}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Honest Verdict Output */}
      {result && (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#070B14]/85 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`rounded-md border px-2.5 py-1 text-[11px] font-bold ${verdictColor}`}>
                {result.verdict}
              </span>
              <span className="font-mono text-[11px] text-slate-300">
                Confidence: <strong className="text-white">{result.confidence}%</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
              <Clock className="h-3 w-3 text-[#36E0D0]" />
              <span>{result.timeToReady}</span>
              <span aria-hidden="true">·</span>
              <span>{result.source === 'gemini' ? 'Gemini AI' : 'Local Engine'}</span>
            </div>
          </div>

          <p className="font-display text-sm font-bold text-white">{result.headline}</p>
          <p className="leading-relaxed text-slate-300">{result.honestSummary}</p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#55E6A5]/20 bg-[#55E6A5]/6 p-3">
              <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#55E6A5]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Green Flags
              </p>
              <ul className="space-y-1 text-[11px] text-slate-200">
                {result.greenFlags.map((g, i) => (
                  <li key={i}>• {g}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/6 p-3">
              <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" /> Honest Blind Spots &amp; Red Flags
              </p>
              <ul className="space-y-1 text-[11px] text-slate-200">
                {result.redFlags.map((r, i) => (
                  <li key={i}>• {r}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5">
            <p className="flex-1 text-[11px] text-slate-200">
              <strong className="text-[#36E0D0]">Next best move: </strong>
              {result.nextBestAction}
            </p>
            {winnerScored && result.verdict !== 'Skip / Low ROI' && (
              <button
                type="button"
                onClick={() => {
                  prepareApplicationForJob(winnerScored.job.id);
                  setActiveTab('apply-bot');
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#4DA3FF] px-3 text-[11px] font-bold text-[#060A14] hover:bg-[#6CB5FF]"
              >
                <span>Open {winnerScored.job.company}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
