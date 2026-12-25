import { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Columns,
  Copy,
  FileText,
  Globe,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { MyCareerSubTab, PortfolioTheme } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { formatSalary, formatSalaryRange } from '../../data/sampleData';
import { ResumeStudioView } from '../resume/ResumeStudioView';

const SUB_TABS: Array<{ id: MyCareerSubTab; label: string; icon: typeof FileText }> = [
  { id: 'resume', label: 'Resume Studio', icon: FileText },
  { id: 'portfolio', label: 'Portfolio Builder', icon: Globe },
  { id: 'advisor', label: 'AI Advisor', icon: Sparkles },
  { id: 'interview', label: 'Interview Prep', icon: BookOpen },
  { id: 'compare', label: 'Job Compare', icon: Columns },
  { id: 'salary', label: 'Salary Insights', icon: TrendingUp },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export function MyCareerView() {
  const {
    myCareerSubTab,
    setMyCareerSubTab,
    profile,
    milestones,
    scoredJobs,
    applications,
    currency,
    portfolioProjects,
    portfolioTheme,
    setPortfolioTheme,
    addPortfolioProject,
    deletePortfolioProject,
    showToast,
  } = useCareerStore();

  // Portfolio form state
  const [pTitle, setPTitle] = useState('');
  const [pCompany, setPCompany] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pImpact, setPImpact] = useState('');
  const [pTags, setPTags] = useState('');

  // Job Compare selection
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    scoredJobs.slice(0, 3).map((s) => s.job.id)
  );

  // Interview Prep confidence map
  const [confidence, setConfidence] = useState<Record<string, 'Needs work' | 'Ready'>>({});

  // Aggregated missing skill insights for AI Advisor
  const skillGapCounts = useMemo(() => {
    const counts = new Map<string, number>();
    scoredJobs.slice(0, 6).forEach(({ match }) => {
      match.missingKeywords.forEach((kw) => counts.set(kw, (counts.get(kw) ?? 0) + 1));
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [scoredJobs]);

  const maxSalaryScale = useMemo(() => {
    const vals = [
      ...milestones.map((m) => m.salary ?? 0),
      ...scoredJobs.map((s) => s.job.salaryMax),
    ];
    return Math.max(60, ...vals);
  }, [milestones, scoredJobs]);

  const themeClass: Record<PortfolioTheme, string> = {
    'obsidian-grid': 'from-[#070B14] via-[#0B1222] to-[#0E1629] border-white/10',
    'cobalt-glass': 'from-[#071226] via-[#0D1E3B] to-[#0B1528] border-[#4DA3FF]/30',
    'emerald-minimal': 'from-[#061312] via-[#0B201E] to-[#071112] border-[#55E6A5]/30',
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim()) return;
    addPortfolioProject({
      title: pTitle.trim(),
      company: pCompany.trim() || milestones[milestones.length - 1]?.company || 'Independent',
      description: pDesc.trim() || 'Key technical contribution from verified work history.',
      impact: pImpact.trim() || 'Production impact',
      tags: pTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    });
    setPTitle('');
    setPCompany('');
    setPDesc('');
    setPImpact('');
    setPTags('');
  };

  const copyPortfolioJson = () => {
    const snapshot = {
      name: profile.fullName,
      headline: profile.headline,
      theme: portfolioTheme,
      skills: profile.coreSkills,
      projects: portfolioProjects,
    };
    navigator.clipboard?.writeText(JSON.stringify(snapshot, null, 2)).catch(() => {});
    showToast('Copied portfolio snapshot JSON to clipboard');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Internal Sub-Navigation for My Career */}
      <div
        role="tablist"
        aria-label="My Career tools"
        className="custom-scroll flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#101827]/70 p-1 backdrop-blur-md"
      >
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const act = myCareerSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={act}
              onClick={() => setMyCareerSubTab(t.id)}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                act
                  ? 'bg-[#4DA3FF]/18 text-white ring-1 ring-[#4DA3FF]/45'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {myCareerSubTab === 'resume' && <ResumeStudioView />}

      {myCareerSubTab === 'portfolio' && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Controls & Project Editor */}
          <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
            <div>
              <p className="mb-2 text-xs font-semibold text-white">Interactive theme</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'obsidian-grid', label: 'Obsidian' },
                    { id: 'cobalt-glass', label: 'Cobalt' },
                    { id: 'emerald-minimal', label: 'Emerald' },
                  ] as Array<{ id: PortfolioTheme; label: string }>
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setPortfolioTheme(th.id)}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                      portfolioTheme === th.id
                        ? 'border-[#4DA3FF]/60 bg-[#4DA3FF]/15 text-white'
                        : 'border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleAddProject} className="space-y-2.5 border-t border-white/[0.06] pt-4">
              <p className="text-xs font-semibold text-white">Add project achievement</p>
              <input
                required
                value={pTitle}
                onChange={(e) => setPTitle(e.target.value)}
                placeholder="Project title"
                className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
              />
              <input
                value={pCompany}
                onChange={(e) => setPCompany(e.target.value)}
                placeholder="Company (e.g., Google)"
                className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
              />
              <textarea
                rows={2}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="Short factual summary"
                className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
              />
              <input
                value={pImpact}
                onChange={(e) => setPImpact(e.target.value)}
                placeholder="Measured impact (e.g., -42% p95 latency)"
                className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
              />
              <input
                value={pTags}
                onChange={(e) => setPTags(e.target.value)}
                placeholder="Tags (comma separated)"
                className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#4DA3FF] text-xs font-semibold text-[#060A14]"
              >
                <Plus className="h-3.5 w-3.5" /> Add to portfolio
              </button>
            </form>

            <button
              type="button"
              onClick={copyPortfolioJson}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
            >
              <Copy className="h-3.5 w-3.5" /> Copy shareable snapshot
            </button>
          </div>

          {/* Live Portfolio Preview */}
          <div className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br p-6 sm:p-8 ${themeClass[portfolioTheme]}`}>
            <div className="subtle-grid-drift pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
            <div className="relative z-10 space-y-6">
              <div>
                <p className="font-mono text-[11px] text-[#36E0D0]">Verified Resume Portfolio Preview</p>
                <h2 className="mt-1 font-display text-3xl font-extrabold text-white">{profile.fullName}</h2>
                <p className="mt-1 text-sm text-slate-300">{profile.headline}</p>
                <p className="mt-3 max-w-2xl text-xs leading-relaxed text-slate-400">{profile.summary}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {portfolioProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#070B14]/70 p-4 backdrop-blur-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-[10px] text-[#4DA3FF]">{proj.company}</span>
                        <button
                          type="button"
                          onClick={() => deletePortfolioProject(proj.id)}
                          aria-label={`Remove ${proj.title}`}
                          className="text-slate-500 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <h3 className="mt-1 font-display text-sm font-bold text-white">{proj.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{proj.description}</p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[11px]">
                      <span className="font-medium text-[#55E6A5]">{proj.impact}</span>
                      <span className="text-slate-500">{proj.tags.join(' · ')}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {myCareerSubTab === 'advisor' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
            <h2 className="font-display text-base font-bold text-white">Highest-leverage skill gaps</h2>
            <p className="mt-1 text-xs text-slate-400">
              Computed strictly from your top matched roles compared against your current verified resume skills.
            </p>
            <div className="mt-4 divide-y divide-white/[0.06]">
              {skillGapCounts.length === 0 ? (
                <p className="py-3 text-xs text-[#55E6A5]">
                  Strong coverage — you already match every core keyword in your top roles.
                </p>
              ) : (
                skillGapCounts.map(([skill, freq]) => (
                  <div key={skill} className="flex items-center justify-between py-2.5 text-xs">
                    <span className="font-medium text-white">{skill}</span>
                    <span className="font-mono text-amber-300">Requested in {freq} top {freq === 1 ? 'role' : 'roles'}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
            <h2 className="font-display text-base font-bold text-white">Recommended next actions</h2>
            <ul className="mt-4 space-y-3 text-xs text-slate-300">
              <li className="flex gap-2.5">
                <span className="font-mono text-[#36E0D0]">01</span>
                <span>
                  Prioritize reviewing <strong className="text-white">{scoredJobs[0]?.job.company}</strong> ({scoredJobs[0]?.match.total}% match) — highest overlap with your verified stack.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono text-[#4DA3FF]">02</span>
                <span>
                  Highlight concrete latency or adoption metrics on your current <strong className="text-white">{milestones[milestones.length - 1]?.company}</strong> bullets inside Resume Studio.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono text-[#9275FF]">03</span>
                <span>
                  Connect server-side Gemini AI and authorized job-source keys later in <strong className="text-white">Settings</strong> to enable live automated drafting.
                </span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {myCareerSubTab === 'interview' && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
          <h2 className="font-display text-base font-bold text-white">Role-targeted interview prep</h2>
          <p className="mt-1 text-xs text-slate-400">
            Practice screening questions pulled directly from your top matched opportunities.
          </p>
          <div className="mt-4 divide-y divide-white/[0.06]">
            {scoredJobs.slice(0, 5).flatMap(({ job }) =>
              job.screeningQuestions.map((sq, idx) => {
                const key = `${job.id}-${idx}`;
                const st = confidence[key] ?? 'Needs work';
                return (
                  <div key={key} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="max-w-2xl">
                      <p className="font-mono text-[10px] text-[#4DA3FF]">{job.company} · {job.role}</p>
                      <p className="mt-0.5 text-sm font-semibold text-white">{sq.question}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">{sq.answer}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setConfidence((prev) => ({
                          ...prev,
                          [key]: st === 'Ready' ? 'Needs work' : 'Ready',
                        }))
                      }
                      className={`h-8 shrink-0 rounded-lg border px-3 text-xs font-medium ${
                        st === 'Ready'
                          ? 'border-[#55E6A5]/45 bg-[#55E6A5]/15 text-[#55E6A5]'
                          : 'border-white/12 text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      {st}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {myCareerSubTab === 'compare' && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-white">Side-by-side job comparison</h2>
            <p className="text-xs text-slate-400">Select up to 3 roles to compare.</p>
          </div>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {scoredJobs.map(({ job }) => {
              const sel = compareIds.includes(job.id);
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() =>
                    setCompareIds((prev) =>
                      sel
                        ? prev.filter((id) => id !== job.id)
                        : prev.length >= 3
                          ? [...prev.slice(1), job.id]
                          : [...prev, job.id]
                    )
                  }
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    sel
                      ? 'border-[#4DA3FF]/50 bg-[#4DA3FF]/18 text-white'
                      : 'border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {job.company}
                </button>
              );
            })}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] text-slate-400">
                <tr>
                  <th className="py-2 pr-4 font-medium">Dimension</th>
                  {scoredJobs
                    .filter((s) => compareIds.includes(s.job.id))
                    .map(({ job }) => (
                      <th key={job.id} className="py-2 pr-4 font-display text-sm font-bold text-white">
                        {job.company}
                      </th>
                    ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-slate-200">
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Role</td>
                  {scoredJobs.filter((s) => compareIds.includes(s.job.id)).map(({ job }) => (
                    <td key={job.id} className="py-2.5 pr-4">{job.role}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Match Score</td>
                  {scoredJobs.filter((s) => compareIds.includes(s.job.id)).map(({ job, match }) => (
                    <td key={job.id} className="py-2.5 pr-4 font-mono font-bold text-[#55E6A5]">{match.total}%</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Compensation</td>
                  {scoredJobs.filter((s) => compareIds.includes(s.job.id)).map(({ job }) => (
                    <td key={job.id} className="py-2.5 pr-4 font-mono">
                      {formatSalaryRange(job.salaryMin, job.salaryMax, currency)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Work Mode</td>
                  {scoredJobs.filter((s) => compareIds.includes(s.job.id)).map(({ job }) => (
                    <td key={job.id} className="py-2.5 pr-4">{job.workMode} · {job.location}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Channel</td>
                  {scoredJobs.filter((s) => compareIds.includes(s.job.id)).map(({ job }) => (
                    <td key={job.id} className="py-2.5 pr-4 text-slate-300">{job.channel}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {myCareerSubTab === 'salary' && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
          <h2 className="font-display text-base font-bold text-white">Compensation progression vs. live target bands</h2>
          <p className="mt-1 text-xs text-slate-400">
            Visualizing verified milestone history alongside top preview opportunities.
          </p>
          <div className="mt-5 space-y-3">
            {milestones.map((m) => (
              <div key={m.id} className="flex items-center gap-3 text-xs">
                <span className="w-28 truncate font-medium text-slate-200">{m.company}</span>
                <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-[#070B14]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(4, ((m.salary ?? 0) / maxSalaryScale) * 100)}%`,
                      backgroundColor: m.accentColor,
                    }}
                  />
                </div>
                <span className="w-24 text-right font-mono tabular-nums text-white">
                  {formatSalary(m.salary, currency, true)}
                </span>
              </div>
            ))}
            <div className="my-2 border-t border-dashed border-white/10 pt-2">
              <p className="mb-2 font-mono text-[10px] text-[#9275FF]">TARGET OPPORTUNITIES</p>
              {scoredJobs.slice(0, 4).map(({ job }) => (
                <div key={job.id} className="mb-2.5 flex items-center gap-3 text-xs">
                  <span className="w-28 truncate font-medium text-slate-300">{job.company}</span>
                  <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-[#070B14]">
                    <div
                      className="absolute inset-y-0 rounded-full bg-gradient-to-r from-[#4DA3FF] to-[#9275FF]"
                      style={{
                        left: `${(job.salaryMin / maxSalaryScale) * 100}%`,
                        width: `${Math.max(4, ((job.salaryMax - job.salaryMin) / maxSalaryScale) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="w-24 text-right font-mono tabular-nums text-[#36E0D0]">
                    {formatSalaryRange(job.salaryMin, job.salaryMax, currency, true)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {myCareerSubTab === 'analytics' && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'Total Tracked', val: applications.length, tone: 'text-white' },
            {
              label: 'Pending Approval',
              val: applications.filter((a) => a.approvalStatus === 'Pending review').length,
              tone: 'text-amber-300',
            },
            {
              label: 'Approved & Ready',
              val: applications.filter((a) => a.approvalStatus === 'Approved').length,
              tone: 'text-[#36E0D0]',
            },
            {
              label: 'Submitted',
              val: applications.filter((a) => a.approvalStatus === 'Applied').length,
              tone: 'text-[#55E6A5]',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl"
            >
              <p className="text-xs text-slate-400">{item.label}</p>
              <p className={`mt-2 font-mono tabular-nums text-3xl font-bold ${item.tone}`}>{item.val}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
