import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACCENT_SWATCHES,
  type CareerMilestone,
  type EmploymentType,
} from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import {
  formatDateRange,
  formatSalary,
  getCurrentYearMonth,
  makeMonogram,
} from '../../data/sampleData';
import { CompanyMark } from '../CompanyMark';

const TYPES: EmploymentType[] = [
  'Internship',
  'Full-time',
  'Contract',
  'Freelance',
  'Employment Break',
];

export function ManageHistoryModal() {
  const {
    manageHistoryOpen,
    setManageHistoryOpen,
    milestones,
    currency,
    setCurrency,
    saveMilestone,
    deleteMilestone,
    moveMilestone,
    markCurrentMilestone,
    restoreDefaults,
    showToast,
  } = useCareerStore();

  const [editing, setEditing] = useState<CareerMilestone | null>(null);
  const [creating, setCreating] = useState(false);

  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('Full-time');
  const [startDate, setStartDate] = useState(getCurrentYearMonth());
  const [endDate, setEndDate] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [salaryStr, setSalaryStr] = useState('');
  const [accentColor, setAccentColor] = useState(ACCENT_SWATCHES[0]);
  const [insight, setInsight] = useState('');

  if (!manageHistoryOpen) return null;

  const openEditor = (m: CareerMilestone) => {
    setCreating(false);
    setEditing(m);
    setCompany(m.company);
    setRole(m.role);
    setEmploymentType(m.employmentType);
    setStartDate(m.startDate);
    setEndDate(m.endDate ?? '');
    setIsCurrent(m.isCurrent);
    setSalaryStr(m.salary !== null ? String(m.salary) : '');
    setAccentColor(m.accentColor);
    setInsight(m.insight);
  };

  const openCreator = (type: EmploymentType) => {
    setEditing(null);
    setCreating(true);
    setCompany(type === 'Employment Break' ? 'Career Break' : '');
    setRole(type === 'Employment Break' ? 'Upskilling & Personal Time' : '');
    setEmploymentType(type);
    setStartDate(getCurrentYearMonth());
    setEndDate('');
    setIsCurrent(false);
    setSalaryStr('');
    setAccentColor(type === 'Employment Break' ? '#9275FF' : ACCENT_SWATCHES[1]);
    setInsight('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    const salary =
      employmentType === 'Employment Break' || salaryStr.trim() === ''
        ? null
        : Number(salaryStr);

    const record: CareerMilestone = editing
      ? {
          ...editing,
          company: company.trim(),
          role: role.trim(),
          employmentType,
          startDate,
          endDate: isCurrent ? null : endDate || null,
          isCurrent,
          salary: salary !== null && !Number.isNaN(salary) ? salary : null,
          accentColor,
          monogram: makeMonogram(company.trim()),
          insight: insight.trim() || editing.insight,
        }
      : {
          id: `manual-${Date.now()}`,
          company: company.trim(),
          role: role.trim(),
          employmentType,
          startDate,
          endDate: isCurrent ? null : endDate || null,
          isCurrent,
          salary: salary !== null && !Number.isNaN(salary) ? salary : null,
          monogram: makeMonogram(company.trim()),
          accentColor,
          logoDataUrl: null,
          skills: [],
          responsibilities: [],
          projects: [],
          insight: insight.trim() || 'Added privately via Manage History.',
        };

    saveMilestone(record, creating);
    setEditing(null);
    setCreating(false);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ milestones }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'careerchoice-history.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported career history JSON');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070D]/80 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-history-title"
      onClick={() => setManageHistoryOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-enter flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0D1424] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 id="manage-history-title" className="font-display text-lg font-bold text-white">
              Manage History & Private Compensation
            </h2>
            <p className="text-xs text-slate-400">
              Adjust private salaries, internships, employment breaks, or milestone order.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setManageHistoryOpen(false)}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto px-5 py-4">
          {editing || creating ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Company</label>
                  <input
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Designation</label>
                  <input
                    required
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Employment type</label>
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white focus:border-[#4DA3FF] focus:outline-none"
                  >
                    {TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Private salary (₹ LPA)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    disabled={employmentType === 'Employment Break'}
                    value={employmentType === 'Employment Break' ? '' : salaryStr}
                    onChange={(e) => setSalaryStr(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 font-mono text-sm text-white disabled:opacity-40 focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Start month</label>
                  <input
                    type="month"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 font-mono text-sm text-white focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                    <span>End month</span>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={isCurrent}
                        onChange={(e) => setIsCurrent(e.target.checked)}
                        className="accent-[#4DA3FF]"
                      />
                      <span>Current</span>
                    </label>
                  </div>
                  <input
                    type="month"
                    disabled={isCurrent}
                    value={isCurrent ? '' : endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 font-mono text-sm text-white disabled:opacity-40 focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Insight / notes</label>
                <textarea
                  rows={2}
                  value={insight}
                  onChange={(e) => setInsight(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-1.5">
                  {ACCENT_SWATCHES.slice(0, 6).map((sw) => (
                    <button
                      key={sw}
                      type="button"
                      onClick={() => setAccentColor(sw)}
                      className={`h-5 w-5 rounded-full ${accentColor === sw ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0D1424]' : 'opacity-70'}`}
                      style={{ backgroundColor: sw }}
                      aria-label={`Color ${sw}`}
                    />
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setCreating(false);
                    }}
                    className="h-9 rounded-lg border border-white/10 px-3.5 text-xs text-slate-300"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14]"
                  >
                    Save
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openCreator('Full-time')}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#4DA3FF] px-3 text-xs font-semibold text-[#060A14]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Company
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreator('Internship')}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/12 px-3 text-xs text-slate-200 hover:bg-white/[0.06]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Internship
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreator('Employment Break')}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/12 px-3 text-xs text-slate-200 hover:bg-white/[0.06]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Break
                  </button>
                </div>

                <div className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#070B14] p-0.5">
                  <button
                    type="button"
                    onClick={() => setCurrency('INR_LPA')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${currency === 'INR_LPA' ? 'bg-white/12 text-white' : 'text-slate-400'}`}
                  >
                    ₹ LPA
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrency('USD_K')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${currency === 'USD_K' ? 'bg-white/12 text-white' : 'text-slate-400'}`}
                  >
                    $K
                  </button>
                </div>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {milestones.map((m, idx) => (
                  <div key={m.id} className="flex items-center gap-3 py-3">
                    <CompanyMark company={m.company} monogram={m.monogram} accentColor={m.accentColor} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">
                        {m.company}
                        {m.isCurrent && <span className="ml-2 text-[10px] text-[#55E6A5]">Current</span>}
                      </p>
                      <p className="truncate text-xs text-slate-400">
                        {m.role} · {formatDateRange(m, true)} · {formatSalary(m.salary, currency, true)}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveMilestone(idx, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:text-white disabled:opacity-25"
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === milestones.length - 1}
                        onClick={() => moveMilestone(idx, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:text-white disabled:opacity-25"
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => markCurrentMilestone(m.id)}
                        className={`flex h-7 w-7 items-center justify-center rounded ${m.isCurrent ? 'text-[#55E6A5]' : 'text-slate-500 hover:text-[#55E6A5]'}`}
                        aria-label="Mark current"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditor(m)}
                        className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:text-white"
                        aria-label="Edit milestone"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMilestone(m.id)}
                        className="flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:text-rose-300"
                        aria-label="Delete milestone"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.08] px-5 py-3.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs text-slate-300 hover:bg-white/[0.06]"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <button
            type="button"
            onClick={restoreDefaults}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs text-slate-400 hover:text-amber-200"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restore sample
          </button>
        </div>
      </div>
    </div>
  );
}
