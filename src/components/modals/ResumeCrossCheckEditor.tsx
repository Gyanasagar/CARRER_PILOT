import { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { CareerMilestone, ResumeProfile } from '../../types/career';
import { crossCheckParsedResume } from '../../utils/resumeCrossCheck';

interface Props {
  profileDraft: Partial<ResumeProfile>;
  onProfileChange: (next: Partial<ResumeProfile>) => void;
  skillsDraft: string;
  onSkillsChange: (next: string) => void;
  milestonesDraft: CareerMilestone[];
  onMilestonesChange: (next: CareerMilestone[]) => void;
}

export function ResumeCrossCheckEditor({
  profileDraft,
  onProfileChange,
  skillsDraft,
  onSkillsChange,
  milestonesDraft,
  onMilestonesChange,
}: Props) {
  const parsedSkills = useMemo(
    () =>
      skillsDraft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [skillsDraft]
  );

  const report = useMemo(
    () =>
      crossCheckParsedResume(
        { ...profileDraft, coreSkills: parsedSkills },
        milestonesDraft
      ),
    [profileDraft, parsedSkills, milestonesDraft]
  );

  function updateMilestone(index: number, patch: Partial<CareerMilestone>) {
    onMilestonesChange(
      milestonesDraft.map((m, i) => (i === index ? { ...m, ...patch } : m))
    );
  }

  function removeMilestone(index: number) {
    onMilestonesChange(milestonesDraft.filter((_, i) => i !== index));
  }

  function addBlankMilestone() {
    const ym = new Date().toISOString().slice(0, 7);
    onMilestonesChange([
      ...milestonesDraft,
      {
        id: `manual-${Date.now()}`,
        company: 'Company Name',
        role: 'Job Title',
        employmentType: 'Full-time',
        startDate: ym,
        endDate: null,
        isCurrent: true,
        salary: null,
        location: profileDraft.location || 'Remote',
        monogram: 'CO',
        accentColor: '#36E0D0',
        logoDataUrl: null,
        skills: parsedSkills.slice(0, 4),
        responsibilities: ['Key deliverable or impact'],
        projects: [],
        insight: 'Added during profile verification.',
      },
    ]);
  }

  const scoreTone =
    report.overallScore >= 80
      ? 'text-[#55E6A5] border-[#55E6A5]/35 bg-[#55E6A5]/10'
      : report.overallScore >= 55
        ? 'text-amber-300 border-amber-400/35 bg-amber-400/10'
        : 'text-rose-300 border-rose-400/35 bg-rose-400/10';

  return (
    <div className="space-y-4">
      {/* Verification Score Strip */}
      <div className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${scoreTone}`}>
        <div>
          <p className="text-xs font-bold text-white">
            AI Resume Cross-Check · {report.overallScore}% Verified
          </p>
          <p className="text-[11px] opacity-90">
            {report.readyToSave
              ? 'Review highlighted fields below and edit anything before saving.'
              : 'Please fill missing required details (name, email, or at least one role).'}
          </p>
        </div>
        <span className="font-mono text-sm font-extrabold">{report.overallScore}%</span>
      </div>

      {/* Field-by-field Status Summary */}
      <div className="grid gap-1.5 sm:grid-cols-2">
        {report.items.map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-2 rounded-lg border border-white/[0.07] bg-[#070B14]/70 px-2.5 py-2"
          >
            {item.status === 'verified' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#55E6A5]" />
            ) : item.status === 'review' ? (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            ) : (
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-white">{item.label}</p>
              <p className="truncate text-[10px] text-slate-400">{item.detail}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Editable Core Profile Fields */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-300">Full Name</span>
          <input
            value={profileDraft.fullName ?? ''}
            onChange={(e) => onProfileChange({ ...profileDraft, fullName: e.target.value })}
            placeholder="Your full name"
            className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-300">Email Address</span>
          <input
            value={profileDraft.email ?? ''}
            onChange={(e) => onProfileChange({ ...profileDraft, email: e.target.value })}
            placeholder="you@domain.com"
            className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-300">Location</span>
          <input
            value={profileDraft.location ?? ''}
            onChange={(e) => onProfileChange({ ...profileDraft, location: e.target.value })}
            placeholder="Bengaluru, India / Remote"
            className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-300">Headline / Target Role</span>
          <input
            value={profileDraft.headline ?? ''}
            onChange={(e) => onProfileChange({ ...profileDraft, headline: e.target.value })}
            placeholder="Senior Frontend Engineer"
            className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
          />
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-[11px] font-medium text-slate-300">
          Verified Skills (comma separated — powers live job matching)
        </span>
        <textarea
          rows={2}
          value={skillsDraft}
          onChange={(e) => onSkillsChange(e.target.value)}
          placeholder="React, TypeScript, Node.js, AWS, System Design"
          className="w-full rounded-lg border border-white/10 bg-[#070B14] p-2.5 text-xs text-[#36E0D0] placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
        />
      </label>

      {/* Auto-Fill Vault Preview */}
      {(profileDraft.phone ||
        profileDraft.githubUrl ||
        profileDraft.linkedinUrl ||
        profileDraft.portfolioUrl ||
        (profileDraft.certifications && profileDraft.certifications.length > 0) ||
        (profileDraft.languages && profileDraft.languages.length > 0) ||
        profileDraft.autoFillVault?.noticePeriod ||
        profileDraft.autoFillVault?.workAuthorization) && (
        <div className="rounded-xl border border-[#36E0D0]/25 bg-[#36E0D0]/[0.04] p-3">
          <p className="mb-2 text-[11px] font-semibold text-[#36E0D0]">
            Auto-Fill Vault (saved privately for one-click job forms)
          </p>
          <div className="grid gap-1.5 text-[11px] sm:grid-cols-2">
            {profileDraft.phone && (
              <div className="truncate text-slate-300">
                <span className="text-slate-500">Phone:</span> {profileDraft.phone}
              </div>
            )}
            {profileDraft.linkedinUrl && (
              <div className="truncate text-slate-300">
                <span className="text-slate-500">LinkedIn:</span> {profileDraft.linkedinUrl}
              </div>
            )}
            {profileDraft.githubUrl && (
              <div className="truncate text-slate-300">
                <span className="text-slate-500">GitHub:</span> {profileDraft.githubUrl}
              </div>
            )}
            {profileDraft.portfolioUrl && (
              <div className="truncate text-slate-300">
                <span className="text-slate-500">Portfolio:</span> {profileDraft.portfolioUrl}
              </div>
            )}
            {profileDraft.autoFillVault?.noticePeriod && (
              <div className="truncate text-slate-300">
                <span className="text-slate-500">Notice:</span> {profileDraft.autoFillVault.noticePeriod}
              </div>
            )}
            {profileDraft.autoFillVault?.workAuthorization && (
              <div className="truncate text-slate-300">
                <span className="text-slate-500">Work Auth:</span> {profileDraft.autoFillVault.workAuthorization}
              </div>
            )}
            {profileDraft.certifications && profileDraft.certifications.length > 0 && (
              <div className="truncate text-slate-300 sm:col-span-2">
                <span className="text-slate-500">Certifications:</span> {profileDraft.certifications.join(', ')}
              </div>
            )}
            {profileDraft.languages && profileDraft.languages.length > 0 && (
              <div className="truncate text-slate-300 sm:col-span-2">
                <span className="text-slate-500">Languages:</span> {profileDraft.languages.join(', ')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Editable Work Milestones */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold text-slate-200">
            Extracted Work Roles ({milestonesDraft.length})
          </p>
          <button
            type="button"
            onClick={addBlankMilestone}
            className="inline-flex items-center gap-1 rounded-lg border border-white/12 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/[0.06]"
          >
            <Plus className="h-3 w-3" />
            <span>Add Role</span>
          </button>
        </div>

        <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
          {milestonesDraft.map((m, idx) => {
            const isEdu = /(university|college|high school|b\.?tech|bachelor|master of)/i.test(
              `${m.company} ${m.role}`
            );
            const isMissingCompany = /^company\s*\(edit\)$/i.test(m.company.trim()) || !m.company.trim();
            const isBadDate = report.invertedDateIndices.includes(idx);
            return (
              <div
                key={m.id}
                className={`rounded-xl border p-2.5 ${
                  isEdu || isBadDate || isMissingCompany
                    ? 'border-amber-400/40 bg-amber-400/5'
                    : 'border-white/[0.08] bg-[#070B14]/75'
                }`}
              >
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <input
                    value={m.company}
                    onChange={(e) =>
                      updateMilestone(idx, {
                        company: e.target.value,
                        monogram:
                          e.target.value
                            .replace(/[^a-zA-Z0-9]/g, '')
                            .slice(0, 2)
                            .toUpperCase() || 'CO',
                      })
                    }
                    placeholder="Company"
                    className="h-8 rounded-lg border border-white/10 bg-[#0D1424] px-2.5 text-xs font-semibold text-white focus:border-[#4DA3FF] focus:outline-none"
                  />
                  <input
                    value={m.role}
                    onChange={(e) => updateMilestone(idx, { role: e.target.value })}
                    placeholder="Role Title"
                    className="h-8 rounded-lg border border-white/10 bg-[#0D1424] px-2.5 text-xs text-slate-200 focus:border-[#4DA3FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeMilestone(idx)}
                    aria-label={`Remove ${m.company}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                  <input
                    type="month"
                    value={m.startDate}
                    onChange={(e) => updateMilestone(idx, { startDate: e.target.value })}
                    className="h-7 rounded-md border border-white/10 bg-[#0D1424] px-2 text-slate-200"
                  />
                  <span className="text-slate-500">to</span>
                  {m.isCurrent ? (
                    <span className="rounded-md bg-[#36E0D0]/15 px-2 py-1 font-mono text-[10px] text-[#36E0D0]">
                      Present
                    </span>
                  ) : (
                    <input
                      type="month"
                      value={m.endDate || ''}
                      onChange={(e) => updateMilestone(idx, { endDate: e.target.value || null })}
                      className="h-7 rounded-md border border-white/10 bg-[#0D1424] px-2 text-slate-200"
                    />
                  )}
                  <label className="ml-auto inline-flex items-center gap-1.5 text-slate-400">
                    <input
                      type="checkbox"
                      checked={m.isCurrent}
                      onChange={(e) =>
                        updateMilestone(idx, {
                          isCurrent: e.target.checked,
                          endDate: e.target.checked ? null : m.endDate,
                        })
                      }
                    />
                    <span>Current</span>
                  </label>
                </div>
                {(isEdu || isBadDate || isMissingCompany) && (
                  <p className="mt-1.5 text-[10px] text-amber-300">
                    {isEdu
                      ? 'Looks like an education entry — delete it if you want your graph to be work-only.'
                      : isMissingCompany
                        ? 'Company name was not on the same line — please type the employer name (e.g. TCS).'
                        : 'End date is earlier than start date — please fix.'}
                  </p>
                )}
              </div>
            );
          })}
          {milestonesDraft.length === 0 && (
            <p className="rounded-xl border border-dashed border-white/15 px-3 py-4 text-center text-xs text-slate-400">
              No roles listed yet. Click &ldquo;Add Role&rdquo; above or go back to re-upload.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
