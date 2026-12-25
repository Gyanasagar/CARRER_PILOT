import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  FileCheck2,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { RoleLevel, WorkMode } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { formatSalary, formatSalaryRange } from '../../data/sampleData';
import { CompanyMark } from '../CompanyMark';

interface JobDiscoveryViewProps {
  isMobileMode?: boolean;
}

const WORK_MODES: Array<'All' | WorkMode> = ['All', 'Remote', 'Hybrid', 'Onsite'];
const ROLE_LEVELS: Array<'All' | RoleLevel> = ['All', 'Fresher', 'Internship', 'Mid-Level', 'Senior', 'Staff', 'Lead'];
const POPULAR_SKILLS = ['TypeScript', 'React', 'Distributed Systems', 'Performance Engineering', 'Go', 'Node.js', 'System Design'];
const FRESHNESS_OPTIONS = [
  { label: 'Any time', days: 30 },
  { label: 'Last 24h', days: 1 },
  { label: 'Last 3 days', days: 3 },
  { label: 'Last 7 days', days: 7 },
];

export function JobDiscoveryView({ isMobileMode = false }: JobDiscoveryViewProps) {
  const {
    filteredJobs,
    filters,
    setFilters,
    resetFilters,
    runManualDiscovery,
    lastScanLabel,
    currency,
    savedJobIds,
    toggleSaveJob,
    skippedJobIds,
    skipJob,
    resetSkippedJobs,
    openPreflightForJob,
    prepareApplicationForJob,
    getOrCreateTailoredResume,
    applications,
    setActiveTab,
  } = useCareerStore();

  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [openPopover, setOpenPopover] = useState<'mode' | 'level' | 'skills' | 'country' | 'fresh' | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    if (!selectedJobId && filteredJobs.length > 0) {
      setSelectedJobId(filteredJobs[0].job.id);
    } else if (
      selectedJobId &&
      !filteredJobs.some((item) => item.job.id === selectedJobId) &&
      filteredJobs.length > 0
    ) {
      setSelectedJobId(filteredJobs[0].job.id);
    }
  }, [filteredJobs, selectedJobId]);

  const appliedMap = useMemo(
    () => new Map(applications.map((a) => [a.jobId, a])),
    [applications]
  );

  const mobileStack = useMemo(
    () => filteredJobs.filter((item) => !skippedJobIds.includes(item.job.id)),
    [filteredJobs, skippedJobIds]
  );

  const activeDesktopScored =
    filteredJobs.find((s) => s.job.id === selectedJobId) ?? filteredJobs[0] ?? null;
  const activeTailored = activeDesktopScored
    ? getOrCreateTailoredResume(activeDesktopScored.job.id)
    : null;

  const filterBar = (
    <div
      ref={popoverRef}
      className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-4 backdrop-blur-xl"
    >
      {/* Honest preview source notice + Manual search action */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3 text-[11px]">
        <span className="text-slate-400">
          Preview catalog (live connectors for Greenhouse, Lever, Wellfound, Naukri &amp; LinkedIn are unconfigured in this standalone build) ·{' '}
          <span className="font-mono text-slate-300">{lastScanLabel}</span>
        </span>
        <button
          type="button"
          onClick={runManualDiscovery}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#36E0D0]/35 bg-[#36E0D0]/10 px-2.5 font-medium text-[#36E0D0] hover:bg-[#36E0D0]/20 whitespace-nowrap"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Run search</span>
        </button>
      </div>

      <div className={`grid gap-4 ${isMobileMode ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'}`}>
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) => setFilters((f) => ({ ...f, searchQuery: e.target.value }))}
            placeholder="Role, skill, company, city…"
            className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] pl-8 pr-3 text-xs text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
          />
        </div>

        <label className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Minimum package</span>
            <span className="font-mono tabular-nums font-semibold text-white">
              {formatSalary(filters.minSalary, currency, true)}+
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={70}
            step={2}
            value={filters.minSalary}
            onChange={(e) => setFilters((f) => ({ ...f, minSalary: Number(e.target.value) }))}
            className="h-1.5 w-full cursor-pointer accent-[#4DA3FF]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Minimum match score</span>
            <span className="font-mono tabular-nums font-semibold text-[#55E6A5]">
              {filters.minMatchScore}%+
            </span>
          </div>
          <input
            type="range"
            min={50}
            max={95}
            step={1}
            value={filters.minMatchScore}
            onChange={(e) => setFilters((f) => ({ ...f, minMatchScore: Number(e.target.value) }))}
            className="h-1.5 w-full cursor-pointer accent-[#55E6A5]"
          />
        </label>
      </div>

      {/* Auto-closing contextual filter popovers */}
      <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
        {/* Work Mode */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover((p) => (p === 'mode' ? null : 'mode'))}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-slate-200 hover:border-white/25"
          >
            <span>Mode: {filters.workMode}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
          {openPopover === 'mode' && (
            <div className="absolute left-0 top-10 z-30 w-36 rounded-xl border border-white/12 bg-[#0D1424] p-1 shadow-xl">
              {WORK_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setFilters((f) => ({ ...f, workMode: m }));
                    setOpenPopover(null);
                  }}
                  className={`block w-full rounded-lg px-3 py-1.5 text-left text-xs ${
                    filters.workMode === m ? 'bg-[#4DA3FF]/20 text-white' : 'text-slate-300 hover:bg-white/[0.06]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Role Level */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover((p) => (p === 'level' ? null : 'level'))}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-slate-200 hover:border-white/25"
          >
            <span>Level: {filters.roleLevel}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
          {openPopover === 'level' && (
            <div className="absolute left-0 top-10 z-30 w-40 rounded-xl border border-white/12 bg-[#0D1424] p-1 shadow-xl">
              {ROLE_LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => {
                    setFilters((f) => ({ ...f, roleLevel: l }));
                    setOpenPopover(null);
                  }}
                  className={`block w-full rounded-lg px-3 py-1.5 text-left text-xs ${
                    filters.roleLevel === l ? 'bg-[#4DA3FF]/20 text-white' : 'text-slate-300 hover:bg-white/[0.06]'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Country (India / International) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover((p) => (p === 'country' ? null : 'country'))}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-slate-200 hover:border-white/25"
          >
            <span>Region: {filters.country}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
          {openPopover === 'country' && (
            <div className="absolute left-0 top-10 z-30 w-40 rounded-xl border border-white/12 bg-[#0D1424] p-1 shadow-xl">
              {['All', 'India', 'International'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setFilters((f) => ({ ...f, country: c }));
                    setOpenPopover(null);
                  }}
                  className={`block w-full rounded-lg px-3 py-1.5 text-left text-xs ${
                    filters.country === c ? 'bg-[#4DA3FF]/20 text-white' : 'text-slate-300 hover:bg-white/[0.06]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Posting Freshness */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover((p) => (p === 'fresh' ? null : 'fresh'))}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-slate-200 hover:border-white/25"
          >
            <span>{FRESHNESS_OPTIONS.find((o) => o.days === filters.freshnessDays)?.label ?? 'Any time'}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
          {openPopover === 'fresh' && (
            <div className="absolute left-0 top-10 z-30 w-36 rounded-xl border border-white/12 bg-[#0D1424] p-1 shadow-xl">
              {FRESHNESS_OPTIONS.map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => {
                    setFilters((f) => ({ ...f, freshnessDays: opt.days }));
                    setOpenPopover(null);
                  }}
                  className={`block w-full rounded-lg px-3 py-1.5 text-left text-xs ${
                    filters.freshnessDays === opt.days ? 'bg-[#4DA3FF]/20 text-white' : 'text-slate-300 hover:bg-white/[0.06]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Skills */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover((p) => (p === 'skills' ? null : 'skills'))}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-slate-200 hover:border-white/25"
          >
            <span>Skills{filters.selectedSkills.length > 0 ? ` (${filters.selectedSkills.length})` : ''}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
          {openPopover === 'skills' && (
            <div className="absolute left-0 top-10 z-30 w-52 rounded-xl border border-white/12 bg-[#0D1424] p-1.5 shadow-xl">
              {POPULAR_SKILLS.map((sk) => {
                const active = filters.selectedSkills.includes(sk);
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => {
                      setFilters((f) => ({
                        ...f,
                        selectedSkills: active
                          ? f.selectedSkills.filter((s) => s !== sk)
                          : [...f.selectedSkills, sk],
                      }));
                      setOpenPopover(null);
                    }}
                    className={`block w-full rounded-lg px-3 py-1.5 text-left text-xs ${
                      active ? 'bg-[#36E0D0]/18 text-[#36E0D0]' : 'text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {sk}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="ml-auto inline-flex h-8 items-center gap-1 px-2 text-xs text-slate-400 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );

  // MOBILE: Focused Interactive Card Stack
  if (isMobileMode) {
    const topCard = mobileStack[0] ?? null;
    const saved = topCard ? savedJobIds.includes(topCard.job.id) : false;
    const app = topCard ? appliedMap.get(topCard.job.id) : undefined;

    return (
      <div className="flex flex-col gap-4">
        {filterBar}
        {!topCard ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-8 text-center">
            <p className="font-display text-base font-bold text-white">You&apos;re caught up</p>
            <div className="mt-4 flex justify-center gap-2">
              <button type="button" onClick={resetSkippedJobs} className="h-9 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14]">
                Restore deck
              </button>
              <button type="button" onClick={resetFilters} className="h-9 rounded-lg border border-white/12 px-4 text-xs text-slate-200">
                Reset filters
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 rounded-3xl border border-white/[0.1] bg-[#101827]/85 p-5 shadow-2xl backdrop-blur-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <CompanyMark company={topCard.job.company} monogram={topCard.job.monogram} accentColor={topCard.job.accentColor} size="lg" />
                <div>
                  <p className="font-mono text-[11px] text-slate-400">1 of {mobileStack.length} matched</p>
                  <h3 className="font-display text-xl font-bold text-white">{topCard.job.company}</h3>
                  <p className="text-sm text-slate-300">{topCard.job.role}</p>
                </div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-lg font-bold text-[#55E6A5]">{topCard.match.total}%</div>
                <div className="text-[10px] text-slate-400">Fit</div>
              </div>
            </div>
            <p className="border-y border-white/[0.06] py-2.5 text-xs text-slate-300">
              <strong className="font-mono text-white">{formatSalaryRange(topCard.job.salaryMin, topCard.job.salaryMax, currency)}</strong> · {topCard.job.workMode} · {topCard.job.location}
            </p>
            <p className="text-xs leading-relaxed text-slate-300">{topCard.match.explanation}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => skipJob(topCard.job.id)}
                aria-label="Skip role"
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/12 bg-white/[0.03] text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => toggleSaveJob(topCard.job.id)}
                aria-label="Save role"
                className={`flex h-12 w-12 items-center justify-center rounded-xl border ${
                  saved ? 'border-[#36E0D0]/50 bg-[#36E0D0]/15 text-[#36E0D0]' : 'border-white/12 bg-white/[0.03] text-slate-300'
                }`}
              >
                <Bookmark className="h-5 w-5" fill={saved ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                onClick={() => openPreflightForJob(topCard.job.id)}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14]"
              >
                <Send className="h-4 w-4" />
                <span>{app ? app.approvalStatus : 'Preview & Apply'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {filterBar}

      {filteredJobs.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/70 p-10 text-center">
          <p className="font-display text-base font-bold text-white">No matching roles</p>
          <button type="button" onClick={resetFilters} className="mt-4 h-9 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14]">
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="custom-scroll flex flex-col gap-2.5 lg:max-h-[590px] lg:overflow-y-auto lg:pr-1">
            {filteredJobs.map(({ job, match }) => {
              const isSel = activeDesktopScored?.job.id === job.id;
              const isSaved = savedJobIds.includes(job.id);
              const existingApp = appliedMap.get(job.id);
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => setSelectedJobId(job.id)}
                  className={`flex w-full items-start justify-between gap-4 rounded-xl border p-4 text-left transition-all ${
                    isSel ? 'border-[#4DA3FF]/50 bg-[#141E30]/92' : 'border-white/[0.07] bg-[#101827]/60 hover:border-white/15'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <CompanyMark company={job.company} monogram={job.monogram} accentColor={job.accentColor} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
                        <span className="font-display text-sm font-bold text-white">{job.company}</span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span>{job.postedLabel}</span>
                        {existingApp && (
                          <>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="font-medium text-[#36E0D0]">{existingApp.approvalStatus}</span>
                          </>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-sm font-medium text-slate-200">{job.role}</p>
                      <p className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
                        <span className="text-slate-200">{formatSalaryRange(job.salaryMin, job.salaryMax, currency)}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                        <span>{job.workMode}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                        <span>{job.location}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0 font-mono tabular-nums">
                    <span className="text-base font-bold text-[#55E6A5]">{match.total}%</span>
                    {match.projectedJumpPercent !== null && match.projectedJumpPercent > 0 && (
                      <span className="text-[11px] text-[#36E0D0]">+{match.projectedJumpPercent}%</span>
                    )}
                    {isSaved && <Bookmark className="mt-1 h-3.5 w-3.5 text-[#36E0D0]" fill="currentColor" />}
                  </div>
                </button>
              );
            })}
          </div>

          {activeDesktopScored && activeTailored && (
            <aside className="sticky top-20 flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#101827]/80 p-5 backdrop-blur-xl">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-[#9275FF]">
                    Tailored ATS Pack · {activeTailored.atsScore} Score
                  </p>
                  <h3 className="mt-0.5 truncate font-display text-lg font-bold text-white">
                    {activeDesktopScored.job.company}
                  </h3>
                  <p className="truncate text-xs text-slate-300">{activeDesktopScored.job.role}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSaveJob(activeDesktopScored.job.id)}
                  aria-label="Toggle save job"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/[0.08]"
                >
                  <Bookmark className="h-4 w-4" fill={savedJobIds.includes(activeDesktopScored.job.id) ? '#36E0D0' : 'none'} />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-slate-300">{activeDesktopScored.match.explanation}</p>

              <div className="space-y-1.5 border-y border-white/[0.06] py-3 text-xs">
                <div>
                  <span className="text-slate-500">Matched: </span>
                  <span className="text-[#55E6A5]">{activeDesktopScored.match.matchedKeywords.join(' · ') || '—'}</span>
                </div>
                {activeDesktopScored.match.missingKeywords.length > 0 && (
                  <div>
                    <span className="text-slate-500">Missing: </span>
                    <span className="text-amber-300">{activeDesktopScored.match.missingKeywords.join(' · ')}</span>
                  </div>
                )}
              </div>

              {activeDesktopScored.job.requiresVerification && (
                <p className="flex items-center gap-2 text-[11px] text-amber-200/90">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>Requires {activeDesktopScored.job.verificationReason} human check during apply.</span>
                </p>
              )}

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => openPreflightForJob(activeDesktopScored.job.id)}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14] hover:bg-[#6CB5FF]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Preview & One-Click Apply</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    prepareApplicationForJob(activeDesktopScored.job.id);
                    setActiveTab('applications');
                  }}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-4 text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
                >
                  <FileCheck2 className="h-3.5 w-3.5 text-[#36E0D0]" />
                  <span>Queue in Approval Center</span>
                </button>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
