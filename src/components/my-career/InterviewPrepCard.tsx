import { useMemo, useState } from 'react';
import { Loader2, MessageSquareText, Sparkles } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { generateInterviewPrepViaAI } from '../../services/aiService';
import type { InterviewPrepResult } from '../../types/career';

export function InterviewPrepCard() {
  const { profile, milestones, scoredJobs } = useCareerStore();
  const [selectedJobId, setSelectedJobId] = useState(scoredJobs[0]?.job.id ?? '');
  const [busy, setBusy] = useState(false);
  const [prep, setPrep] = useState<InterviewPrepResult | null>(null);

  const selectedScored = useMemo(
    () => scoredJobs.find((s) => s.job.id === selectedJobId) ?? scoredJobs[0] ?? null,
    [scoredJobs, selectedJobId]
  );

  const handleGenerate = async () => {
    if (!selectedScored || busy) return;
    setBusy(true);
    try {
      const res = await generateInterviewPrepViaAI({
        job: {
          company: selectedScored.job.company,
          role: selectedScored.job.role,
          requiredSkills: selectedScored.job.requiredSkills,
          jdSummary: selectedScored.job.jdSummary,
        },
        profile,
        milestones,
      });
      setPrep(res);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-white">AI Interview Coach</h2>
          <p className="text-xs text-slate-400">
            5 targeted interview questions &amp; answer angles grounded in your real work history.
          </p>
        </div>
        <MessageSquareText className="h-5 w-5 text-[#55E6A5]" />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          value={selectedScored?.job.id ?? ''}
          onChange={(e) => {
            setSelectedJobId(e.target.value);
            setPrep(null);
          }}
          className="h-10 flex-1 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#55E6A5] focus:outline-none"
        >
          {scoredJobs.slice(0, 12).map(({ job, match }) => (
            <option key={job.id} value={job.id}>
              {job.company} — {job.role} ({match.total}% fit)
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy || !selectedScored}
          onClick={() => void handleGenerate()}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#55E6A5] px-4 text-xs font-bold text-[#060A14] hover:bg-[#73EBB5] disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          <span>{busy ? 'Generating…' : 'Generate Prep'}</span>
        </button>
      </div>

      {prep && (
        <div className="mt-4 space-y-2.5 text-xs">
          <div className="rounded-xl border border-[#55E6A5]/25 bg-[#55E6A5]/8 px-3.5 py-2.5 text-[11px] text-emerald-100">
            <strong className="text-[#55E6A5]">Focus Tip: </strong>
            {prep.focusTip}
          </div>
          {prep.questions.map((item, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-white/[0.07] bg-[#070B14]/75 p-3"
            >
              <div className="mb-1 flex items-center justify-between text-[10px]">
                <span className="font-mono font-bold uppercase text-[#36E0D0]">
                  Q{idx + 1} · {item.type}
                </span>
              </div>
              <p className="font-semibold text-white">{item.question}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                Angle: {item.answerAngle}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
