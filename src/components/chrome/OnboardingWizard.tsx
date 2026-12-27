import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  EyeOff,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { useAuth } from '../../context/AuthContext';
import { fileToBase64, parseResumeViaServer } from '../../utils/engineApi';
import { DEMO_PARSED_RESUME, parseResumeFile } from '../../utils/resumeParser';
import type { CareerMilestone, LivePlatformId, ResumeProfile } from '../../types/career';
import { ResumeCrossCheckEditor } from '../modals/ResumeCrossCheckEditor';

const LIVE_PLATFORMS: Array<{ id: LivePlatformId; name: string; desc: string }> = [
  { id: 'remotive', name: 'Remotive', desc: 'Verified remote global tech jobs' },
  { id: 'arbeitnow', name: 'Arbeitnow', desc: 'Europe & remote developer boards' },
  { id: 'remoteok', name: 'RemoteOK', desc: 'Global remote engineering feed' },
  { id: 'jobicy', name: 'Jobicy', desc: 'Curated remote product & tech roles' },
  { id: 'greenhouse', name: 'Greenhouse ATS', desc: 'Direct employer career boards' },
  { id: 'lever', name: 'Lever ATS', desc: 'Direct startup & scale-up boards' },
  { id: 'ashby', name: 'Ashby ATS', desc: 'Modern product company boards' },
];

