import { useMemo, useState } from 'react';
import { Check, Plus, ScanLine, X } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { formatDateRange } from '../../data/sampleData';

export function ResumeStudioView() {
  const {
    profile,
    updateProfile,
    milestones,
    saveMilestone,
    scoredJobs,
    showToast,
  } = useCareerStore();

  const [targetJobId, setTargetJobId] = useState(scoredJobs[0]?.job.id ?? '');
  const [newSkill, setNewSkill] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{ score: number; matched: number; total: number } | null>(null);

  const targetScored = useMemo(
    () => scoredJobs.find((s) => s.job.id === targetJobId) ?? scoredJobs[0] ?? null,
    [scoredJobs, targetJobId]
  );

  const handleAddSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (profile.coreSkills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setNewSkill('');
      return;
    }
    updateProfile({ coreSkills: [...profile.coreSkills, trimmed] });
    // Auto-sync added skill onto current milestone so the graph stays synced
    const currentIdx = milestones.findIndex((m) => m.isCurrent);
    if (currentIdx >= 0) {
      const cur = milestones[currentIdx];
      saveMilestone({ ...cur, skills: [...cur.skills, trimmed] }, false);
    }
    setNewSkill('');
  };

  const handleRemoveSkill = (skill: string) => {
    updateProfile({ coreSkills: profile.coreSkills.filter((s) => s !== skill) });
  };

  const runLaserScan = () => {
    if (!targetScored || scanning) return;
    setScanning(true);
    setScanResult(null);
    window.setTimeout(() => {
      const total = targetScored.match.matchedKeywords.length + targetScored.match.missingKeywords.length;
      const matched = targetScored.match.matchedKeywords.length;
      const score = Math.min(98, Math.max(72, Math.round(targetScored.match.total * 0.72 + 26)));
      setScanning(false);
      setScanResult({ score, matched, total });
      showToast(`ATS scan complete: ${score}/100 for ${targetScored.job.company}`);
    }, 1100);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      {/* Left: Single-Column ATS Resume Editor */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5 backdrop-blur-xl sm:p-6">
        {scanning && (
          <div
            className="pointer-events-none absolute inset-x-0 z-20 h-1 bg-gradient-to-r from-transparent via-[#36E0D0] to-transparent shadow-[0_0_24px_#36E0D0]"
            style={{ animation: 'laserScan 1.1s ease-in-out infinite' }}
            aria-hidden="true"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">ATS Resume Studio</h2>
            <p className="text-xs text-slate-400">
              Edits sync immediately to your Career Journey Graph and tailored job packs.
            </p>
          </div>
          <button
            type="button"
            onClick={runLaserScan}
            disabled={scanning}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9275FF] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#A68EFF] disabled:opacity-60"
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span>{scanning ? 'Scanning…' : 'Run ATS Scan'}</span>
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">Full name</label>
              <input
                type="text"
                value={profile.fullName}
                onChange={(e) => updateProfile({ fullName: e.target.value })}
                className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">Location</label>
              <input
                type="text"
                value={profile.location}
                onChange={(e) => updateProfile({ location: e.target.value })}
                className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">Headline</label>
            <input
              type="text"
              value={profile.headline}
              onChange={(e) => updateProfile({ headline: e.target.value })}
              className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-sm text-white focus:border-[#4DA3FF] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">Professional summary</label>
            <textarea
              rows={3}
              value={profile.summary}
              onChange={(e) => updateProfile({ summary: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs leading-relaxed text-slate-200 focus:border-[#4DA3FF] focus:outline-none"
            />
          </div>

          {/* Core Skills Editor */}
          <div>
            <label className="mb-2 block text-[11px] font-medium text-slate-400">
              Verified skills (auto-syncs to current milestone)
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {profile.coreSkills.map((sk) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => handleRemoveSkill(sk)}
                  title="Remove skill"
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#070B14] px-2.5 py-1 text-xs text-slate-200 hover:border-rose-400/40 hover:text-rose-200"
                >
                  <span>{sk}</span>
                  <X className="h-3 w-3 text-slate-500" />
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkill();
                  }
                }}
                placeholder="Add skill (e.g., Kubernetes)"
                className="h-9 flex-1 rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddSkill}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-white hover:bg-white/[0.08]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Synced Experience Rows (Editing updates Journey Graph live!) */}
          <div className="border-t border-white/[0.06] pt-4">
            <h3 className="mb-3 text-xs font-semibold text-slate-300">
              Experience timeline (synced with graph)
            </h3>
            <div className="space-y-3">
              {[...milestones].reverse().map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/[0.06] bg-[#070B14]/70 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={m.role}
                      onChange={(e) => saveMilestone({ ...m, role: e.target.value }, false)}
                      className="flex-1 bg-transparent font-display text-sm font-bold text-white focus:outline-none"
                      aria-label={`Role at ${m.company}`}
                    />
                    <span className="font-mono text-[11px] text-slate-500">
                      {formatDateRange(m, true)}
                    </span>
                  </div>
                  <p className="text-xs font-medium" style={{ color: m.accentColor }}>
                    {m.company} · {m.employmentType}
                  </p>
                  <textarea
                    rows={2}
                    value={m.responsibilities.join('\n')}
                    onChange={(e) =>
                      saveMilestone(
                        {
                          ...m,
                          responsibilities: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                        },
                        false
                      )
                    }
                    className="mt-2 w-full rounded-md border border-white/[0.06] bg-[#0D1424] px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-300 focus:border-[#4DA3FF] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Live JD Keyword Diff Panel */}
      <aside className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#101827]/78 p-5 backdrop-blur-xl">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-white">
            Compare against live JD
          </label>
          <select
            value={targetJobId}
            onChange={(e) => {
              setTargetJobId(e.target.value);
              setScanResult(null);
            }}
            className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
          >
            {scoredJobs.map(({ job, match }) => (
              <option key={job.id} value={job.id}>
                {job.company} — {job.role} ({match.total}%)
              </option>
            ))}
          </select>
        </div>

        {scanResult && (
          <div className="rounded-xl border border-[#55E6A5]/30 bg-[#55E6A5]/10 p-3.5 text-center">
            <p className="font-mono text-2xl font-bold text-[#55E6A5]">{scanResult.score}/100</p>
            <p className="text-[11px] text-slate-200">
              {scanResult.matched} of {scanResult.total} target keywords matched
            </p>
          </div>
        )}

        {targetScored && (
          <div className="space-y-4 text-xs">
            <div>
              <p className="mb-1.5 font-semibold text-[#55E6A5]">
                Matched keywords ({targetScored.match.matchedKeywords.length})
              </p>
              <p className="leading-relaxed text-slate-200">
                {targetScored.match.matchedKeywords.map((kw, i) => (
                  <span key={kw}>
                    <span className="inline-flex items-center gap-1">
                      <Check className="h-3 w-3 text-[#55E6A5]" />
                      {kw}
                    </span>
                    {i < targetScored.match.matchedKeywords.length - 1 && (
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                    )}
                  </span>
                ))}
              </p>
            </div>

            {targetScored.match.missingKeywords.length > 0 && (
              <div className="border-t border-white/[0.06] pt-3">
                <p className="mb-1.5 font-semibold text-amber-300">
                  Missing keywords (tap to add)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {targetScored.match.missingKeywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => {
                        updateProfile({ coreSkills: [...profile.coreSkills, kw] });
                        showToast(`Added "${kw}" to resume & match profile`);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-amber-400/20"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{kw}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
