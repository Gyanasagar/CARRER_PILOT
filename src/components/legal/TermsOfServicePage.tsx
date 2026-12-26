import { ArrowLeft, FileText } from 'lucide-react';

export function TermsOfServicePage({ onBack }: { onBack: () => void }) {
  return (
    <div className="relative z-10 mx-auto max-w-3xl px-5 py-10 text-slate-200">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to CareerChoice</span>
      </button>

      <div className="rounded-2xl border border-white/10 bg-[#101827]/90 p-6 sm:p-8">
        <div className="mb-4 flex items-center gap-3">
          <FileText className="h-6 w-6 text-[#4DA3FF]" />
          <h1 className="font-display text-2xl font-bold text-white">Terms of Service</h1>
        </div>
        <p className="mb-6 text-xs text-slate-400">Effective Date: December 2026 · CareerChoice OS</p>

        <div className="space-y-5 text-sm leading-relaxed text-slate-300">
          <section>
            <h2 className="mb-1.5 font-display text-base font-semibold text-white">1. Approval-Gated Workflow</h2>
            <p>
              CareerChoice prepares tailored resumes, cover letters, and screening responses for your explicit review. You remain responsible for confirming the accuracy of every application before uploading or submitting to an employer.
            </p>
          </section>
          <section>
            <h2 className="mb-1.5 font-display text-base font-semibold text-white">2. Factual Integrity</h2>
            <p>
              AI helpers are instructed never to fabricate employers, degrees, dates, or performance metrics. Editing an approved application revokes its prior SHA-256 lock and requires fresh approval.
            </p>
          </section>
          <section>
            <h2 className="mb-1.5 font-display text-base font-semibold text-white">3. External Employer Portals</h2>
            <p>
              When you open an official job listing URL, you interact directly with that employer’s ATS portal under their terms and privacy policy. CareerChoice does not bypass CAPTCHA or OTP security checks.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
