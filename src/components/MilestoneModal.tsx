import React, { useEffect, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import {
  ACCENT_SWATCHES,
  type CareerMilestone,
  type CurrencyFormat,
  type EmploymentType,
} from '../types/career';
import { getCurrentYearMonth, makeMonogram } from '../data/sampleJourney';
import { CompanyMark } from './CompanyMark';

interface MilestoneModalProps {
  open: boolean;
  editing: CareerMilestone | null;
  presetType?: EmploymentType;
  currency: CurrencyFormat;
  onClose: () => void;
  onSave: (milestone: CareerMilestone, isNew: boolean) => void;
}

const EMPLOYMENT_TYPES: EmploymentType[] = [
  'Internship',
  'Full-time',
  'Contract',
  'Freelance',
  'Employment Break',
];

function splitCommaOrNewline(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitLines(raw: string): string[] {
  return raw
    .split('\n')
    .map((s) => s.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}

export function MilestoneModal({
  open,
  editing,
  presetType = 'Full-time',
  currency,
  onClose,
  onSave,
}: MilestoneModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>(presetType);
  const [startDate, setStartDate] = useState(getCurrentYearMonth());
  const [endDate, setEndDate] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [salaryStr, setSalaryStr] = useState('');
  const [location, setLocation] = useState('');
  const [monogram, setMonogram] = useState('');
  const [accentColor, setAccentColor] = useState(ACCENT_SWATCHES[0]);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [skillsText, setSkillsText] = useState('');
  const [projectsText, setProjectsText] = useState('');
  const [responsibilitiesText, setResponsibilitiesText] = useState('');
  const [insight, setInsight] = useState('');
  const [quote, setQuote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setCompany(editing.company);
      setRole(editing.role);
      setEmploymentType(editing.employmentType);
      setStartDate(editing.startDate);
      setEndDate(editing.endDate ?? '');
      setIsCurrent(editing.isCurrent);
      setSalaryStr(editing.salary !== null ? String(editing.salary) : '');
      setLocation(editing.location ?? '');
      setMonogram(editing.monogram);
      setAccentColor(editing.accentColor);
      setLogoDataUrl(editing.logoDataUrl ?? null);
      setSkillsText(editing.skills.join(', '));
      setProjectsText(editing.projects.join('\n'));
      setResponsibilitiesText(editing.responsibilities.join('\n'));
      setInsight(editing.insight);
      setQuote(editing.quote);
    } else {
      const isBreakPreset = presetType === 'Employment Break';
      setCompany(isBreakPreset ? 'Career Sabbatical' : '');
      setRole(isBreakPreset ? 'Upskilling & Personal Growth' : '');
      setEmploymentType(presetType);
      setStartDate(getCurrentYearMonth());
      setEndDate('');
      setIsCurrent(!isBreakPreset);
      setSalaryStr('');
      setLocation('');
      setMonogram('');
      setAccentColor(
        isBreakPreset
          ? '#9275FF'
          : ACCENT_SWATCHES[Math.floor(Math.random() * 4)]
      );
      setLogoDataUrl(null);
      setSkillsText('');
      setProjectsText('');
      setResponsibilitiesText('');
      setInsight('');
      setQuote('');
    }
  }, [open, editing, presetType]);

  if (!open) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file (PNG, JPG, WebP, or SVG).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        try {
          setLogoDataUrl(canvas.toDataURL('image/png', 0.88));
          setError('');
        } catch {
          setError('Could not process that logo image.');
        }
      };
      img.onerror = () => setError('Could not read the selected image.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCompany = company.trim();
    const trimmedRole = role.trim();
    if (!trimmedCompany) {
      setError('Please enter a company or chapter name.');
      return;
    }
    if (!trimmedRole) {
      setError('Please enter a job designation or focus.');
      return;
    }
    if (!startDate) {
      setError('Please choose a joining date.');
      return;
    }
    if (!isCurrent && endDate && endDate < startDate) {
      setError('Leaving date cannot be earlier than joining date.');
      return;
    }

    let parsedSalary: number | null = null;
    if (salaryStr.trim() !== '' && employmentType !== 'Employment Break') {
      const n = Number(salaryStr);
      if (Number.isNaN(n) || n < 0) {
        setError('Please enter a valid positive package number.');
        return;
      }
      parsedSalary = Number(n.toFixed(2));
    }

    const saved: CareerMilestone = {
      id: editing ? editing.id : `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      company: trimmedCompany,
      role: trimmedRole,
      employmentType,
      startDate,
      endDate: isCurrent ? null : endDate || null,
      isCurrent,
      salary: parsedSalary,
      location: location.trim() || undefined,
      monogram: (monogram.trim() || makeMonogram(trimmedCompany)).slice(0, 2).toUpperCase(),
      accentColor,
      logoDataUrl,
      skills: splitCommaOrNewline(skillsText),
      projects: splitLines(projectsText),
      responsibilities: splitLines(responsibilitiesText),
      insight:
        insight.trim() ||
        'Every role sharpens execution, expands perspective, and raises your next career baseline.',
      quote:
        quote.trim() ||
        'Progress compounds quietly through consistent delivery and deliberate curiosity.',
    };

    onSave(saved, !editing);
  };

  const salaryUnitLabel = currency === 'USD_K' ? 'Annual package ($K)' : 'Annual package (₹ LPA)';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070D]/80 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="milestone-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-panel-enter custom-scroll relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0E1525] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4 sm:px-6">
          <div>
            <h2 id="milestone-modal-title" className="font-display text-lg font-bold text-white">
              {editing ? `Edit ${editing.company}` : 'Add career milestone'}
            </h2>
            <p className="text-xs text-slate-400">
              Changes update the graph immediately and persist in local storage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="custom-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Brand preview + Logo Upload + Swatches */}
          <div className="mb-5 flex flex-wrap items-center gap-4 border-b border-white/[0.06] pb-5">
            <CompanyMark
              milestone={{
                company: company || 'CO',
                monogram: monogram || makeMonogram(company || 'CO'),
                accentColor,
                logoDataUrl,
                employmentType,
              }}
              size="lg"
            />
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.08]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload logo</span>
              </button>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setLogoDataUrl(null)}
                  className="text-xs text-slate-400 hover:text-rose-300"
                >
                  Remove
                </button>
              )}
              <div className="flex items-center gap-1.5">
                {ACCENT_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Set accent color ${swatch}`}
                    onClick={() => setAccentColor(swatch)}
                    className={`h-5 w-5 rounded-full transition-transform ${
                      accentColor === swatch ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0E1525]' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Company / chapter name
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g., Stripe"
                required
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Job designation
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g., Staff Frontend Engineer"
                required
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Employment type
              </label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white focus:border-[#4DA3FF] focus:outline-none"
              >
                {EMPLOYMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                {employmentType === 'Employment Break' ? 'Package (not applicable)' : salaryUnitLabel}
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                disabled={employmentType === 'Employment Break'}
                value={employmentType === 'Employment Break' ? '' : salaryStr}
                onChange={(e) => setSalaryStr(e.target.value)}
                placeholder={currency === 'USD_K' ? 'e.g., 145' : 'e.g., 32'}
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 font-mono tabular-nums text-sm text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none disabled:opacity-40"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Joining date
              </label>
              <input
                type="month"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 font-mono text-sm text-white focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">Leaving date</label>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    checked={isCurrent}
                    onChange={(e) => {
                      setIsCurrent(e.target.checked);
                      if (e.target.checked) setEndDate('');
                    }}
                    className="h-3.5 w-3.5 rounded accent-[#4DA3FF]"
                  />
                  <span>Current role</span>
                </label>
              </div>
              <input
                type="month"
                value={isCurrent ? '' : endDate}
                disabled={isCurrent}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 font-mono text-sm text-white focus:border-[#4DA3FF] focus:outline-none disabled:opacity-40"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Location (optional)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Bengaluru / Remote"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Monogram (2 letters)
              </label>
              <input
                type="text"
                maxLength={2}
                value={monogram}
                onChange={(e) => setMonogram(e.target.value.toUpperCase())}
                placeholder={makeMonogram(company || 'CO')}
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 font-mono text-sm uppercase text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Skills acquired (comma-separated)
              </label>
              <input
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="React, TypeScript, Distributed Systems, Leadership"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Important projects (one per line)
                </label>
                <textarea
                  rows={3}
                  value={projectsText}
                  onChange={(e) => setProjectsText(e.target.value)}
                  placeholder="Enterprise dashboard&#10;Real-time analytics engine"
                  className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Major responsibilities (one per line)
                </label>
                <textarea
                  rows={3}
                  value={responsibilitiesText}
                  onChange={(e) => setResponsibilitiesText(e.target.value)}
                  placeholder="Owned frontend architecture&#10;Mentored junior engineers"
                  className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Career progression insight / description
              </label>
              <textarea
                rows={2}
                value={insight}
                onChange={(e) => setInsight(e.target.value)}
                placeholder="Summarize what changed at this stage in your career."
                className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Short quote shown above chart (optional)
              </label>
              <input
                type="text"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Every opportunity builds your next chapter."
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-white/10 bg-transparent px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#4DA3FF] px-5 text-xs font-semibold text-[#060A14] transition-colors hover:bg-[#6CB5FF]"
            >
              {editing ? 'Save changes' : 'Add to trajectory'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
