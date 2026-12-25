import { ArrowRight, Edit3, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import type {
  CareerMilestone,
  ComputedMilestoneMetrics,
  CurrencyFormat,
} from '../types/career';
import { formatDateRange, formatSalary } from '../data/sampleJourney';
import { CompanyMark } from './CompanyMark';
import { AnimatedCounter } from './AnimatedCounter';

interface InfoPanelProps {
  milestone: CareerMilestone | null;
  metrics: ComputedMilestoneMetrics | null;
  currency: CurrencyFormat;
  totalCount: number;
  reducedMotion: boolean;
  onEdit: (milestone: CareerMilestone) => void;
  onDelete: (milestone: CareerMilestone) => void;
  onAddNew: () => void;
}

export function InfoPanel({
  milestone,
  metrics,
  currency,
  totalCount,
  reducedMotion,
  onEdit,
  onDelete,
  onAddNew,
}: InfoPanelProps) {
  if (!milestone || !metrics) {
    return (
      <aside className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-8 text-center backdrop-blur-xl">
        <p className="font-display text-base font-semibold text-white">No milestone selected</p>
        <p className="mt-1.5 max-w-xs text-sm text-slate-400">
          Add a company or internship to inspect compensation growth, skills, and project impact.
        </p>
        <button
          type="button"
          onClick={onAddNew}
          className="mt-4 rounded-lg bg-[#4DA3FF] px-4 py-2 text-xs font-semibold text-[#060A14] transition-colors hover:bg-[#6CB5FF]"
        >
          Add Company
        </button>
      </aside>
    );
  }

  const isBreak = milestone.employmentType === 'Employment Break';
  const hasGrowth = metrics.growthPercent !== null && metrics.growthPercent !== undefined;
  const isPositiveGrowth = (metrics.growthPercent ?? 0) >= 0;

  return (
    <aside
      key={milestone.id}
      aria-label={`Details for ${milestone.company}`}
      className="animate-panel-enter custom-scroll relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/78 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] lg:max-h-[596px] lg:overflow-y-auto"
    >
      {/* Subtle geometric company logo watermark */}
      <div className="pointer-events-none absolute -right-8 -top-8 z-0" aria-hidden="true">
        <CompanyMark milestone={milestone} size="watermark" />
      </div>

      {/* Accent top hairline glow */}
      <div
        className="h-px w-full shrink-0"
        aria-hidden="true"
        style={{
          background: `linear-gradient(90deg, transparent, ${milestone.accentColor}99, transparent)`,
        }}
      />

      <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-6">
        {/* Header: Mark, Company Name, Role, Actions */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3.5">
            <CompanyMark milestone={milestone} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                <span style={{ color: milestone.accentColor }}>
                  Milestone {String(metrics.index + 1).padStart(2, '0')} / {String(totalCount).padStart(2, '0')}
                </span>
                {milestone.isCurrent && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-[#55E6A5]">Current role</span>
                  </>
                )}
              </div>
              <h2 className="mt-0.5 truncate font-display text-xl font-bold tracking-tight text-white">
                {milestone.company}
              </h2>
              <p className="truncate text-sm font-medium text-slate-300">{milestone.role}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(milestone)}
              aria-label={`Edit ${milestone.company}`}
              title="Edit milestone"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition-colors hover:bg-white/[0.09] hover:text-white"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(milestone)}
              aria-label={`Delete ${milestone.company}`}
              title="Delete milestone"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 transition-colors hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Clean Unboxed Metadata Line (Zero-Pill Discipline) */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-y border-white/[0.06] py-3 text-xs text-slate-300">
          <span>{milestone.employmentType}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono tabular-nums text-slate-300">
            {formatDateRange(milestone, false)}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono tabular-nums text-slate-400">{metrics.durationLabel}</span>
          {milestone.location && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">{milestone.location}</span>
            </>
          )}
        </div>

        {/* Compensation Growth Block */}
        {!isBreak && (
          <div className="flex flex-col gap-3">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-400">Package growth</p>
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  {metrics.previousSalary !== null && (
                    <>
                      <span className="font-mono tabular-nums text-sm text-slate-400">
                        {formatSalary(metrics.previousSalary, currency)}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    </>
                  )}
                  <span className="font-mono tabular-nums text-xl font-bold text-white">
                    {milestone.salary !== null ? (
                      currency === 'USD_K' ? (
                        <AnimatedCounter
                          value={milestone.salary}
                          prefix="$"
                          suffix="K"
                          decimals={Number.isInteger(milestone.salary) ? 0 : 1}
                          reducedMotion={reducedMotion}
                        />
                      ) : (
                        <AnimatedCounter
                          value={milestone.salary}
                          prefix="₹"
                          suffix=" LPA"
                          decimals={Number.isInteger(milestone.salary) ? 0 : 1}
                          reducedMotion={reducedMotion}
                        />
                      )
                    ) : (
                      'Not disclosed'
                    )}
                  </span>
                </div>
              </div>

              {hasGrowth ? (
                <div
                  className={`flex items-center gap-1 font-mono tabular-nums text-lg font-bold shrink-0 ${
                    isPositiveGrowth ? 'text-[#55E6A5]' : 'text-rose-400'
                  }`}
                >
                  {isPositiveGrowth ? (
                    <TrendingUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="h-4 w-4" aria-hidden="true" />
                  )}
                  <AnimatedCounter
                    value={metrics.growthPercent ?? 0}
                    prefix={isPositiveGrowth ? '+' : ''}
                    suffix="%"
                    reducedMotion={reducedMotion}
                  />
                </div>
              ) : (
                <span className="font-mono text-xs text-slate-400 shrink-0">Starting point</span>
              )}
            </div>

            {metrics.previousRole && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="text-slate-500">Career progress:</span>
                <span className="text-slate-300">{metrics.previousRole}</span>
                <ArrowRight className="h-3 w-3 text-slate-500" aria-hidden="true" />
                <span className="font-medium text-white">{milestone.role}</span>
              </div>
            )}
          </div>
        )}

        {/* Career Progression Insight */}
        {milestone.insight && (
          <div className="border-t border-white/[0.06] pt-4">
            <h3 className="text-xs font-semibold text-slate-300">Progression insight</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300/90">
              {milestone.insight}
            </p>
          </div>
        )}

        {/* Skills Acquired (Clean unboxed typographic list) */}
        {milestone.skills.length > 0 && (
          <div className="border-t border-white/[0.06] pt-4">
            <h3 className="text-xs font-semibold text-slate-300">Skills acquired</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
              {milestone.skills.map((skill, i) => (
                <span key={`${skill}-${i}`}>
                  <span>{skill}</span>
                  {i < milestone.skills.length - 1 && (
                    <span aria-hidden="true" className="mx-2 text-slate-600">
                      ·
                    </span>
                  )}
                </span>
              ))}
            </p>
          </div>
        )}

        {/* Important Projects */}
        {milestone.projects.length > 0 && (
          <div className="border-t border-white/[0.06] pt-4">
            <h3 className="text-xs font-semibold text-slate-300">Important projects</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
              {milestone.projects.map((proj, i) => (
                <li key={`${proj}-${i}`} className="flex items-start gap-2.5">
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: milestone.accentColor }}
                    aria-hidden="true"
                  />
                  <span className="leading-snug">{proj}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Major Responsibilities */}
        {milestone.responsibilities.length > 0 && (
          <div className="border-t border-white/[0.06] pt-4">
            <h3 className="text-xs font-semibold text-slate-300">Major responsibilities</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-400">
              {milestone.responsibilities.map((item, i) => (
                <li key={`${item}-${i}`} className="flex items-start gap-2.5">
                  <span className="mt-2 h-px w-2.5 shrink-0 bg-slate-600" aria-hidden="true" />
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Quiet edit affordance footer */}
        <div className="flex items-center justify-between border-t border-white/[0.06] pt-4 text-xs text-slate-500">
          <span>Saved locally in this browser</span>
          <button
            type="button"
            onClick={() => onEdit(milestone)}
            className="font-medium text-[#4DA3FF] transition-colors hover:text-[#7CC0FF]"
          >
            Edit details
          </button>
        </div>
      </div>
    </aside>
  );
}
