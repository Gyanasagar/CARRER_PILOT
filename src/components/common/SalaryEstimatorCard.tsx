import { useMemo, useState } from 'react';
import { Calculator, Lock } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { ALL_ROLE_LEVELS, ROLE_FUNCTIONS } from '../../utils/roleTaxonomy';
import type { RoleFunction, RoleLevel } from '../../types/career';

// Deterministic India LPA baseline ranges indexed by seniority (strictly private market estimator)
const BASE_LPA: Record<RoleLevel, [number, number]> = {
  Internship: [3, 6],
  Fresher: [5, 11],
  'Mid-Level': [13, 25],
  Senior: [24, 46],
  Staff: [44, 78],
  Lead: [32, 60],
  Director: [64, 120],
  Executive: [130, 260],
};

const FUNCTION_MULT: Partial<Record<RoleFunction, number>> = {
  Engineering: 1.15,
  'Data & AI': 1.2,
  Product: 1.12,
  Design: 0.96,
  Finance: 1.0,
  'Sales & Growth': 0.98,
  Marketing: 0.9,
  Operations: 0.88,
  'HR & People': 0.84,
  Support: 0.8,
  Legal: 1.02,
  Executive: 1.32,
};

const LOCATION_MULT: Array<{ id: string; label: string; mult: number }> = [
  { id: 'blr', label: 'Bengaluru / Hyderabad', mult: 1.12 },
  { id: 'mum', label: 'Mumbai / Delhi NCR', mult: 1.08 },
  { id: 'pune', label: 'Pune / Chennai', mult: 0.96 },
  { id: 'tier2', label: 'Other India City', mult: 0.84 },
  { id: 'remote', label: 'Global Remote', mult: 1.48 },
];

export function SalaryEstimatorCard() {
  const { profile, currency } = useCareerStore();
  const yrs = profile.yearsExperience ?? 0;
  const [roleFn, setRoleFn] = useState<RoleFunction>('Engineering');
  const [level, setLevel] = useState<RoleLevel>(
    yrs >= 6 ? 'Senior' : yrs >= 3 ? 'Mid-Level' : 'Fresher'
  );
  const [locId, setLocId] = useState('blr');
  const [skillCount, setSkillCount] = useState(Math.max(4, Math.min(18, profile.coreSkills.length || 6)));

  const estimate = useMemo(() => {
    const base = BASE_LPA[level] || [12, 24];
    const fnMult = FUNCTION_MULT[roleFn] ?? 1.0;
    const locMult = LOCATION_MULT.find((l) => l.id === locId)?.mult ?? 1.0;
    const skillBoost = 1 + Math.min(0.22, Math.max(0, skillCount - 5) * 0.02);

    const lowLpa = Math.round(base[0] * fnMult * locMult * skillBoost);
    const highLpa = Math.round(base[1] * fnMult * locMult * skillBoost);
    const midLpa = Math.round((lowLpa + highLpa) / 2);

    if (currency === 'USD_K') {
      const toUsdK = (lpa: number) => Math.round(lpa * 2.4);
      return {
        range: `$${toUsdK(lowLpa)}K – $${toUsdK(highLpa)}K`,
        median: `$${toUsdK(midLpa)}K`,
      };
    }
    return {
      range: `₹${lowLpa} – ₹${highLpa} LPA`,
      median: `₹${midLpa} LPA`,
    };
  }, [level, roleFn, locId, skillCount, currency]);

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0E1422] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#55E6A5]" />
          <div>
            <h3 className="font-display text-sm font-bold text-white">Private Salary Estimator</h3>
            <p className="text-[11px] text-slate-400">
              Benchmark market range across role, seniority, city, and skill depth.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#070B14] px-2 py-0.5 text-[10px] text-slate-400">
          <Lock className="h-3 w-3 text-[#55E6A5]" />
          Private only
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-slate-500">Function</span>
          <select
            value={roleFn}
            onChange={(e) => setRoleFn(e.target.value as RoleFunction)}
            className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-[#55E6A5] focus:outline-none"
          >
            {ROLE_FUNCTIONS.filter((r) => r.id !== 'All').map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-slate-500">Seniority</span>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value as RoleLevel)}
            className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-[#55E6A5] focus:outline-none"
          >
            {ALL_ROLE_LEVELS.filter((l) => l.id !== 'All').map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-slate-500">Market</span>
          <select
            value={locId}
            onChange={(e) => setLocId(e.target.value)}
            className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-[#55E6A5] focus:outline-none"
          >
            {LOCATION_MULT.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wide text-slate-500">
            <span>Verified Skills</span>
            <span className="font-mono text-[#55E6A5]">{skillCount}</span>
          </span>
          <input
            type="range"
            min={2}
            max={20}
            value={skillCount}
            onChange={(e) => setSkillCount(Number(e.target.value))}
            className="mt-2.5 w-full accent-[#55E6A5]"
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#55E6A5]/25 bg-[#55E6A5]/[0.06] px-4 py-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
            Estimated Market Band
          </p>
          <p className="font-mono text-xl font-bold text-white">{estimate.range}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wide text-slate-400">Target Median</p>
          <p className="font-mono text-base font-bold text-[#55E6A5]">{estimate.median}</p>
        </div>
      </div>
    </div>
  );
}
