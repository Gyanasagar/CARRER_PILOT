import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  FileText,
  Globe,
  GraduationCap,
  GripVertical,
  HelpCircle,
  Layers,
  Plus,
  Printer,
  ScanLine,
  Trash2,
  X,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { formatDateRange } from '../../data/sampleData';
import { PortfolioEditor } from '../my-career/PortfolioEditor';
import { runAtsAuditViaAI, type AtsAuditResult } from '../../services/aiService';
import type { EducationItem, EducationLevel, ResumeTemplateId } from '../../types/career';
import { CompanyMark } from '../CompanyMark';

type CareerSubTab = 'resume' | 'portfolio';

const RESUME_TEMPLATES: Array<{ id: ResumeTemplateId; label: string }> = [
  { id: 'classic-ats', label: 'Classic ATS' },
  { id: 'modern-clean', label: 'Modern Clean' },
  { id: 'executive', label: 'Executive' },
];

export function ResumeStudioView({
  onNavigatePath = () => {},
}: {
  onNavigatePath?: (path: string) => void;
}) {
  const {
    profile,
    updateProfile,
    milestones,
    saveMilestone,
    reorderMilestones,
    education,
    saveEducation,
    deleteEducation,
    reorderEducation,
    portfolioCaseStudies,
    removeCaseStudy,
    reorderCaseStudies,
    scoredJobs,
    showToast,
    setActiveTab,
    resumeTracks,
    activeTrackId,
    saveResumeTrack,
    switchResumeTrack,
    deleteResumeTrack,
    resumeTemplate,
    setResumeTemplate,
    resumeSubTabRequest,
    setResumeSubTabRequest,
  } = useCareerStore();

  const [subTab, setSubTab] = useState<CareerSubTab>('resume');
  const [targetJobId, setTargetJobId] = useState(scoredJobs[0]?.job.id ?? '');
  const [newSkill, setNewSkill] = useState('');
  const [newTrackName, setNewTrackName] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<AtsAuditResult | null>(null);
  const [showAtsGuide, setShowAtsGuide] = useState(false);

  // Drag-and-reorder state
  const [dragExpIdx, setDragExpIdx] = useState<number | null>(null);
  const [overExpIdx, setOverExpIdx] = useState<number | null>(null);
  const [dragEduIdx, setDragEduIdx] = useState<number | null>(null);
  const [overEduIdx, setOverEduIdx] = useState<number | null>(null);
  const [dragProjIdx, setDragProjIdx] = useState<number | null>(null);
  const [overProjIdx, setOverProjIdx] = useState<number | null>(null);

  // New education inline form
  const [addingEdu, setAddingEdu] = useState(false);
  const [eduDraft, setEduDraft] = useState<Omit<EducationItem, 'id'>>({
    level: 'college',
    institution: '',
    degree: '',
    field: '',
    startYear: '',
    endYear: '',
    highlights: '',
  });

  useEffect(() => {
    if (resumeSubTabRequest) {
      if (resumeSubTabRequest === 'ai-tools') {
        setActiveTab('ai-tools');
      } else {
        setSubTab(resumeSubTabRequest === 'portfolio' ? 'portfolio' : 'resume');
      }
      setResumeSubTabRequest(null);
    }
  }, [resumeSubTabRequest, setResumeSubTabRequest, setActiveTab]);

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

  const handleAddEducation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eduDraft.institution.trim()) return;
    saveEducation(
      {
        id: `edu-${Date.now()}`,
        level: eduDraft.level,
        institution: eduDraft.institution.trim(),
        degree: eduDraft.degree.trim() || (eduDraft.level === 'school' ? 'High School' : 'Degree'),
        field: eduDraft.field.trim(),
        startYear: eduDraft.startYear.trim(),
        endYear: eduDraft.endYear.trim(),
        highlights: eduDraft.highlights.trim(),
      },
      true
    );
    setEduDraft({
      level: 'college',
      institution: '',
      degree: '',
      field: '',
      startYear: '',
      endYear: '',
      highlights: '',
    });
    setAddingEdu(false);
  };

  const runLaserScan = async () => {
    if (!targetScored || scanning) return;
    setScanning(true);
    setScanResult(null);
    try {
      const res = await runAtsAuditViaAI({
        resumeSummary: profile.summary,
        skills: profile.coreSkills,
        jobDescription: `${targetScored.job.role} at ${targetScored.job.company}. Required: ${targetScored.job.requiredSkills.join(', ')}. ${targetScored.job.jdSummary}`,
      });
      setScanResult(res);
      showToast(`ATS scan complete (${res.score}/100) — check the right panel for exact fixes`);
    } finally {
      setScanning(false);
    }
  };

  const handleSaveTrack = () => {
    const label = newTrackName.trim() || `${profile.headline.slice(0, 22) || 'Track'} v${resumeTracks.length + 1}`;
    saveResumeTrack({
      id: `trk-${Date.now()}`,
      label,
      targetRole: profile.headline,
      summary: profile.summary,
      highlightedSkills: [...profile.coreSkills],
      updatedAt: new Date().toISOString(),
    });
    setNewTrackName('');
  };

  const completion = useMemo(() => {
    let score = 0;
    if (profile.fullName.trim()) score += 15;
    if (profile.headline.trim()) score += 15;
    if (profile.summary.trim().length >= 40) score += 20;
    if (profile.coreSkills.length >= 5) score += 15;
    if (milestones.length >= 1) score += 15;
    if (education.length >= 1) score += 10;
    if (resumeTracks.length >= 1) score += 10;
    return Math.min(100, score);
  }, [profile, milestones.length, education.length, resumeTracks.length]);

  const atsHealthChecks = useMemo(() => {
    const summaryOk = profile.summary.trim().length >= 60;
    const contactOk = Boolean(profile.fullName.trim() && profile.location.trim());
    const skillsOk = profile.coreSkills.length >= 6;
    const expOk = milestones.some((m) => m.responsibilities.length >= 2);
    return [
      {
        label: 'Role & Contact Header',
        done: contactOk,
        tip: contactOk ? 'Clear name and location ready for ATS parsers.' : 'Add your full name and location.',
      },
      {
        label: 'Focused Summary',
        done: summaryOk,
        tip: summaryOk ? 'Summary has enough context to extract keywords.' : 'Write 2–3 clear lines summarizing your work.',
      },
      {
        label: 'Core Skill Signals',
        done: skillsOk,
        tip: skillsOk ? `${profile.coreSkills.length} searchable skills listed.` : 'Add at least 6 real tools/skills you use.',
      },
      {
        label: 'Actionable Experience Bullets',
        done: expOk,
        tip: expOk ? 'Experience cards include concrete responsibilities.' : 'Add 2+ bullet lines per role.',
      },
    ];
  }, [profile, milestones]);

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'resume' as const, label: 'My Career & Resume', icon: FileText },
            { id: 'portfolio' as const, label: '3D Portfolio Builder', icon: Globe },
          ].map((t) => {
            const Icon = t.icon;
            const act = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors ${
                  act
                    ? 'bg-[#4DA3FF] text-[#060A14]'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          <span className="text-slate-400">Profile strength</span>
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-[#55E6A5] transition-all duration-300"
              style={{ width: `${completion}%` }}
            />
          </div>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-[#55E6A5]">
            {completion}%
          </span>
        </div>
      </div>

      {subTab === 'portfolio' && <PortfolioEditor onNavigatePath={onNavigatePath} />}

      {subTab === 'resume' && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_370px]">
          {/* Left Column: Clean Profile + Visual Draggable Cards */}
          <div className="space-y-5">
            {/* Master Identity & Tracks */}
            <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1422] p-5 sm:p-6">
              {scanning && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-20 h-1 bg-gradient-to-r from-transparent via-[#36E0D0] to-transparent shadow-[0_0_24px_#36E0D0]"
                  style={{ animation: 'laserScan 1.1s ease-in-out infinite' }}
                  aria-hidden="true"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Career Profile</h2>
                  <p className="text-xs text-slate-400">
                    Drag cards below to reorder your journey — edits sync live with your Journey Graph and 3D Portfolio.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#36E0D0]" />
                    <span>Print / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab('portfolio')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#36E0D0] px-3.5 text-xs font-bold text-[#060A14] hover:bg-[#59E9DB]"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Open 3D World</span>
                  </button>
                </div>
              </div>

              {/* Multi-Resume Tracks */}
              <div className="mt-4 flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-[#070B14]/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Saved Resume Tracks ({resumeTracks.length})
                  </span>
                  <div className="flex items-center gap-1">
                    {RESUME_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setResumeTemplate(tpl.id)}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          resumeTemplate === tpl.id
                            ? 'border-[#36E0D0]/50 bg-[#36E0D0]/15 text-[#36E0D0]'
                            : 'border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {resumeTracks.map((trk) => {
                    const active = trk.id === activeTrackId;
                    return (
                      <div
                        key={trk.id}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] ${
                          active
                            ? 'border-[#4DA3FF]/50 bg-[#4DA3FF]/15 text-white'
                            : 'border-white/10 bg-white/[0.03] text-slate-300'
                        }`}
                      >
                        <button type="button" onClick={() => switchResumeTrack(trk.id)} className="font-medium">
                          {trk.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteResumeTrack(trk.id)}
                          aria-label={`Delete ${trk.label}`}
                          className="text-slate-500 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                  <div className="flex min-w-[180px] flex-1 items-center gap-1.5">
                    <input
                      value={newTrackName}
                      onChange={(e) => setNewTrackName(e.target.value)}
                      placeholder="Save track (e.g. Frontend Lead)"
                      className="h-7 flex-1 rounded-md border border-white/10 bg-[#0D1424] px-2 text-[11px] text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveTrack}
                      className="inline-flex h-7 items-center gap-1 rounded-md bg-white/12 px-2.5 text-[10px] font-semibold text-white hover:bg-white/20"
                    >
                      <Plus className="h-3 w-3" /> Save Track
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-4">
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

                {/* Skills */}
                <div>
                  <label className="mb-2 block text-[11px] font-medium text-slate-400">
                    Core skills (syncs to job matching &amp; ATS scan)
                  </label>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {profile.coreSkills.map((sk, i) => (
                      <button
                        key={`${sk}-${i}`}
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
              </div>
            </section>

            {/* Draggable Visual Experience Cards (Previous Offices) */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#0E1422] p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-[#4DA3FF]" />
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Experience Cards ({milestones.length})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Drag the grip handle to reorder your previous offices. Updates your Journey Graph &amp; 3D Offices.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {milestones.map((m, idx) => {
                  const isOver = overExpIdx === idx && dragExpIdx !== null && dragExpIdx !== idx;
                  return (
                    <article
                      key={m.id}
                      draggable
                      onDragStart={() => setDragExpIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setOverExpIdx(idx);
                      }}
                      onDragLeave={() => setOverExpIdx(null)}
                      onDrop={() => {
                        if (dragExpIdx !== null && dragExpIdx !== idx) {
                          reorderMilestones(dragExpIdx, idx);
                          showToast(`Moved ${milestones[dragExpIdx]?.company ?? 'role'} card`);
                        }
                        setDragExpIdx(null);
                        setOverExpIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragExpIdx(null);
                        setOverExpIdx(null);
                      }}
                      className={`group flex items-start gap-3 rounded-xl border bg-[#090F1C] p-4 transition-all ${
                        isOver
                          ? 'border-[#4DA3FF] bg-[#11203A] shadow-lg'
                          : 'border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <div
                        className="mt-1 cursor-grab text-slate-500 active:cursor-grabbing group-hover:text-slate-300"
                        title="Drag to reorder"
                        aria-label={`Drag ${m.company} to reorder`}
                      >
                        <GripVertical className="h-4 w-4" />
                      </div>
                      <CompanyMark
                        company={m.company}
                        monogram={m.monogram}
                        accentColor={m.accentColor}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <input
                            type="text"
                            value={m.role}
                            onChange={(e) => saveMilestone({ ...m, role: e.target.value }, false)}
                            aria-label={`Role at ${m.company}`}
                            className="min-w-[180px] flex-1 bg-transparent font-display text-sm font-bold text-white focus:outline-none"
                          />
                          <span className="font-mono text-[11px] text-slate-400">
                            {formatDateRange(m, true)}
                          </span>
                        </div>
                        <p className="text-xs font-medium" style={{ color: m.accentColor }}>
                          {m.company} · {m.employmentType}
                          {m.location ? ` · ${m.location}` : ''}
                        </p>
                        <textarea
                          rows={2}
                          value={m.responsibilities.join('\n')}
                          onChange={(e) =>
                            saveMilestone(
                              {
                                ...m,
                                responsibilities: e.target.value
                                  .split('\n')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              },
                              false
                            )
                          }
                          className="w-full rounded-lg border border-white/[0.07] bg-[#0D1526] px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-200 focus:border-[#4DA3FF] focus:outline-none"
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Draggable Visual Education Cards (Schooling & College -> Feeds 3D World!) */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#0E1422] p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-[#55E6A5]" />
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Schooling &amp; College ({education.length})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Drag to reorder. Every school &amp; college card becomes a landmark in your 3D Portfolio.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAddingEdu((v) => !v)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#55E6A5] px-3 text-[11px] font-bold text-[#060A14] hover:bg-[#73EBB5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{addingEdu ? 'Cancel' : 'Add Education'}</span>
                </button>
              </div>

              {addingEdu && (
                <form
                  onSubmit={handleAddEducation}
                  className="mb-4 space-y-2.5 rounded-xl border border-[#55E6A5]/30 bg-[#0B1B1D] p-4"
                >
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <select
                      value={eduDraft.level}
                      onChange={(e) => setEduDraft((d) => ({ ...d, level: e.target.value as EducationLevel }))}
                      className="h-9 rounded-lg border border-white/12 bg-[#070B14] px-2.5 text-xs text-white focus:outline-none"
                    >
                      <option value="school">Schooling</option>
                      <option value="college">College / University</option>
                      <option value="certification">Certification</option>
                    </select>
                    <input
                      value={eduDraft.institution}
                      onChange={(e) => setEduDraft((d) => ({ ...d, institution: e.target.value }))}
                      placeholder="Institution name"
                      required
                      className="h-9 rounded-lg border border-white/12 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-500 sm:col-span-2 focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-4">
                    <input
                      value={eduDraft.degree}
                      onChange={(e) => setEduDraft((d) => ({ ...d, degree: e.target.value }))}
                      placeholder="Degree / Grade"
                      className="h-9 rounded-lg border border-white/12 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    <input
                      value={eduDraft.field}
                      onChange={(e) => setEduDraft((d) => ({ ...d, field: e.target.value }))}
                      placeholder="Stream / Major"
                      className="h-9 rounded-lg border border-white/12 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    <input
                      value={eduDraft.startYear}
                      onChange={(e) => setEduDraft((d) => ({ ...d, startYear: e.target.value }))}
                      placeholder="Start year"
                      className="h-9 rounded-lg border border-white/12 bg-[#070B14] px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    <input
                      value={eduDraft.endYear}
                      onChange={(e) => setEduDraft((d) => ({ ...d, endYear: e.target.value }))}
                      placeholder="End year"
                      className="h-9 rounded-lg border border-white/12 bg-[#070B14] px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                  <input
                    value={eduDraft.highlights}
                    onChange={(e) => setEduDraft((d) => ({ ...d, highlights: e.target.value }))}
                    placeholder="Highlights, honors, clubs, or capstone project"
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#55E6A5] px-4 text-xs font-bold text-[#060A14]"
                  >
                    Save Education Card
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {education.map((edu, idx) => {
                  const isOver = overEduIdx === idx && dragEduIdx !== null && dragEduIdx !== idx;
                  return (
                    <article
                      key={edu.id}
                      draggable
                      onDragStart={() => setDragEduIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setOverEduIdx(idx);
                      }}
                      onDragLeave={() => setOverEduIdx(null)}
                      onDrop={() => {
                        if (dragEduIdx !== null && dragEduIdx !== idx) {
                          reorderEducation(dragEduIdx, idx);
                        }
                        setDragEduIdx(null);
                        setOverEduIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragEduIdx(null);
                        setOverEduIdx(null);
                      }}
                      className={`group flex items-start gap-2.5 rounded-xl border bg-[#090F1C] p-4 transition-all ${
                        isOver ? 'border-[#55E6A5] bg-[#0D211F]' : 'border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-slate-500 active:cursor-grabbing group-hover:text-slate-300" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-semibold uppercase text-[#55E6A5]">
                            {edu.level === 'school' ? 'School' : edu.level === 'college' ? 'College' : 'Certification'}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-slate-400">
                              {edu.startYear}–{edu.endYear}
                            </span>
                            <button
                              type="button"
                              onClick={() => deleteEducation(edu.id)}
                              aria-label={`Remove ${edu.institution}`}
                              className="text-slate-500 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-1 font-display text-sm font-bold text-white">{edu.institution}</p>
                        <p className="text-xs text-slate-300">
                          {edu.degree}
                          {edu.field ? ` · ${edu.field}` : ''}
                        </p>
                        {edu.highlights && (
                          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{edu.highlights}</p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Draggable Project Case Studies (if any) */}
            {portfolioCaseStudies.length > 0 && (
              <section className="rounded-2xl border border-white/[0.08] bg-[#0E1422] p-5 sm:p-6">
                <div className="mb-3 flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#9275FF]" />
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Featured Projects ({portfolioCaseStudies.length})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Drag to reorder the monoliths in your 3D Projects Plaza.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {portfolioCaseStudies.map((cs, idx) => {
                    const isOver = overProjIdx === idx && dragProjIdx !== null && dragProjIdx !== idx;
                    return (
                      <article
                        key={cs.id}
                        draggable
                        onDragStart={() => setDragProjIdx(idx)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setOverProjIdx(idx);
                        }}
                        onDragLeave={() => setOverProjIdx(null)}
                        onDrop={() => {
                          if (dragProjIdx !== null && dragProjIdx !== idx) {
                            reorderCaseStudies(dragProjIdx, idx);
                          }
                          setDragProjIdx(null);
                          setOverProjIdx(null);
                        }}
                        onDragEnd={() => {
                          setDragProjIdx(null);
                          setOverProjIdx(null);
                        }}
                        className={`flex items-start gap-2.5 rounded-xl border bg-[#090F1C] p-3.5 transition-all ${
                          isOver ? 'border-[#9275FF]' : 'border-white/[0.08]'
                        }`}
                      >
                        <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-slate-500" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-xs font-bold text-white">{cs.title}</p>
                            <button
                              type="button"
                              onClick={() => removeCaseStudy(cs.id)}
                              aria-label="Remove project"
                              className="text-slate-500 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-400">{cs.company}</p>
                          <p className="mt-1 line-clamp-2 text-[11px] text-[#55E6A5]">{cs.outcome}</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Clear, Transparent ATS Scan Guide & Live Keyword Fixes */}
          <aside className="sticky top-20 flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#101827]/88 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-white">Real ATS Scan</h2>
                <p className="text-[11px] text-slate-400">
                  Checks how hiring software reads your resume for a specific job.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAtsGuide((v) => !v)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:text-white"
                title="Why run an ATS scan?"
                aria-label="Explain how ATS scan works"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
            </div>

            {showAtsGuide && (
              <div className="space-y-1.5 rounded-xl border border-[#9275FF]/30 bg-[#9275FF]/10 p-3 text-[11px] leading-relaxed text-slate-200">
                <p className="font-semibold text-white">Why &amp; what this scan checks:</p>
                <p>1. <strong>Where:</strong> Compares your Summary + Core Skills right here against the job you select below.</p>
                <p>2. <strong>What:</strong> Exact matched keywords, missing terms, role fit, and readability.</p>
                <p>3. <strong>How to fix:</strong> Tap any missing keyword below only if you truly know it, then re-scan.</p>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Pick a job to test against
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

            <button
              type="button"
              onClick={() => void runLaserScan()}
              disabled={scanning || !targetScored}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#9275FF] px-4 text-xs font-bold text-white transition-colors hover:bg-[#A68EFF] disabled:opacity-60"
            >
              <ScanLine className="h-4 w-4" />
              <span>{scanning ? 'Scanning Resume vs JD…' : 'Run Real ATS Scan'}</span>
            </button>

            {scanResult && (
              <div className="space-y-3 rounded-xl border border-[#55E6A5]/30 bg-[#0B1B1D] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-2xl font-extrabold text-[#55E6A5]">
                      {scanResult.score}/100
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {scanResult.source === 'gemini' ? 'Gemini AI Scan' : 'Local Keyword Scan'}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-300">
                    {scanResult.matchedKeywords.length} hit · {scanResult.missingKeywords.length} missing
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-200">{scanResult.verdict}</p>
                {scanResult.recommendations.length > 0 && (
                  <ul className="space-y-1 border-t border-white/[0.08] pt-2.5 text-[11px] text-slate-300">
                    {scanResult.recommendations.map((rec, i) => (
                      <li key={i}>• {rec}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* 4 Plain-English ATS Readiness Checks */}
            <div className="space-y-2 border-t border-white/[0.07] pt-3">
              <p className="text-[11px] font-semibold text-slate-300">What we check automatically</p>
              {atsHealthChecks.map((chk) => (
                <div key={chk.label} className="flex items-start gap-2 text-[11px]">
                  <CheckCircle2
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${chk.done ? 'text-[#55E6A5]' : 'text-amber-300'}`}
                  />
                  <div>
                    <p className="font-medium text-white">{chk.label}</p>
                    <p className="text-slate-400">{chk.tip}</p>
                  </div>
                </div>
              ))}
            </div>

            {targetScored && (
              <div className="space-y-3 border-t border-white/[0.07] pt-3 text-xs">
                <div>
                  <p className="mb-1.5 font-semibold text-[#55E6A5]">
                    Matched ({targetScored.match.matchedKeywords.length})
                  </p>
                  <p className="leading-relaxed text-slate-200">
                    {targetScored.match.matchedKeywords.map((kw, i) => (
                      <span key={`${kw}-${i}`}>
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
                  <div>
                    <p className="mb-1.5 font-semibold text-amber-300">
                      Missing terms (tap to add if verified)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {targetScored.match.missingKeywords.map((kw, i) => (
                        <button
                          key={`${kw}-${i}`}
                          type="button"
                          onClick={() => {
                            if (!profile.coreSkills.some((s) => s.toLowerCase() === kw.toLowerCase())) {
                              updateProfile({ coreSkills: [...profile.coreSkills, kw] });
                              showToast(`Added "${kw}" to resume & match profile`);
                            }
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
      )}
    </div>
  );
}
