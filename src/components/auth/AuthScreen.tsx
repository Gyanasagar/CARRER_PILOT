import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AuthScreenProps {
  onNavigateLegal: (path: '/privacy' | '/terms' | '/data-deletion') => void;
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.2 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.04A7.18 7.18 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.03A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.03 5.18l4-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.21 0 3.05 2.8 1.03 6.82l4 3.14c.98-2.94 3.73-5.21 6.97-5.21Z"
      />
    </svg>
  );
}

export function AuthScreen({ onNavigateLegal }: AuthScreenProps) {
  const { signInWithGoogle, enterDemoSandbox, authBusy, authError } = useAuth();

  return (
    <div className="relative z-10 flex min-h-screen flex-col justify-between bg-[#090D16] px-6 py-8 text-[#F8FAFC] lg:px-12">
      {/* Minimal single-line top bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <span className="font-display text-lg font-extrabold tracking-tight text-white">
          Career<span className="text-[#4DA3FF]">Choice</span>
        </span>
        <button
          type="button"
          onClick={enterDemoSandbox}
          disabled={authBusy}
          className="text-xs font-medium text-slate-400 transition-colors hover:text-white"
        >
          Try demo sandbox
        </button>
      </header>

      {/* Main split product entry */}
      <main className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 py-12 lg:grid-cols-[1.2fr_420px] lg:gap-16">
        <section className="max-w-xl">
          <p className="text-xs font-medium text-[#4DA3FF]">
            Career discovery &amp; approval-gated applications
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl [text-wrap:balance]">
            One calm workspace for your entire job search.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-base">
            Upload your resume once. CareerChoice cross-checks your profile, ranks live openings by fit percentage, and lets you preview and export tailored applications in one click.
          </p>

          <ol className="mt-10 grid grid-cols-1 gap-6 border-t border-white/[0.08] pt-7 sm:grid-cols-3">
            <li>
              <span className="font-mono text-xs text-slate-500">01</span>
              <h2 className="mt-1.5 font-display text-sm font-semibold text-white">
                Verify details
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Sign in with Google, upload your resume, and confirm every extracted skill.
              </p>
            </li>
            <li>
              <span className="font-mono text-xs text-slate-500">02</span>
              <h2 className="mt-1.5 font-display text-sm font-semibold text-white">
                Filter by fit %
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Scan real openings across selected boards without wrestling filter walls.
              </p>
            </li>
            <li>
              <span className="font-mono text-xs text-slate-500">03</span>
              <h2 className="mt-1.5 font-display text-sm font-semibold text-white">
                Preview &amp; apply
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Review your pre-filled pack, lock a receipt, and track every stage cleanly.
              </p>
            </li>
          </ol>

          <p className="mt-8 text-xs text-slate-500">
            Authorized public feeds · Greenhouse · Lever · Ashby · Remotive · Arbeitnow
          </p>
        </section>

        {/* Right: Clean elevated sign-in card */}
        <section className="rounded-2xl border border-white/[0.09] bg-[#0E1422] p-7 sm:p-8">
          <h2 className="font-display text-xl font-bold tracking-tight text-white">
            Sign in to continue
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Your resume, private salary history, and application receipts stay isolated to your Google account.
          </p>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            disabled={authBusy}
            className="mt-6 flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-60"
          >
            <GoogleMark />
            <span>{authBusy ? 'Connecting to Google…' : 'Continue with Google'}</span>
          </button>

          {authError && (
            <p className="mt-3 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] leading-relaxed text-rose-200">
              {authError}
            </p>
          )}

          <div className="my-5 flex items-center gap-3 text-[11px] text-slate-500">
            <div className="h-px flex-1 bg-white/[0.07]" />
            <span>or</span>
            <div className="h-px flex-1 bg-white/[0.07]" />
          </div>

          <button
            type="button"
            onClick={enterDemoSandbox}
            disabled={authBusy}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-transparent px-4 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.04]"
          >
            <span>Explore demo sandbox first</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          <p className="mt-5 text-[11px] leading-relaxed text-slate-500">
            Demo mode keeps data in this browser only. Public portfolio links never publish salaries, emails, or phone numbers.
          </p>
        </section>
      </main>

      {/* Quiet footer */}
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-white/[0.06] pt-5 text-xs text-slate-500">
        <span>CareerChoice</span>
        <div className="flex items-center gap-5">
          <button type="button" onClick={() => onNavigateLegal('/privacy')} className="hover:text-slate-300">
            Privacy
          </button>
          <button type="button" onClick={() => onNavigateLegal('/terms')} className="hover:text-slate-300">
            Terms
          </button>
          <button type="button" onClick={() => onNavigateLegal('/data-deletion')} className="hover:text-slate-300">
            Data Deletion
          </button>
        </div>
      </footer>
    </div>
  );
}
