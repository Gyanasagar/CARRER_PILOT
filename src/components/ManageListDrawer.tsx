import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { CareerMilestone, CurrencyFormat, EmploymentType } from '../types/career';
import { formatDateRange, formatSalary } from '../data/sampleJourney';
import { CompanyMark } from './CompanyMark';

interface ManageListDrawerProps {
  open: boolean;
  milestones: CareerMilestone[];
  selectedIndex: number;
  currency: CurrencyFormat;
  onClose: () => void;
  onSelect: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onMarkCurrent: (id: string) => void;
  onEdit: (milestone: CareerMilestone) => void;
  onDelete: (milestone: CareerMilestone) => void;
  onAddPreset: (type: EmploymentType) => void;
  onCurrencyChange: (currency: CurrencyFormat) => void;
  onRestoreDefaults: () => void;
  onExportJson: () => void;
}

export function ManageListDrawer({
  open,
  milestones,
  selectedIndex,
  currency,
  onClose,
  onSelect,
  onMove,
  onMarkCurrent,
  onEdit,
  onDelete,
  onAddPreset,
  onCurrencyChange,
  onRestoreDefaults,
  onExportJson,
}: ManageListDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#04070D]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-drawer-title"
      onClick={onClose}
    >
      <div
        className="animate-panel-enter flex h-full w-full max-w-md flex-col border-l border-white/[0.1] bg-[#0E1525] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 id="manage-drawer-title" className="font-display text-base font-bold text-white">
              Manage journey
            </h2>
            <p className="text-xs text-slate-400">
              Reorder milestones, mark your current role, or add breaks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manager"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick add buttons + currency switch */}
        <div className="space-y-3 border-b border-white/[0.06] px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onAddPreset('Full-time')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-3 text-xs font-semibold text-[#060A14] hover:bg-[#6CB5FF]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Company</span>
            </button>
            <button
              type="button"
              onClick={() => onAddPreset('Internship')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Internship</span>
            </button>
            <button
              type="button"
              onClick={() => onAddPreset('Employment Break')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Break</span>
            </button>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-400">Currency format</span>
            <div className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#070B14] p-0.5">
              <button
                type="button"
                onClick={() => onCurrencyChange('INR_LPA')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  currency === 'INR_LPA' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ₹ LPA
              </button>
              <button
                type="button"
                onClick={() => onCurrencyChange('USD_K')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  currency === 'USD_K' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                $K USD
              </button>
            </div>
          </div>
        </div>

        {/* Ordered milestones list */}
        <div className="custom-scroll flex-1 divide-y divide-white/[0.06] overflow-y-auto px-5">
          {milestones.map((m, idx) => {
            const isSel = idx === selectedIndex;
            return (
              <div
                key={m.id}
                className={`flex items-start gap-3 py-3.5 transition-colors ${
                  isSel ? 'opacity-100' : 'opacity-90'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect(idx);
                    onClose();
                  }}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                >
                  <CompanyMark milestone={m} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-display text-sm font-semibold text-white">
                        {m.company}
                      </span>
                      {m.isCurrent && (
                        <span className="text-[10px] font-medium text-[#55E6A5] shrink-0">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-400">{m.role}</p>
                    <p className="mt-0.5 font-mono tabular-nums text-[11px] text-slate-500">
                      {formatDateRange(m, true)}
                      {m.employmentType !== 'Employment Break' && m.salary !== null
                        ? ` · ${formatSalary(m.salary, currency, true)}`
                        : ` · ${m.employmentType}`}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMove(idx, -1)}
                    aria-label={`Move ${m.company} earlier`}
                    title="Move earlier"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/[0.06] hover:text-white disabled:opacity-25"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === milestones.length - 1}
                    onClick={() => onMove(idx, 1)}
                    aria-label={`Move ${m.company} later`}
                    title="Move later"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/[0.06] hover:text-white disabled:opacity-25"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMarkCurrent(m.id)}
                    aria-label={`Mark ${m.company} as current role`}
                    title={m.isCurrent ? 'Current role' : 'Mark as current role'}
                    className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                      m.isCurrent
                        ? 'text-[#55E6A5]'
                        : 'text-slate-500 hover:bg-white/[0.06] hover:text-[#55E6A5]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEdit(m)}
                    aria-label={`Edit ${m.company}`}
                    title="Edit"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(m)}
                    aria-label={`Delete ${m.company}`}
                    title="Delete"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-5 py-4">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={onRestoreDefaults}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-400 hover:border-amber-400/30 hover:text-amber-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restore sample</span>
          </button>
        </div>
      </div>
    </div>
  );
}