export function OnboardingWizard() {
  const { user, hasCompletedOnboarding, completeOnboarding } = useAuth();
  const {
    profile,
    milestones,
    updateProfile,
    applyParsedResume,
    filters,
    setFilters,
    privacyBlur,
    togglePrivacyBlur,
    connectedPlatforms,
    toggleConnectedPlatform,
    savedWatchlist,
    addWatchlistBoard,
    removeWatchlistBoard,
    scanAllConnectedPlatforms,
  } = useCareerStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');

  // Editable cross-check draft (Step 3)
  const [profileDraft, setProfileDraft] = useState<Partial<ResumeProfile>>({
    fullName: profile.fullName || user?.displayName || '',
    email: profile.email || user?.email || '',
    location: profile.location || '',
    headline: profile.headline || '',
  });
  const [skillsDraft, setSkillsDraft] = useState((profile.coreSkills || []).join(', '));
  const [milestonesDraft, setMilestonesDraft] = useState<CareerMilestone[]>(milestones);

  // Watchlist quick add (Step 4)
  const [boardProvider, setBoardProvider] = useState<'greenhouse' | 'lever' | 'ashby'>('greenhouse');
  const [boardSlug, setBoardSlug] = useState('');

  // Starter filters (Step 5)
  const [minFitDraft, setMinFitDraft] = useState(filters.minMatchScore);
  const [targetRoleDraft, setTargetRoleDraft] = useState((profile.targetRoles || []).join(', '));

  if (hasCompletedOnboarding) return null;

  async function handleResumeFile(file: File) {
    setParsing(true);
    setParseError(null);
    try {
      const lower = file.name.toLowerCase();
      const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
      const isDocx =
        file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        lower.endsWith('.docx');
      const isTxt = file.type === 'text/plain' || lower.endsWith('.txt') || lower.endsWith('.md');

      if (!isPdf && !isDocx && !isTxt) {
        setParseError('Please upload a PDF, DOCX, or TXT file, or switch to Paste Text.');
        return;
      }

      let res: Awaited<ReturnType<typeof parseResumeViaServer>>;
      if (isPdf || isDocx) {
        const base64Data = await fileToBase64(file);
        res = await parseResumeViaServer({
          filename: file.name,
          mimeType: isPdf
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          base64Data,
        });
      } else {
        const text = await file.text();
        res = await parseResumeViaServer({
          filename: file.name,
          mimeType: 'text/plain',
          text,
        });
      }

      if (!res.ok) {
        setParseError(res.error);
        return;
      }
      setProfileDraft({ ...profileDraft, ...res.result.profilePatch });
      setSkillsDraft(res.result.extractedSkills.join(', '));
      setMilestonesDraft(res.result.milestones);
      setStep(3);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Could not read resume file. Try pasting your text.');
    } finally {
      setParsing(false);
    }
  }

  async function handlePasteResume() {
    if (pasteText.trim().length < 25) {
      setParseError('Paste at least a few lines of your experience & skills.');
      return;
    }
    setParsing(true);
    setParseError(null);
    try {
      const res = await parseResumeViaServer({
        filename: 'onboarding-resume.txt',
        mimeType: 'text/plain',
        text: pasteText.trim(),
      });
      const result = res.ok
        ? res.result
        : await parseResumeFile(new File([pasteText.trim()], 'resume.txt', { type: 'text/plain' }));
      setProfileDraft({ ...profileDraft, ...result.profilePatch });
      setSkillsDraft(result.extractedSkills.join(', '));
      setMilestonesDraft(result.milestones);
      setStep(3);
    } catch {
      const local = await parseResumeFile(new File([pasteText.trim()], 'resume.txt', { type: 'text/plain' }));
      setProfileDraft({ ...profileDraft, ...local.profilePatch });
      setSkillsDraft(local.extractedSkills.join(', '));
      setMilestonesDraft(local.milestones);
      setStep(3);
    } finally {
      setParsing(false);
    }
  }

  function handleSaveVerifiedProfile() {
    const editedSkills = skillsDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    applyParsedResume(
      {
        sourceLabel: 'Onboarding Profile',
        confidence: 100,
        profilePatch: { ...profileDraft },
        extractedSkills: editedSkills,
        milestones: milestonesDraft,
        notes: ['Cross-checked and confirmed during onboarding.'],
      },
      false
    );
    setStep(4);
  }

  function handleFinish(runScan: boolean) {
    const roles = targetRoleDraft
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean)
      .slice(0, 5);
    updateProfile({
      targetRoles: roles.length > 0 ? roles : profile.targetRoles,
    });
    setFilters((f) => ({ ...f, minMatchScore: minFitDraft }));
    completeOnboarding();
    if (runScan) {
      void scanAllConnectedPlatforms(roles[0] || undefined);
    }
  }

  const STEP_LABELS = ['Account', 'Resume', 'Cross-Check', 'Platforms', 'Starter Filters'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070D]/85 p-3 backdrop-blur-md sm:p-5">
      <div className="animate-panel-enter flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#0D1526]/98 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#4DA3FF]" />
            <div>
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                Welcome to CareerChoice OS
              </h2>
              <p className="text-[11px] text-slate-400">
                Step {step} of 5 · {STEP_LABELS[step - 1]}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={completeOnboarding}
            aria-label="Skip onboarding"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-5 gap-1.5 px-6 pt-4">
          {STEP_LABELS.map((label, i) => {
            const idx = i + 1;
            const active = idx <= step;
            return (
              <div key={label} className="space-y-1">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    active ? 'bg-gradient-to-r from-[#4DA3FF] to-[#36E0D0]' : 'bg-white/10'
                  }`}
                />
                <p className={`truncate text-[10px] font-medium ${idx === step ? 'text-[#36E0D0]' : 'text-slate-500'}`}>
                  {label}
                </p>
              </div>
            );
          })}
        </div>

        {/* Body */}
        <div className="custom-scroll flex-1 overflow-y-auto px-6 py-5">
          {step === 1 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/[0.09] bg-[#0B111E] p-4">
                <p className="text-xs font-semibold text-white">
                  Signed in as {user?.displayName || 'Candidate'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {user?.email || 'Workspace'} ·{' '}
                  {user?.mode === 'firebase-google' ? 'Google Account · Cloud Synced' : 'Demo Sandbox'}
                </p>
              </div>

              {user?.mode === 'firebase-google' ? (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-400/25 bg-emerald-500/8 p-3.5 text-xs text-emerald-100">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#55E6A5]" />
                  <div>
                    <p className="font-semibold text-white">Private Cloud Sync Enabled</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-100/80">
                      Your resume, career graph, private salaries, and applications are synced to your private Firestore workspace and isolated to your Google account ID.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/8 p-3.5 text-xs text-amber-100">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <div>
                    <p className="font-semibold text-white">Demo Sandbox Preview</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-amber-100/85">
                      Changes stay in this browser while previewing. Sign in with Google anytime from Settings to sync across devices.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={togglePrivacyBlur}
                className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left hover:bg-white/[0.05]"
              >
                <div className="flex items-center gap-3">
                  <EyeOff className="h-4 w-4 text-[#36E0D0]" />
                  <div>
                    <p className="text-xs font-semibold text-white">Blur Salary Figures by Default</p>
                    <p className="text-[11px] text-slate-400">Safe for screen sharing — toggle anytime from the top bar.</p>
                  </div>
                </div>
                <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${privacyBlur ? 'bg-[#36E0D0]/20 text-[#36E0D0]' : 'bg-white/10 text-slate-400'}`}>
                  {privacyBlur ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-xs text-slate-300">
                Upload your resume (PDF, TXT, or LinkedIn &ldquo;Save to PDF&rdquo;) so we can auto-fill your profile and run an AI cross-check before saving.
              </p>

              {parseError && (
                <div className="rounded-xl border border-rose-400/35 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
                  {parseError}
                </div>
              )}

              {parsing ? (
                <div className="flex flex-col items-center gap-2 py-10">
                  <Loader2 className="h-7 w-7 animate-spin text-[#36E0D0]" />
                  <p className="text-xs font-semibold text-white">Reading &amp; cross-checking your resume…</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#070B14] p-1">
                    <button
                      type="button"
                      onClick={() => setPasteMode(false)}
                      className={`h-8 rounded-lg text-xs font-medium ${!pasteMode ? 'bg-white/12 text-white' : 'text-slate-400'}`}
                    >
                      Upload PDF / TXT
                    </button>
                    <button
                      type="button"
                      onClick={() => setPasteMode(true)}
                      className={`h-8 rounded-lg text-xs font-medium ${pasteMode ? 'bg-white/12 text-white' : 'text-slate-400'}`}
                    >
                      Paste Text
                    </button>
                  </div>

                  {!pasteMode ? (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.docx,.txt,.md,text/plain,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) void handleResumeFile(f);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-[#4DA3FF]/45 bg-[#4DA3FF]/6 px-5 py-8 text-center hover:border-[#4DA3FF] hover:bg-[#4DA3FF]/10"
                      >
                        <Upload className="h-6 w-6 text-[#4DA3FF]" />
                        <span className="text-xs font-semibold text-white">
                          Choose Resume PDF / DOCX / TXT
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Next step lets you inspect &amp; edit every extracted field
                        </span>
                      </button>
                    </>
                  ) : (
                    <div className="space-y-2.5">
                      <textarea
                        rows={5}
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        placeholder="Paste your experience, roles, dates, and skills…"
                        className="w-full rounded-xl border border-white/10 bg-[#070B14] p-3 text-xs text-slate-200 focus:border-[#4DA3FF] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handlePasteResume()}
                        className="h-9 w-full rounded-xl bg-[#4DA3FF] text-xs font-bold text-[#060A14]"
                      >
                        Extract &amp; Cross-Check
                      </button>
                    </div>
                  )}

                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileDraft({ ...DEMO_PARSED_RESUME.profilePatch });
                        setSkillsDraft(DEMO_PARSED_RESUME.extractedSkills.join(', '));
                        setMilestonesDraft([...DEMO_PARSED_RESUME.milestones]);
                        setStep(3);
                      }}
                      className="h-9 rounded-xl border border-[#9275FF]/40 bg-[#9275FF]/12 text-xs font-semibold text-white hover:bg-[#9275FF]/20"
                    >
                      Load Sample Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="h-9 rounded-xl border border-white/12 text-xs font-medium text-slate-300 hover:bg-white/[0.06]"
                    >
                      Enter Details Manually
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <ResumeCrossCheckEditor
              profileDraft={profileDraft}
              onProfileChange={setProfileDraft}
              skillsDraft={skillsDraft}
              onSkillsChange={setSkillsDraft}
              milestonesDraft={milestonesDraft}
              onMilestonesChange={setMilestonesDraft}
            />
          )}

          {step === 4 && (
            <div className="space-y-4">
              <p className="text-xs text-slate-300">
                Choose which authorized job platforms you want CareerChoice to scan when finding roles for your resume. (LinkedIn, Naukri &amp; Indeed open via pre-filled one-click links in Discover Jobs.)
              </p>

              <div className="grid gap-2 sm:grid-cols-2">
                {LIVE_PLATFORMS.map((p) => {
                  const enabled = connectedPlatforms.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleConnectedPlatform(p.id)}
                      className={`flex items-start justify-between rounded-xl border p-3 text-left transition-colors ${
                        enabled
                          ? 'border-[#36E0D0]/45 bg-[#36E0D0]/10'
                          : 'border-white/10 bg-[#070B14]/70 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-white">{p.name}</p>
                        <p className="text-[11px] text-slate-400">{p.desc}</p>
                      </div>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          enabled ? 'bg-[#36E0D0]/20 text-[#36E0D0]' : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        {enabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#070B14]/70 p-3.5">
                <p className="mb-2 text-[11px] font-semibold text-white">
                  Company ATS Watchlist ({savedWatchlist.length})
                </p>
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {savedWatchlist.map((b) => (
                    <span
                      key={b.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] text-slate-200"
                    >
                      <span>{b.label}</span>
                      <span className="font-mono text-[9px] text-slate-400">{b.provider}</span>
                      <button
                        type="button"
                        onClick={() => removeWatchlistBoard(b.id)}
                        aria-label={`Remove ${b.label}`}
                        className="text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <select
                    value={boardProvider}
                    onChange={(e) => setBoardProvider(e.target.value as 'greenhouse' | 'lever' | 'ashby')}
                    className="h-8 rounded-lg border border-white/10 bg-[#0D1424] px-2 text-xs text-white"
                  >
                    <option value="greenhouse">Greenhouse</option>
                    <option value="lever">Lever</option>
                    <option value="ashby">Ashby</option>
                  </select>
                  <input
                    value={boardSlug}
                    onChange={(e) => setBoardSlug(e.target.value)}
                    placeholder="Board slug (e.g. cloudflare)"
                    className="h-8 flex-1 rounded-lg border border-white/10 bg-[#0D1424] px-2.5 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!boardSlug.trim()) return;
                      addWatchlistBoard(boardProvider, boardSlug);
                      setBoardSlug('');
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/12 px-3 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <p className="text-xs text-slate-300">
                Optional starter filters — skip any of these or cross them off later with <span className="font-mono text-[#36E0D0]">×</span> right above your job results.
              </p>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-300">
                  Target Role Keywords (optional, comma separated)
                </span>
                <input
                  value={targetRoleDraft}
                  onChange={(e) => setTargetRoleDraft(e.target.value)}
                  placeholder="Frontend Engineer, Full Stack Engineer"
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                />
              </label>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-300">Work Mode</span>
                <div className="grid grid-cols-4 gap-2">
                  {(['All', 'Remote', 'Hybrid', 'Onsite'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFilters((f) => ({ ...f, workMode: m }))}
                      className={`h-9 rounded-lg border text-xs font-semibold ${
                        filters.workMode === m
                          ? 'border-[#4DA3FF]/55 bg-[#4DA3FF]/15 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-400'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <div className="mb-1 flex justify-between text-xs text-slate-300">
                  <span>Minimum Resume Fit Score</span>
                  <span className="font-mono font-bold text-[#36E0D0]">{minFitDraft}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={5}
                  value={minFitDraft}
                  onChange={(e) => setMinFitDraft(Number(e.target.value))}
                  className="w-full accent-[#36E0D0]"
                />
              </label>

              <p className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[11px] text-slate-400">
                Tip: Leaving Work Mode as &ldquo;All&rdquo; and Min Fit low (0–30%) ensures you never accidentally hide great matches on your first scan.
              </p>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-white/[0.08] px-6 py-3.5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={completeOnboarding}
              className="text-xs text-slate-400 hover:text-white"
            >
              Skip setup
            </button>
          )}

          {step === 1 && (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14]"
            >
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          {step === 2 && (
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/[0.08]"
            >
              <span>Skip to Review</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          {step === 3 && (
            <button
              type="button"
              onClick={handleSaveVerifiedProfile}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14]"
            >
              <span>Verify &amp; Choose Platforms</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          {step === 4 && (
            <button
              type="button"
              onClick={() => setStep(5)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#4DA3FF] px-4 text-xs font-bold text-[#060A14]"
            >
              <span>Set Optional Filters</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          {step === 5 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleFinish(false)}
                className="h-9 rounded-xl border border-white/12 px-3 text-xs font-medium text-slate-300 hover:bg-white/[0.06]"
              >
                Skip Filters
              </button>
              <button
                type="button"
                onClick={() => handleFinish(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#55E6A5] px-4 text-xs font-bold text-[#060A14]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Scan Jobs &amp; Enter</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
