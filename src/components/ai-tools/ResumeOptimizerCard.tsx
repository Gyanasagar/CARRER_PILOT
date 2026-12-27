import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { extractResumeTextViaServer, fileToBase64 } from '../../utils/engineApi';
import {
  optimizeResumeViaAI,
  type ResumeOptimizationResult,
} from '../../services/aiService';

export function ResumeOptimizerCard() {
  const {
    profile,
    milestones,
    updateProfile,
    showToast,
    draftResumeAudit,
    setDraftResumeAudit,
    lastExtractedResumeText,
  } = useCareerStore();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState<string | null>(() =>
    draftResumeAudit ? 'Auto-Saved Draft Audit' : null
  );
  const [pdfBase64, setPdfBase64] = useState<string | undefined>(undefined);
  const [resumeText, setResumeText] = useState(() => lastExtractedResumeText || '');
  const [targetRole, setTargetRole] = useState(profile.targetRoles?.[0] || '');
  const [jobDescription, setJobDescription] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ResumeOptimizationResult | null>(() =>
    draftResumeAudit ? { ...draftResumeAudit, notice: 'Auto-loaded from your latest resume upload. Review flaws below or re-run with a target job description.' } : null
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!result && draftResumeAudit) {
      setResult({
        ...draftResumeAudit,
        notice: 'Auto-loaded from your latest resume upload. Review flaws below or re-run with a target job description.',
      });
      setFileName('Auto-Saved Draft Audit');
    }
    if (!resumeText && lastExtractedResumeText) {
      setResumeText(lastExtractedResumeText);
    }
  }, [draftResumeAudit, lastExtractedResumeText, result, resumeText]);

  const handleLoadMine = () => {
    const lines = [
      profile.fullName,
      profile.headline,
      [profile.email, profile.location].filter(Boolean).join(' | '),
      '',
      'SUMMARY',
      profile.summary,
      '',
      'SKILLS',
      profile.coreSkills.join(', '),
      '',
      'EXPERIENCE',
      ...milestones.flatMap((m) => [
        `${m.role} — ${m.company} (${m.startDate} to ${m.isCurrent ? 'Present' : m.endDate || 'Present'})`,
        ...m.responsibilities.map((r) => `- ${r}`),
        '',
      ]),
    ];
    setResumeText(lines.join('\n').trim());
    setFileName('My Current CareerChoice Profile');
    setPdfBase64(undefined);
    showToast('Loaded your profile into the optimizer — review & click Fix.');
  };

  const handleFileUpload = async (file: File) => {
    setFileName(file.name);
    setResult(null);
    const lower = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
    const isDocx =
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      lower.endsWith('.docx');

    try {
      if (isPdf || isDocx) {
        setRunning(true);
        const b64 = await fileToBase64(file);
        setPdfBase64(b64);
        const extracted = await extractResumeTextViaServer({
          filename: file.name,
          mimeType: isPdf
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          base64Data: b64,
        });
        if (extracted.ok) {
          setResumeText(extracted.text);
          showToast(`Extracted real text from "${file.name}" — ready to diagnose & auto-fix.`);
        } else {
          setResumeText('');
          showToast(extracted.error);
        }
      } else {
        setPdfBase64(undefined);
        const text = await file.text();
        setResumeText(text.slice(0, 24_000));
        showToast(`Loaded "${file.name}" — ready to diagnose & auto-fix.`);
      }
    } catch {
      showToast('Could not read that file. Try a text-based PDF, DOCX, TXT, or paste the text directly.');
    } finally {
      setRunning(false);
    }
  };

  const handleOptimize = async () => {
    if (!resumeText.trim() && !pdfBase64) {
      showToast('Upload any resume file or paste resume text first.');
      return;
    }
    setRunning(true);
    setResult(null);
    try {
      const out = await optimizeResumeViaAI({
        resumeText: resumeText.trim() || undefined,
        base64Data: pdfBase64,
        filename: fileName || 'resume',
        targetRole: targetRole.trim() || undefined,
        jobDescription: jobDescription.trim() || undefined,
      });
      setResult(out);
      setDraftResumeAudit({
        source: out.source === 'gemini' ? 'gemini' : 'local',
        scoreBefore: out.scoreBefore,
        scoreAfter: out.scoreAfter,
        headline: out.headline,
        summaryFix: out.summaryFix,
        issues: out.issues,
        matchedKeywords: out.matchedKeywords,
        missingKeywords: out.missingKeywords,
        improvedBullets: out.improvedBullets,
        extractedSkills: out.extractedSkills,
        fixedResume: out.fixedResume,
      });
    } finally {
      setRunning(false);
    }
  };

  const handleCopyFixed = async () => {
    if (!result?.fixedResume) return;
    try {
      await navigator.clipboard.writeText(result.fixedResume);
      setCopied(true);
      showToast('Fixed resume copied to clipboard!');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Copy blocked by browser — select the text box manually.');
    }
  };

  const handleDownloadTxt = () => {
    if (!result?.fixedResume) return;
    const blob = new Blob([result.fixedResume], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fixed-resume-${(targetRole || 'optimized').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Downloaded fixed resume (.txt).');
  };

  const handleApplyToProfile = () => {
    if (!result) return;
    const mergedSkills = Array.from(
      new Set([...profile.coreSkills, ...result.extractedSkills])
    ).slice(0, 32);
    updateProfile({
      summary: result.summaryFix || profile.summary,
      coreSkills: mergedSkills,
    });
    showToast('Applied fixed summary and extracted skills to your CareerChoice profile.');
  };

  return (
    <section className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#101827]/80 p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Standalone Resume Optimizer &amp; Auto-Fixer
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Upload your own resume or a friend&rsquo;s — AI finds flaws, weak verbs, and keyword gaps, then fixes it right here without touching your saved profile.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadMine}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
          >
            <FileText className="h-3.5 w-3.5 text-[#36E0D0]" />
            <span>Load My Resume</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.txt,.md,.docx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void handleFileUpload(f);
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#4DA3FF]/45 bg-[#4DA3FF]/12 px-3 text-xs font-semibold text-white hover:bg-[#4DA3FF]/22"
          >
            <Upload className="h-3.5 w-3.5 text-[#4DA3FF]" />
            <span>Upload Any Resume</span>
          </button>
        </div>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Resume Text {fileName ? `(${fileName})` : '(upload or paste)'}</span>
            {fileName && (
              <button
                type="button"
                onClick={() => {
                  setFileName(null);
                  setPdfBase64(undefined);
                  setResumeText('');
                  setResult(null);
                }}
                className="text-rose-300 hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          <textarea
            rows={8}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Upload a PDF/TXT above or paste any resume here (summary, skills, experience bullets)…"
            className="w-full rounded-xl border border-white/10 bg-[#070B14] p-3 text-xs leading-relaxed text-slate-200 placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
          />
        </div>

        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-[11px] text-slate-400">Target Role (optional)</span>
            <input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Frontend Engineer, Product Manager, Data Analyst"
              className="h-9 w-full rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] text-slate-400">
              Target Job Description (optional — boosts keyword gap accuracy)
            </span>
            <textarea
              rows={5}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job posting to tailor the fixed resume specifically for that role…"
              className="w-full rounded-xl border border-white/10 bg-[#070B14] p-3 text-xs leading-relaxed text-slate-200 placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
            />
          </label>

          <button
            type="button"
            disabled={running || (!resumeText.trim() && !pdfBase64)}
            onClick={() => void handleOptimize()}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#4DA3FF] px-5 text-xs font-bold text-[#060A14] transition-colors hover:bg-[#6CB5FF] disabled:opacity-50"
          >
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{running ? 'Finding flaws & rewriting…' : 'Find Flaws & Auto-Fix Resume'}</span>
          </button>
        </div>
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4 border-t border-white/[0.08] pt-5">
          {result.notice && (
            <p className="rounded-lg border border-amber-400/25 bg-amber-400/8 px-3 py-2 text-[11px] text-amber-100">
              {result.notice}
            </p>
          )}

          {/* Before / After Scorecard */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_1fr] sm:items-center rounded-xl border border-white/[0.08] bg-[#070B14]/85 p-4">
            <div className="flex items-center gap-3">
              <div className="text-center">
                <p className="font-mono text-[10px] uppercase text-slate-500">Before</p>
                <p className="font-mono text-2xl font-bold text-amber-300">{result.scoreBefore}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-500" />
              <div className="text-center">
                <p className="font-mono text-[10px] uppercase text-slate-500">After Fix</p>
                <p className="font-mono text-2xl font-bold text-[#55E6A5]">{result.scoreAfter}</p>
              </div>
            </div>
            <div className="sm:border-l sm:border-white/10 sm:pl-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-white">{result.headline}</p>
                <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-[#36E0D0]">
                  {result.source === 'gemini' ? 'Gemini AI Fix' : 'On-Device Fix'}
                </span>
              </div>
              {(result.matchedKeywords.length > 0 || result.missingKeywords.length > 0) && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  {result.matchedKeywords.map((kw) => (
                    <span
                      key={`m-${kw}`}
                      className="rounded border border-[#55E6A5]/30 bg-[#55E6A5]/10 px-2 py-0.5 text-emerald-200"
                    >
                      ✓ {kw}
                    </span>
                  ))}
                  {result.missingKeywords.map((kw) => (
                    <span
                      key={`g-${kw}`}
                      className="rounded border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 text-amber-200"
                    >
                      + {kw}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Flaws Found & Exact Fixes */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-2.5">
              <h3 className="font-display text-sm font-bold text-white">
                Flaws Found &amp; Fixes ({result.issues.length})
              </h3>
              <div className="space-y-2">
                {result.issues.map((issue, idx) => (
                  <div
                    key={`${issue.area}-${idx}`}
                    className="rounded-xl border border-white/[0.08] bg-[#070B14]/75 p-3 text-xs"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                        {issue.severity === 'high' ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#36E0D0]" />
                        )}
                        {issue.area}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                          issue.severity === 'high'
                            ? 'bg-rose-500/15 text-rose-300'
                            : issue.severity === 'medium'
                              ? 'bg-amber-400/15 text-amber-300'
                              : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {issue.severity}
                      </span>
                    </div>
                    <p className="text-slate-400">{issue.problem}</p>
                    <p className="mt-1 text-emerald-200">Fix: {issue.fix}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Directly Fixed Resume Output */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-white">Ready-to-Use Fixed Resume</h3>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyFixed()}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.1]"
                  >
                    {copied ? <Check className="h-3 w-3 text-[#55E6A5]" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#36E0D0]/35 bg-[#36E0D0]/10 px-2.5 text-[11px] font-semibold text-[#36E0D0] hover:bg-[#36E0D0]/20"
                  >
                    <Download className="h-3 w-3" />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyToProfile}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#55E6A5]/35 bg-[#55E6A5]/10 px-2.5 text-[11px] font-semibold text-[#55E6A5] hover:bg-[#55E6A5]/20"
                  >
                    <UserPlus className="h-3 w-3" />
                    <span>Apply to My Profile</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={13}
                value={result.fixedResume}
                onChange={(e) =>
                  setResult((prev) => (prev ? { ...prev, fixedResume: e.target.value } : prev))
                }
                className="w-full rounded-xl border border-white/10 bg-[#070B14] p-3 font-mono text-[11px] leading-relaxed text-slate-200 focus:border-[#55E6A5] focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
