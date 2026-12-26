import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import {
  DEMO_PARSED_RESUME,
  parseResumeFile,
  type ParsedResumeResult,
} from '../../utils/resumeParser';
import { fileToBase64, parseResumeViaServer } from '../../utils/engineApi';
import type { CareerMilestone, ResumeProfile } from '../../types/career';
import { ResumeCrossCheckEditor } from './ResumeCrossCheckEditor';

export function ResumeImportModal() {
  const { importModalOpen, setImportModalOpen, applyParsedResume, engineHealth } = useCareerStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseStage, setParseStage] = useState('');
  const [mode, setMode] = useState<'upload' | 'paste'>('upload');
  const [pasteText, setPasteText] = useState('');
  const [preview, setPreview] = useState<ParsedResumeResult | null>(null);
  const [profileDraft, setProfileDraft] = useState<Partial<ResumeProfile>>({});
  const [skillsDraft, setSkillsDraft] = useState('');
  const [milestonesDraft, setMilestonesDraft] = useState<CareerMilestone[]>([]);
  const [parserBadge, setParserBadge] = useState<'gemini' | 'local' | 'demo'>('gemini');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!importModalOpen) return null;

  const loadIntoReview = (res: ParsedResumeResult, badge: 'gemini' | 'local' | 'demo') => {
    setParserBadge(badge);
    setPreview(res);
    setProfileDraft({ ...res.profilePatch });
    setSkillsDraft(res.extractedSkills.join(', '));
    setMilestonesDraft([...res.milestones]);
  };

  const handleClose = () => {
    setPreview(null);
    setParsing(false);
    setErrorMsg(null);
    setParseStage('');
    setImportModalOpen(false);
  };

  const handleFile = async (file: File) => {
    setParsing(true);
    setPreview(null);
    setErrorMsg(null);
    const lower = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
    const isTxt = file.type === 'text/plain' || lower.endsWith('.txt') || lower.endsWith('.md');

    try {
      let res: Awaited<ReturnType<typeof parseResumeViaServer>>;
      if (isPdf) {
        setParseStage('Sending PDF to Gemini AI resume extractor…');
        const base64Data = await fileToBase64(file);
        res = await parseResumeViaServer({
          filename: file.name,
          mimeType: 'application/pdf',
          base64Data,
        });
      } else if (isTxt) {
        setParseStage('Sending resume text to Gemini AI extractor…');
        const text = await file.text();
        res = await parseResumeViaServer({
          filename: file.name,
          mimeType: 'text/plain',
          text,
        });
      } else {
        setParseStage('Reading uploaded resume…');
        const localResult = await parseResumeFile(file);
        loadIntoReview(localResult, 'local');
        setParsing(false);
        return;
      }

      if (res.ok) {
        loadIntoReview(res.result, 'gemini');
      } else if (res.code === 'GEMINI_NOT_CONFIGURED') {
        setParseStage('Extracting resume details locally…');
        const localResult = await parseResumeFile(file);
        loadIntoReview(
          {
            ...localResult,
            notes: [
              'Gemini AI key is not set on this server — ran local extraction instead.',
              ...localResult.notes,
            ],
          },
          'local'
        );
      } else {
        setErrorMsg(res.error);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse resume file.');
    } finally {
      setParsing(false);
      setParseStage('');
    }
  };

  const handlePasteParse = async () => {
    const trimmed = pasteText.trim();
    if (trimmed.length < 30) {
      setErrorMsg('Please paste at least a few lines of your resume (experience & skills).');
      return;
    }
    setParsing(true);
    setErrorMsg(null);
    setPreview(null);
    setParseStage('Extracting roles, skills, and target job titles with Gemini AI…');

    try {
      const res = await parseResumeViaServer({
        filename: 'pasted-resume.txt',
        mimeType: 'text/plain',
        text: trimmed,
      });
      if (res.ok) {
        loadIntoReview(res.result, 'gemini');
      } else if (res.code === 'GEMINI_NOT_CONFIGURED') {
        const fakeFile = new File([trimmed], 'pasted-resume.txt', { type: 'text/plain' });
        const localResult = await parseResumeFile(fakeFile);
        loadIntoReview(
          {
            ...localResult,
            notes: [
              'Gemini AI key is not set on this server — ran local text extraction instead.',
              ...localResult.notes,
            ],
          },
          'local'
        );
      } else {
        setErrorMsg(res.error);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse pasted resume.');
    } finally {
      setParsing(false);
      setParseStage('');
    }
  };

  const handleDemoAutoParse = () => {
    setErrorMsg(null);
    loadIntoReview(DEMO_PARSED_RESUME, 'demo');
  };

  const handleConfirmSave = (autoSearchLive: boolean) => {
    if (!preview) return;
    const editedSkills = skillsDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const verifiedResult: ParsedResumeResult = {
      ...preview,
      profilePatch: { ...preview.profilePatch, ...profileDraft },
      extractedSkills: editedSkills.length > 0 ? editedSkills : preview.extractedSkills,
      milestones: milestonesDraft,
    };
    applyParsedResume(verifiedResult, autoSearchLive);
    setPreview(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070D]/80 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-resume-title"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0D1424] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 id="import-resume-title" className="font-display text-lg font-bold text-white">
              {preview ? 'Cross-Check & Edit Extracted Details' : 'Upload Resume & Find Matching Jobs'}
            </h2>
            <p className="text-xs text-slate-400">
              {preview
                ? 'Verify every auto-filled detail, fix any date or skill mismatch, then confirm.'
                : engineHealth.aiConfigured
                  ? 'Powered by server-side Gemini AI extraction → cross-check → auto-search live jobs.'
                  : 'Extracts your skills & roles locally → cross-check → auto-search live jobs.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close import modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto px-5 py-5">
          {errorMsg && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-400/10 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {parsing ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#36E0D0]" />
              <p className="font-display text-sm font-semibold text-white">
                {parseStage || 'Extracting roles, skills, and target job titles…'}
              </p>
              <p className="text-xs text-slate-400">
                Education entries are skipped automatically so your Career Journey stays work-first.
              </p>
            </div>
          ) : preview ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2">
                <div className="flex items-center gap-2 text-xs">
                  <CheckCircle2 className="h-4 w-4 text-[#55E6A5]" />
                  <span className="font-semibold text-white">{preview.sourceLabel}</span>
                  <span className="font-mono text-[10px] text-[#36E0D0]">
                    ({parserBadge === 'gemini' ? 'Gemini AI' : parserBadge === 'local' ? 'Local Parser' : 'Demo'})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Re-upload
                </button>
              </div>

              <ResumeCrossCheckEditor
                profileDraft={profileDraft}
                onProfileChange={setProfileDraft}
                skillsDraft={skillsDraft}
                onSkillsChange={setSkillsDraft}
                milestonesDraft={milestonesDraft}
                onMilestonesChange={setMilestonesDraft}
              />

              <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleConfirmSave(true)}
                  className="h-10 flex-1 rounded-xl bg-[#4DA3FF] text-xs font-bold text-[#060A14] transition-colors hover:bg-[#6CB5FF]"
                >
                  Confirm &amp; Find Matching Live Jobs
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmSave(false)}
                  className="h-10 rounded-xl border border-white/12 px-4 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
                >
                  Save to Graph Only
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#070B14] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('upload');
                    setErrorMsg(null);
                  }}
                  className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-medium ${
                    mode === 'upload' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload PDF / TXT</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('paste');
                    setErrorMsg(null);
                  }}
                  className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-medium ${
                    mode === 'paste' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>Paste Resume Text</span>
                </button>
              </div>

              {mode === 'upload' ? (
                <>
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md,text/plain,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleFile(file);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#4DA3FF]/45 bg-[#4DA3FF]/6 px-6 py-10 text-center transition-colors hover:border-[#4DA3FF] hover:bg-[#4DA3FF]/10"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4DA3FF]/15 text-[#4DA3FF]">
                      <Upload className="h-5 w-5" />
                    </div>
                    <p className="font-display text-sm font-semibold text-white">
                      Upload PDF, TXT, or LinkedIn &ldquo;Save to PDF&rdquo;
                    </p>
                    <p className="max-w-xs text-xs text-slate-400">
                      You&rsquo;ll get a cross-check review screen to verify and edit every extracted field before saving.
                    </p>
                  </button>
                </>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={8}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste your full resume text here (roles, companies, dates, skills, achievements)…"
                    className="w-full rounded-xl border border-white/10 bg-[#070B14] p-3 text-xs leading-relaxed text-slate-200 placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handlePasteParse()}
                    className="h-10 w-full rounded-xl bg-[#4DA3FF] text-xs font-bold text-[#060A14] hover:bg-[#6CB5FF]"
                  >
                    Parse &amp; Cross-Check Resume
                  </button>
                </div>
              )}

              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="h-px flex-1 bg-white/[0.08]" />
                <span>OR TRY INSTANT SAMPLE</span>
                <span className="h-px flex-1 bg-white/[0.08]" />
              </div>

              <button
                type="button"
                onClick={handleDemoAutoParse}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#9275FF]/45 bg-[#9275FF]/12 px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9275FF]/22"
              >
                <Sparkles className="h-4 w-4 text-[#9275FF]" />
                <span>Load Sample Resume (Razorpay → Postman → Uber → Datadog)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
