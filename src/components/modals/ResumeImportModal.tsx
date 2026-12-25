import React, { useRef, useState } from 'react';
import { CheckCircle2, FileText, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import {
  DEMO_PARSED_RESUME,
  parseResumeFile,
  type ParsedResumeResult,
} from '../../utils/resumeParser';
import { formatDateRange } from '../../data/sampleData';

export function ResumeImportModal() {
  const { importModalOpen, setImportModalOpen, applyParsedResume } = useCareerStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [parsing, setParsing] = useState(false);
  const [preview, setPreview] = useState<ParsedResumeResult | null>(null);

  if (!importModalOpen) return null;

  const handleClose = () => {
    setPreview(null);
    setParsing(false);
    setImportModalOpen(false);
  };

  const handleFile = async (file: File) => {
    setParsing(true);
    setPreview(null);
    const result = await parseResumeFile(file);
    window.setTimeout(() => {
      setParsing(false);
      setPreview(result);
    }, 680);
  };

  const handleDemoAutoParse = () => {
    setParsing(true);
    setPreview(null);
    window.setTimeout(() => {
      setParsing(false);
      setPreview(DEMO_PARSED_RESUME);
    }, 750);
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
        className="animate-panel-enter flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0D1424] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 id="import-resume-title" className="font-display text-lg font-bold text-white">
              Import Resume / LinkedIn PDF
            </h2>
            <p className="text-xs text-slate-400">
              Auto-builds your Career Journey Graph starting from your first professional role.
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
          {parsing ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#36E0D0]" />
              <p className="font-display text-sm font-semibold text-white">
                Extracting roles, timelines, and skills…
              </p>
              <p className="text-xs text-slate-400">
                Skipping education entries automatically to keep the graph career-first.
              </p>
            </div>
          ) : preview ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-[#55E6A5]/30 bg-[#55E6A5]/10 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#55E6A5]" />
                  <div>
                    <p className="text-xs font-semibold text-white">{preview.sourceLabel}</p>
                    <p className="text-[11px] text-slate-300">
                      {preview.milestones.length} work chapters extracted · {preview.confidence}% confidence
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="text-xs text-slate-300 hover:text-white"
                >
                  Change
                </button>
              </div>

              <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#070B14]/75 px-4">
                {preview.milestones.map((m, i) => (
                  <div key={m.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <span className="font-mono text-[10px] mr-2" style={{ color: m.accentColor }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-white">{m.company}</span>
                      <span className="text-slate-400"> — {m.role}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">{formatDateRange(m, true)}</span>
                  </div>
                ))}
              </div>

              <ul className="space-y-1 text-[11px] text-slate-400">
                {preview.notes.map((n, i) => (
                  <li key={i}>• {n}</li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => applyParsedResume(preview)}
                className="h-10 w-full rounded-xl bg-[#4DA3FF] text-xs font-bold text-[#060A14] transition-colors hover:bg-[#6CB5FF]"
              >
                Generate Career Journey Graph
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.docx,.txt,text/plain,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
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
                  Upload PDF, DOCX, or TXT Resume
                </p>
                <p className="max-w-xs text-xs text-slate-400">
                  Works natively with LinkedIn&apos;s <strong className="text-slate-200">&ldquo;Save to PDF&rdquo;</strong> export. Processed privately in your browser (never scrapes URLs).
                </p>
              </button>

              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="h-px flex-1 bg-white/[0.08]" />
                <span>OR TRY INSTANT DEMO</span>
                <span className="h-px flex-1 bg-white/[0.08]" />
              </div>

              <button
                type="button"
                onClick={handleDemoAutoParse}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#9275FF]/45 bg-[#9275FF]/12 px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9275FF]/22"
              >
                <Sparkles className="h-4 w-4 text-[#9275FF]" />
                <span>Load Demo Resume Auto-Parse</span>
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <FileText className="h-3 w-3" />
                <span>Sample LinkedIn PDF: Razorpay → Postman → Uber → Datadog</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
