import { useMemo } from 'react';
import { ArrowRight, Compass, Plus } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';

export function SkillGapRoadmapCard() {
  const { scoredJobs, profile, updateProfile, setActiveTab, setAiToolsFocusRequest, showToast } = useCareerStore();

  const gaps = useMemo(() => {
    const counts = new Map<string, { label: string; roles: number; sampleCompanies: string[] }>();
    scoredJobs.slice(0, 15).forEach(({ job, match }) => {
      match.missingKeywords.forEach((kw) => {
        const key = kw.trim().toLowerCase();
        if (!key) return;
        const prev = counts.get(key) ?? { label: kw.trim(), roles: 0, sampleCompanies: [] };
        prev.roles += 1;
        if (prev.sampleCompanies.length < 3 && !prev.sampleCompanies.includes(job.company)) {
          prev.sampleCompanies.push(job.company);
        }
        counts.set(key, prev);
      });
    });
    return Array.from(counts.values())
      .sort((a, b) => b.roles - a.roles)
      .slice(0, 6);
  }, [scoredJobs]);

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Skill Gap Roadmap</h2>
          <p className="text-xs text-slate-400">
            Highest-impact missing keywords across your top {Math.min(15, scoredJobs.length)} matched jobs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAiToolsFocusRequest('optimizer');
              setActiveTab('ai-tools');
            }}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#4DA3FF]/40 bg-[#4DA3FF]/12 px-2.5 text-[11px] font-semibold text-[#93C5FD] hover:bg-[#4DA3FF]/22"
          >
            <span>Fix in Optimizer</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <Compass className="h-5 w-5 text-amber-300" />
        </div>
      </div>

      {gaps.length === 0 ? (
        <p className="rounded-xl border border-[#55E6A5]/25 bg-[#55E6A5]/8 px-3.5 py-4 text-xs text-emerald-100">
          Strong alignment! No recurring skill gaps detected across your current top matched roles.
        </p>
      ) : (
        <div className="space-y-2">
          {gaps.map((g) => (
            <div
              key={g.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#070B14]/75 px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="font-semibold text-white">
                  {g.label}{' '}
                  <span className="ml-1 font-mono text-[10px] text-amber-300">
                    +{g.roles} role{g.roles > 1 ? 's' : ''}
                  </span>
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  Requested by: {g.sampleCompanies.join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (profile.coreSkills.some((s) => s.toLowerCase() === g.label.toLowerCase())) return;
                  updateProfile({ coreSkills: [...profile.coreSkills, g.label] });
                  showToast(`Added "${g.label}" to your verified skills (only keep if true!)`);
                }}
                title="Add if you already have experience with this skill"
                className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-400/10 px-2.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-400/20"
              >
                <Plus className="h-3 w-3" />
                <span>I Know This</span>
              </button>
            </div>
          ))}
          <p className="pt-1 text-[10px] text-slate-500">
            Only add skills you genuinely have experience with — Reality AI penalizes unbacked claims in interviews.
          </p>
        </div>
      )}
    </section>
  );
}
