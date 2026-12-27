import { ArrowRight, Pencil, TrendingDown, TrendingUp } from 'lucide-react';
import type {
  CareerMilestone,
  ComputedMilestoneMetrics,
  CurrencyFormat,
} from '../../types/career';
import { formatDateRange, formatSalary } from '../../data/sampleData';
import { CompanyMark } from '../CompanyMark';
import { AnimatedCounter } from '../AnimatedCounter';
import { useCareerStore } from '../../store/useCareerStore';

interface MilestoneDetailCardProps {
  milestone: CareerMilestone | null;
  metrics: ComputedMilestoneMetrics | null;
  currency: CurrencyFormat;
  totalCount: number;
  isSampleData: boolean;
  reducedMotion: boolean;
  onEditClick: () => void;
  compact?: boolean;
}

export function MilestoneDetailCard({
  milestone,
  metrics,
  currency,
  totalCount,
  isSampleData,
  reducedMotion,
  onEditClick,
  compact = false,
}: MilestoneDetailCardProps) {
  const { privacyBlur } = useCareerStore();

  if (!milestone || !metrics) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#101827]/72 p-8 text-center backdrop-blur-xl">
        <p className="font-display text-sm font-semibold text-white">No milestone selected</p>
        <p className="mt-1 text-xs text-slate-400">
          Import your resume or LinkedIn PDF to generate your trajectory.
        </p>
      </div>
    );
  }

  const isBreak = milestone.employmentType === 'Employment Break';
  const hasGrowth = metrics.growthPercent !== null && metrics.growthPercent !== undefined;
  const isPositive = (metrics.growthPercent ?? 0) >= 0;
  const salaryBlur = privacyBlur ? 'privacy-blur' : 'privacy-blur-active';

  return (
    <article
      key={milestone.id}
      aria-label={`Milestone details for ${milestone.company}`}
      className={`animate-panel-enter custom-scroll relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/78 backdrop-blur-xl ${
        compact ? '' : 'shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] lg:max-h-[580px] lg:overflow-y-auto'
      }`}
    >
      {/* Subtle geometric company monogram watermark */}
      <div className="pointer-events-none absolute -right-7 -top-7 z-0" aria-hidden="true">
        <CompanyMark
          company={milestone.company}
          monogram={milestone.monogram}
          accentColor={milestone.accentColor}
          logoDataUrl={milestone.logoDataUrl}
          employmentType={milestone.employmentType}
          size="watermark"
        />
      </div>

      <div
        className="h-px w-full shrink-0"
        aria-hidden="true"
        style={{
          background: `linear-gradient(90deg, transparent, ${milestone.accentColor}99, transparent)`,
        }}
      />

      <div className="relative z-10 flex flex-col gap-4 p-5">
        {/* Top Row: Monogram, Name, Role, Quiet Pencil Override */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <CompanyMark
              company={milestone.company}
              monogram={milestone.monogram}
              accentColor={milestone.accentColor}
              logoDataUrl={milestone.logoDataUrl}
              employmentType={milestone.employmentType}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono tabular-nums text-slate-400">
                <span style={{ color: milestone.accentColor }}>
                  {String(metrics.index + 1).padStart(2, '0')} / {String(totalCount).padStart(2, '0')}
                </span>
                {milestone.isCurrent && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-[#55E6A5]">Current role</span>
                  </>
                )}
                {isSampleData && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-500">Sample</span>
                  </>
                )}
              </div>
              <h2 className="mt-0.5 truncate font-display text-xl font-bold tracking-tight text-white">
                {milestone.company}
              </h2>
              <p className="truncate text-sm font-medium text-slate-300">{milestone.role}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onEditClick}
            title="Edit history / adjust private salary"
            aria-label="Edit milestone or private salary"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Clean Unboxed Metadata */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-y border-white/[0.06] py-2.5 text-xs text-slate-300">
          <span>{milestone.employmentType}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono tabular-nums">{formatDateRange(milestone, true)}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono tabular-nums text-slate-400">{metrics.durationLabel}</span>
          {milestone.location && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">{milestone.location}</span>
            </>
          )}
        </div>

        {/* Compensation Growth */}
        {!isBreak && (
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-slate-400">Package trajectory</p>
              <div className={`mt-1 flex flex-wrap items-baseline gap-2 ${salaryBlur}`}>
                {metrics.previousSalary !== null && (
                  <>
                    <span className="font-mono tabular-nums text-xs text-slate-400">
                      {formatSalary(metrics.previousSalary, currency)}
                    </span>
                    <ArrowRight className="h-3 w-3 text-slate-500" aria-hidden="true" />
                  </>
                )}
                <span className="font-mono tabular-nums text-xl font-bold text-white">
                  {milestone.salary !== null ? (
                    currency === 'USD_K' ? (
                      <AnimatedCounter
                        value={Math.round(milestone.salary * 2.4)}
                        prefix="$"
                        suffix="K"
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
                    <span className="text-sm font-medium text-slate-400">Not added (private)</span>
                  )}
                </span>
              </div>
            </div>

            {hasGrowth ? (
              <div
                className={`flex items-center gap-1 font-mono tabular-nums text-lg font-bold shrink-0 ${
                  isPositive ? 'text-[#55E6A5]' : 'text-rose-400'
                }`}
              >
                {isPositive ? (
                  <TrendingUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-4 w-4" aria-hidden="true" />
                )}
                <AnimatedCounter
                  value={metrics.growthPercent ?? 0}
                  prefix={isPositive ? '+' : ''}
                  suffix="%"
                  reducedMotion={reducedMotion}
                />
              </div>
            ) : (
              <span className="font-mono text-[11px] text-slate-400 shrink-0">Starting role</span>
            )}
          </div>
        )}

        {/* Career Insight */}
        {milestone.insight && (
          <div className="border-t border-white/[0.06] pt-3.5">
            <h3 className="text-xs font-semibold text-slate-300">Career insight</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300/90">{milestone.insight}</p>
          </div>
        )}

        {/* Skills (unboxed typographic separators) */}
        {milestone.skills.length > 0 && (
          <div className="border-t border-white/[0.06] pt-3.5">
            <h3 className="text-xs font-semibold text-slate-300">Core skills</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              {milestone.skills.map((s, idx) => (
                <span key={`${s}-${idx}`}>
                  <span>{s}</span>
                  {idx < milestone.skills.length - 1 && (
                    <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                  )}
                </span>
              ))}
            </p>
          </div>
        )}

        {/* Projects */}
        {milestone.projects.length > 0 && (
          <div className="border-t border-white/[0.06] pt-3.5">
            <h3 className="text-xs font-semibold text-slate-300">Key projects</h3>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
              {milestone.projects.map((p, i) => (
                <li key={`${p}-${i}`} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: milestone.accentColor }}
                    aria-hidden="true"
                  />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Responsibilities */}
        {milestone.responsibilities.length > 0 && !compact && (
          <div className="border-t border-white/[0.06] pt-3.5">
            <h3 className="text-xs font-semibold text-slate-300">Responsibilities</h3>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-400">
              {milestone.responsibilities.map((r, i) => (
                <li key={`${r}-${i}`} className="flex items-start gap-2">
                  <span className="mt-2 h-px w-2 shrink-0 bg-slate-600" aria-hidden="true" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}
