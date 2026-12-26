import { ArrowLeft, ShieldCheck } from 'lucide-react';

export function PrivacyPolicyPage({ onBack }: { onBack: () => void }) {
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
          <ShieldCheck className="h-6 w-6 text-[#36E0D0]" />
          <h1 className="font-display text-2xl font-bold text-white">Privacy Policy</h1>
        </div>
        <p className="mb-6 text-xs text-slate-400">Effective Date: December 2026 · CareerChoice OS (Local Workspace)</p>

        <div className="space-y-5 text-sm leading-relaxed text-slate-300">
          <section>
            <h2 className="mb-1.5 font-display text-base font-semibold text-white">1. Local-First Data Storage</h2>
            <p>
              In this workspace, your resumes, career milestones, private compensation figures, saved jobs, applications, and audit receipts are stored locally in your browser’s <code>localStorage</code>. CareerChoice does not transmit your private salary history to public feeds or third-party trackers.
            </p>
          </section>
          <section>
            <h2 className="mb-1.5 font-display text-base font-semibold text-white">2. Server-Side AI Processing</h2>
            <p>
              When you explicitly click AI Parse, AI Tailor, Case Study Writer, ATS Audit, or Ask My AI Twin, the relevant text payload is sent to our server route and forwarded to Gemini with <code>store: false</code> so it is not retained by the platform. API credentials remain strictly server-side.
            </p>
          </section>
          <section>
            <h2 className="mb-1.5 font-display text-base font-semibold text-white">3. Public Portfolio Safety</h2>
            <p>
              Published portfolios at <code>/u/:slug</code> automatically strip all private salary, CTC, and compensation fields before saving or answering AI Twin questions.
            </p>
          </section>
          <section>
            <h2 className="mb-1.5 font-display text-base font-semibold text-white">4. Job Board Requests</h2>
            <p>
              Live job searches query authorized public endpoints (Remotive, Arbeitnow, Greenhouse, Lever, and Ashby) through our server proxy using strictly validated handles and role keywords. No personal resume text is sent to job boards.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
