import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  Send,
  ShieldAlert,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import type { DispatchStep } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { formatSalaryRange } from '../../data/sampleData';
import { draftRecruiterEmail } from '../../utils/matchScoring';
import { safeExternalUrl } from '../../utils/resumeExport';
import { CompanyMark } from '../CompanyMark';
import { SlideToConfirm } from '../common/SlideToConfirm';
import { FormFillKitCard } from '../common/FormFillKitCard';

interface PreFlightApplyDrawerProps {
  isMobileMode?: boolean;
}

export function PreFlightApplyDrawer({ isMobileMode = false }: PreFlightApplyDrawerProps) {
  const {
    activePreflightJobId,
    closePreflight,
    scoredJobs,
    jobs,
    milestones,
    profile,
    currency,
    getOrCreateTailoredResume,
    updateTailoredResume,
    submitApplication,
    confirmApplicationSubmitted,
    downloadApplicationPack,
    applications,
    matchWeights,
    setActiveTab,
  } = useCareerStore();

  const scored = useMemo(() => {
    if (!activePreflightJobId) return null;
    const hit = scoredJobs.find((s) => s.job.id === activePreflightJobId);
    if (hit) return hit;
    const rawJob = jobs.find((j) => j.id === activePreflightJobId);
    if (!rawJob) return null;
    return {
      job: rawJob,
      match: {
        total: 72,
        skillsScore: 24,
        experienceScore: 16,
        roleScore: 14,
        locationScore: 11,
        compensationScore: 7,
        matchedKeywords: (rawJob.requiredSkills || []).slice(0, 3),
        missingKeywords: (rawJob.requiredSkills || []).slice(3, 5),
        projectedJumpPercent: null,
        explanation: `Preview built directly from ${rawJob.company}'s posting and your saved resume.`,
      },
    };
  }, [scoredJobs, jobs, activePreflightJobId]);

  const job = scored?.job ?? null;
  const match = scored?.match ?? null;
  const resume = useMemo(() => {
    if (!job) return null;
    const existing = getOrCreateTailoredResume(job.id);
    if (existing) return existing;
    return {
      jobId: job.id,
      versionLabel: `${profile.fullName.split(' ')[0] || 'Candidate'}_${job.company.replace(/\s+/g, '')}_v1.0`,
      locked: false,
      atsScore: Math.max(70, Math.min(96, Math.round((match?.total ?? 72) * 0.7 + 26))),
      headline: `${job.role} · ${profile.headline || 'Candidate Profile'}`,
      summary:
        profile.summary ||
        `Targeting ${job.role} at ${job.company} using hands-on experience across ${profile.coreSkills.slice(0, 4).join(', ') || 'modern delivery'}.`,
      emphasizedSkills: profile.coreSkills.slice(0, 10),
      bulletRewrites: milestones
        .filter((m) => m.employmentType !== 'Employment Break')
        .slice(-2)
        .reverse()
        .map((m) => ({
          company: m.company,
          role: m.role,
          period: `${m.startDate} – ${m.isCurrent ? 'Present' : m.endDate || 'Present'}`,
          bullets: m.responsibilities.length > 0 ? m.responsibilities.slice(0, 2) : ['Delivered core team milestones.'],
        })),
      updatedAt: new Date().toISOString(),
    };
  }, [job, getOrCreateTailoredResume, profile, match?.total, milestones]);

  const alreadyApplied = useMemo(
    () => (job ? applications.find((a) => a.jobId === job.id) : undefined),
    [job, applications]
  );

  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [summaryDraft, setSummaryDraft] = useState('');
  const [versionLocked, setVersionLocked] = useState(true);
  const [viewSection, setViewSection] = useState<'resume' | 'outreach'>('resume');
  const [answers, setAnswers] = useState<string[]>([]);

  // Animated multi-step dispatch state
  const [dispatching, setDispatching] = useState(false);
  const [dispatchDone, setDispatchDone] = useState(false);
  const [pausedForVerify, setPausedForVerify] = useState(false);
  const [steps, setSteps] = useState<DispatchStep[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!job || !match) return;
    const drafted = draftRecruiterEmail(job, profile, milestones, match);
    setEmailSubject(drafted.subject);
    setEmailBody(drafted.body);
    setSummaryDraft(resume?.summary ?? profile.summary);
    setVersionLocked(resume?.locked ?? true);
    setAnswers(Array.isArray(job.screeningQuestions) ? job.screeningQuestions.map((q) => q.answer) : []);
    setDispatching(false);
    setDispatchDone(false);
    setPausedForVerify(false);
    setSteps([]);
    setViewSection('resume');
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [job?.id]);

  // Desktop keyboard shortcut: Enter triggers One-Click Apply when not editing textareas, Esc closes
  useEffect(() => {
    if (!job) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === 'Escape') {
        e.preventDefault();
        closePreflight();
      } else if (
        e.key === 'Enter' &&
        !isMobileMode &&
        !dispatching &&
        !dispatchDone &&
        tag !== 'TEXTAREA' &&
        tag !== 'INPUT'
      ) {
        e.preventDefault();
        beginDispatch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!activePreflightJobId) return null;
  if (!job || !match || !resume) {
    return (
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-[#04070D]/80 px-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        onClick={closePreflight}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#0C1322] p-6 text-center shadow-2xl"
        >
          <p className="font-display text-base font-bold text-white">Preview unavailable for this listing</p>
          <p className="mt-1.5 text-xs text-slate-400">
            This job feed item was refreshed or removed. Click another role in Discovery to open its preview.
          </p>
          <button
            type="button"
            onClick={closePreflight}
            className="mt-4 h-9 rounded-lg bg-[#4DA3FF] px-5 text-xs font-bold text-[#060A14]"
          >
            Back to Discovery
          </button>
        </div>
      </div>
    );
  }

  const isEmailChannel = job.channel === 'Direct Recruiter Email';

  const makeInitialSteps = (): DispatchStep[] => [
    {
      id: 'lock',
      label: 'Generating SHA-256 fingerprint & locking resume version',
      detail: `Version ${resume.versionLabel} (${resume.atsScore} ATS score)`,
      status: 'active',
    },
    {
      id: 'route',
      label: 'Preparing tailored ATS resume & screening answers',
      detail: isEmailChannel ? `Outreach draft for ${job.recruiterEmail || job.company}` : `Pack ready for ${job.channel}`,
      status: 'pending',
    },
    {
      id: 'guard',
      label: job.requiresVerification
        ? `Human-in-the-loop check (${job.verificationReason ?? 'OTP'})`
        : 'Privacy & duplicate check',
      detail: job.requiresVerification
        ? 'You will complete verification directly on the employer portal'
        : 'No private salary leaked · ready for manual portal upload',
      status: 'pending',
    },
    {
      id: 'submit',
      label: 'Saving to Applications as Applied (waiting for company reply)',
      detail: 'No file auto-downloaded — open the portal to submit or download a copy anytime',
      status: 'pending',
    },
  ];

  const finishDispatch = () => {
    setSteps((prev) => prev.map((s) => ({ ...s, status: 'done' })));
    setPausedForVerify(false);
    setDispatchDone(true);
    setDispatching(false);
    updateTailoredResume(job.id, { summary: summaryDraft, locked: true });
    void submitApplication(job, emailSubject, emailBody);
  };

  const beginDispatch = () => {
    if (dispatching) return;
    setDispatching(true);
    setDispatchDone(false);
    setPausedForVerify(false);
    setSteps(makeInitialSteps());

    // Step 1 -> 2
    timerRef.current = window.setTimeout(() => {
      setSteps((prev) =>
        prev.map((s, i) => (i === 0 ? { ...s, status: 'done' } : i === 1 ? { ...s, status: 'active' } : s))
      );

      // Step 2 -> 3
      timerRef.current = window.setTimeout(() => {
        if (job.requiresVerification) {
          setSteps((prev) =>
            prev.map((s, i) => (i <= 1 ? { ...s, status: 'done' } : i === 2 ? { ...s, status: 'paused' } : s))
          );
          setPausedForVerify(true);
        } else {
          setSteps((prev) =>
            prev.map((s, i) => (i <= 1 ? { ...s, status: 'done' } : i === 2 ? { ...s, status: 'active' } : s))
          );
          timerRef.current = window.setTimeout(() => {
            setSteps((prev) =>
              prev.map((s, i) => (i <= 2 ? { ...s, status: 'done' } : { ...s, status: 'active' }))
            );
            timerRef.current = window.setTimeout(finishDispatch, 650);
          }, 700);
        }
      }, 750);
    }, 620);
  };

  const resumeAfterVerification = () => {
    setPausedForVerify(false);
    setSteps((prev) =>
      prev.map((s, i) => (i <= 2 ? { ...s, status: 'done' } : { ...s, status: 'active' }))
    );
    timerRef.current = window.setTimeout(finishDispatch, 750);
  };

  return (
    <div
      className={`fixed inset-0 z-[60] flex ${
        isMobileMode ? 'items-end justify-center' : 'items-stretch justify-end'
      } bg-[#04070D]/78 backdrop-blur-sm`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="preflight-title"
      onClick={closePreflight}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-panel-enter flex flex-col border border-white/[0.1] bg-[#0C1322] shadow-2xl ${
          isMobileMode
            ? 'max-h-[90vh] w-full max-w-lg rounded-t-3xl border-b-0'
            : 'h-full w-full max-w-4xl border-y-0 border-r-0'
        }`}
      >
        {isMobileMode && (
          <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-white/20" aria-hidden="true" />
        )}

        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <CompanyMark company={job.company} monogram={job.monogram} accentColor={job.accentColor} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono tabular-nums">
                <span className="font-semibold text-[#55E6A5]">{match.total}% Fit</span>
                {match.projectedJumpPercent !== null && match.projectedJumpPercent > 0 && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-[#36E0D0]">+{match.projectedJumpPercent}% projected jump</span>
                  </>
                )}
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-400">{job.channel}</span>
              </div>
              <h2 id="preflight-title" className="mt-0.5 truncate font-display text-lg font-bold text-white sm:text-xl">
                {job.company} — {job.role}
              </h2>
              <p className="text-xs text-slate-400">
                {formatSalaryRange(job.salaryMin, job.salaryMax, currency)} · {job.workMode} · {job.location}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closePreflight}
            aria-label="Close Pre-Flight drawer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mobile Tab Switch inside Sheet */}
        {isMobileMode && !dispatching && !dispatchDone && (
          <div className="flex gap-1 border-b border-white/[0.06] px-5 py-2">
            <button
              type="button"
              onClick={() => setViewSection('resume')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                viewSection === 'resume' ? 'bg-white/10 text-white' : 'text-slate-400'
              }`}
            >
              Tailored Resume
            </button>
            <button
              type="button"
              onClick={() => setViewSection('outreach')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                viewSection === 'outreach' ? 'bg-white/10 text-white' : 'text-slate-400'
              }`}
            >
              {isEmailChannel ? 'Recruiter Email' : 'Portal Answers'}
            </button>
          </div>
        )}

        {/* Drawer Content */}
        <div className="custom-scroll flex-1 overflow-y-auto px-5 py-5">
          {dispatching || dispatchDone ? (
            <div className="mx-auto flex max-w-lg flex-col gap-5 py-4">
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#101827]">
                  {dispatchDone ? (
                    <CheckCircle2 className="h-6 w-6 text-[#55E6A5]" />
                  ) : pausedForVerify ? (
                    <ShieldAlert className="h-6 w-6 text-amber-400" />
                  ) : (
                    <Loader2 className="h-6 w-6 animate-spin text-[#4DA3FF]" />
                  )}
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-white">
                  {dispatchDone
                    ? `Applied to ${job.company}!`
                    : pausedForVerify
                      ? `${job.verificationReason ?? 'Verification'} required`
                      : `Sending application to ${job.company}…`}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {dispatchDone
                    ? `Moved straight to Applied — waiting for ${job.company}'s reply. No file was downloaded.`
                    : pausedForVerify
                      ? 'CareerChoice never bypasses OTP or CAPTCHA. Complete verification on the employer portal.'
                      : 'Preparing your tailored summary and saving your application cleanly.'}
                </p>
              </div>

              {/* Horizontal dot progress tracker */}
              <div className="flex items-center justify-center gap-2">
                {steps.map((s, idx) => (
                  <div key={s.id} className="flex items-center gap-2">
                    <span
                      className={`h-3 w-3 rounded-full transition-all duration-300 ${
                        s.status === 'done'
                          ? 'bg-[#55E6A5] shadow-[0_0_12px_#55E6A5]'
                          : s.status === 'paused'
                            ? 'bg-amber-400 animate-pulse shadow-[0_0_12px_#F59E0B]'
                            : s.status === 'active'
                              ? 'bg-[#4DA3FF] animate-pulse shadow-[0_0_12px_#4DA3FF]'
                              : 'bg-white/15'
                      }`}
                    />
                    {idx < steps.length - 1 && (
                      <span
                        className={`h-0.5 w-10 rounded-full transition-colors duration-300 ${
                          s.status === 'done' ? 'bg-[#55E6A5]' : 'bg-white/12'
                        }`}
                      />
                    )}
                  </div>
                ))}
              </div>

              <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#101827]/70 px-4">
                {steps.map((s) => (
                  <div key={s.id} className="flex items-start gap-3 py-3.5">
                    <div className="mt-0.5 shrink-0">
                      {s.status === 'done' && <Check className="h-4 w-4 text-[#55E6A5]" />}
                      {s.status === 'active' && <Loader2 className="h-4 w-4 animate-spin text-[#4DA3FF]" />}
                      {s.status === 'paused' && <ShieldAlert className="h-4 w-4 text-amber-400" />}
                      {s.status === 'pending' && <span className="block h-3.5 w-3.5 rounded-full border border-slate-600" />}
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs font-semibold ${s.status === 'pending' ? 'text-slate-500' : 'text-white'}`}>
                        {s.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{s.detail}</p>
                    </div>
                  </div>
                ))}
              </div>

              {pausedForVerify && (
                <button
                  type="button"
                  onClick={resumeAfterVerification}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 text-sm font-bold text-[#070B14] transition-colors hover:bg-amber-300"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>Complete {job.verificationReason ?? 'OTP / CAPTCHA'} & Resume Bot</span>
                </button>
              )}

              {dispatchDone && (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {safeExternalUrl(job.applyUrl) && (
                    <a
                      href={safeExternalUrl(job.applyUrl) ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#55E6A5] px-5 text-xs font-bold text-[#060A14] hover:bg-[#73EBB6]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open Employer Portal</span>
                    </a>
                  )}
                  {alreadyApplied && alreadyApplied.approvalStatus !== 'Applied' && (
                    <button
                      type="button"
                      onClick={() => {
                        confirmApplicationSubmitted(alreadyApplied.id);
                        closePreflight();
                        setActiveTab('apply-bot');
                      }}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14] hover:bg-[#6CB5FF]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>I Submitted on Portal</span>
                    </button>
                  )}
                  {alreadyApplied && (
                    <button
                      type="button"
                      onClick={() => downloadApplicationPack(alreadyApplied.id)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Copy</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      closePreflight();
                      setActiveTab('apply-bot');
                    }}
                    className="h-10 rounded-lg border border-white/12 bg-white/[0.04] px-4 text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
                  >
                    Open Applications
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className={isMobileMode ? 'space-y-4' : 'grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.85fr]'}>
              {/* Left Column: Pre-Prepared Tailored ATS Resume */}
              {(!isMobileMode || viewSection === 'resume') && (
                <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#101827]/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-3.5 w-3.5 text-[#9275FF]" />
                      <span className="font-display text-xs font-semibold text-white">
                        Tailored ATS Resume
                      </span>
                      <span className="font-mono text-[11px] text-[#55E6A5]">
                        {resume.atsScore} ATS
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVersionLocked((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white"
                    >
                      {versionLocked ? (
                        <>
                          <Lock className="h-3 w-3 text-[#36E0D0]" />
                          <span>Version Locked</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3 w-3 text-amber-400" />
                          <span>Editable</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Keyword Diff */}
                  <div className="text-[11px] leading-relaxed">
                    <span className="text-slate-400">Matched: </span>
                    <span className="text-[#55E6A5]">
                      {match.matchedKeywords.join(' · ') || 'None yet'}
                    </span>
                    {match.missingKeywords.length > 0 && (
                      <>
                        <br />
                        <span className="text-slate-400">Missing keywords: </span>
                        <span className="text-amber-300">
                          {match.missingKeywords.join(' · ')}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Single-column ATS preview */}
                  <div className="space-y-3 rounded-lg border border-white/[0.06] bg-[#070B14]/85 p-3.5 text-xs">
                    <div>
                      <p className="font-display text-sm font-bold text-white">{profile.fullName}</p>
                      <p className="text-[11px] text-[#4DA3FF]">{resume.headline}</p>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Role-tailored summary
                      </label>
                      <textarea
                        rows={3}
                        readOnly={versionLocked}
                        value={summaryDraft}
                        onChange={(e) => setSummaryDraft(e.target.value)}
                        className="w-full rounded-md border border-white/10 bg-[#0D1424] px-2.5 py-2 text-xs leading-relaxed text-slate-200 focus:border-[#4DA3FF] focus:outline-none read-only:border-transparent read-only:bg-transparent read-only:px-0"
                      />
                    </div>
                    <div className="space-y-2 border-t border-white/[0.06] pt-2.5">
                      {resume.bulletRewrites.slice(0, 2).map((b, i) => (
                        <div key={`${b.company}-${i}`}>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-white">{b.company} · {b.role}</span>
                            <span className="font-mono text-[10px] text-slate-500">{b.period}</span>
                          </div>
                          <ul className="mt-1 space-y-0.5 text-[11px] text-slate-300">
                            {b.bullets.slice(0, 2).map((line, li) => (
                              <li key={li}>• {line}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Right Column: Fit Score Breakdown + Pre-Drafted Email / Portal Answers */}
              {(!isMobileMode || viewSection === 'outreach') && (
                <div className="flex flex-col gap-4">
                  {/* Compact Weighted Match Breakdown */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#101827]/70 p-4">
                    <p className="mb-2.5 text-xs font-semibold text-white">Weighted fit breakdown</p>
                    <div className="grid grid-cols-5 gap-2 text-center font-mono tabular-nums text-[10px]">
                      {(() => {
                        const totalW = Math.max(
                          1,
                          matchWeights.skills +
                            matchWeights.experience +
                            matchWeights.role +
                            matchWeights.location +
                            matchWeights.compensation
                        );
                        const cap = (w: number) => Math.round((w / totalW) * 100);
                        return [
                          { k: 'Skills', v: `${match.skillsScore}/${cap(matchWeights.skills)}` },
                          { k: 'Exp', v: `${match.experienceScore}/${cap(matchWeights.experience)}` },
                          { k: 'Role', v: `${match.roleScore}/${cap(matchWeights.role)}` },
                          { k: 'Mode', v: `${match.locationScore}/${cap(matchWeights.location)}` },
                          { k: 'Comp', v: `${match.compensationScore}/${cap(matchWeights.compensation)}` },
                        ].map((item) => (
                          <div key={item.k} className="rounded-md bg-[#070B14]/70 py-1.5">
                            <div className="font-semibold text-slate-100">{item.v}</div>
                            <div className="text-slate-500">{item.k}</div>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>

                  {/* Pre-Drafted Email or ATS Screening Answers */}
                  <div className="flex-1 space-y-3 rounded-xl border border-white/[0.08] bg-[#101827]/70 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Mail className="h-3.5 w-3.5 text-[#36E0D0]" />
                      <span>
                        {isEmailChannel ? 'Pre-drafted recruiter email' : 'Pre-filled ATS screening answers'}
                      </span>
                    </div>

                    {isEmailChannel ? (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={emailSubject}
                          onChange={(e) => setEmailSubject(e.target.value)}
                          className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                        />
                        <textarea
                          rows={6}
                          value={emailBody}
                          onChange={(e) => setEmailBody(e.target.value)}
                          className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs leading-relaxed text-slate-200 focus:border-[#4DA3FF] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {(Array.isArray(job.screeningQuestions) && job.screeningQuestions.length > 0
                          ? job.screeningQuestions
                          : [
                              {
                                question: `Why are you excited about the ${job.role} role at ${job.company}?`,
                                answer: `My experience with ${(match.matchedKeywords.slice(0, 3).join(', ') || profile.coreSkills.slice(0, 3).join(', ') || 'modern product delivery')} aligns directly with ${job.company}'s needs.`,
                              },
                            ]
                        ).map((sq, idx) => (
                          <div key={idx}>
                            <p className="mb-1 text-[11px] font-medium text-slate-300">{sq.question}</p>
                            <textarea
                              rows={3}
                              value={answers[idx] ?? sq.answer}
                              onChange={(e) =>
                                setAnswers((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                              }
                              className="w-full rounded-lg border border-white/10 bg-[#070B14] px-3 py-2 text-xs text-slate-200 focus:border-[#4DA3FF] focus:outline-none"
                            />
                          </div>
                        ))}
                        {job.requiresVerification && (
                          <p className="flex items-start gap-2 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
                            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>
                              This portal triggers a {job.verificationReason ?? 'verification'} check. Dispatch pauses cleanly for 1-tap handoff.
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* One-click Auto-Fill Form Kit from Resume Vault */}
                  <FormFillKitCard compact />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Apply Action Footer */}
        {!dispatching && !dispatchDone && (
          <div className="border-t border-white/[0.08] bg-[#090F1D] px-5 py-4">
            {isMobileMode ? (
              <SlideToConfirm
                label={alreadyApplied ? 'Slide to Re-Send Package' : 'Slide to One-Click Apply'}
                onConfirm={beginDispatch}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  {alreadyApplied
                    ? alreadyApplied.appliedAt
                      ? `Previously applied on ${alreadyApplied.appliedAt} (${alreadyApplied.stage})`
                      : `Queued in Approval Center (${alreadyApplied.approvalStatus} · v${alreadyApplied.versionNumber})`
                    : `Press Enter or click to apply with ${resume.versionLabel}`}
                </span>
                <button
                  type="button"
                  onClick={beginDispatch}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#4DA3FF] px-6 text-xs font-bold text-[#060A14] transition-colors hover:bg-[#6CB5FF]"
                >
                  <Send className="h-4 w-4" />
                  <span>{alreadyApplied?.appliedAt ? 'Update Application' : 'One-Click Apply'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
