import { Cloud, Lock, ShieldCheck, Sparkles } from 'lucide-react';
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
    <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-white/12 bg-[#0D1526]/90 p-6 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#4DA3FF]/35 bg-[#4DA3FF]/15 text-[#4DA3FF]">
            <Sparkles className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
            Career<span className="text-[#4DA3FF]">Choice</span>
          </h1>
          <p className="mt-1.5 text-xs text-slate-400">
            Discover the right opportunity. Apply with confidence.
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2.5 text-[11px]">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
            <Cloud className="mb-1 h-4 w-4 text-[#36E0D0]" />
            <p className="font-semibold text-white">Cloud Synced</p>
            <p className="mt-0.5 text-[10px] text-slate-400">Resume, jobs &amp; tracks follow you across devices.</p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
            <Lock className="mb-1 h-4 w-4 text-[#55E6A5]" />
            <p className="font-semibold text-white">Private by Default</p>
            <p className="mt-0.5 text-[10px] text-slate-400">Strict per-user isolation; salaries stripped publicly.</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={authBusy}
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900 shadow-lg transition-transform hover:scale-[1.01] hover:bg-slate-100 disabled:opacity-60"
        >
          <GoogleMark />
          <span>{authBusy ? 'Connecting to Google…' : 'Continue with Google'}</span>
        </button>

        {authError && (
          <p className="mt-3 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] leading-relaxed text-rose-200">
            {authError}
          </p>
        )}

        <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-widest text-slate-500">
          <div className="h-px flex-1 bg-white/10" />
          <span>or</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <button
          type="button"
          onClick={enterDemoSandbox}
          disabled={authBusy}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#36E0D0]/35 bg-[#36E0D0]/10 text-xs font-semibold text-[#36E0D0] transition-colors hover:bg-[#36E0D0]/20"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>Continue in Interactive Demo Sandbox</span>
        </button>

        <p className="mt-4 text-center text-[10px] leading-relaxed text-slate-500">
          Authentication is powered by Firebase Google Sign-In. Public portfolio links (<code className="text-slate-400">/u/:slug</code>) never include salaries, emails, or phone numbers.
        </p>

        <div className="mt-5 flex items-center justify-center gap-4 text-[11px] text-slate-500">
          <button type="button" onClick={() => onNavigateLegal('/privacy')} className="hover:text-slate-300">
            Privacy Policy
          </button>
          <button type="button" onClick={() => onNavigateLegal('/terms')} className="hover:text-slate-300">
            Terms
          </button>
          <button type="button" onClick={() => onNavigateLegal('/data-deletion')} className="hover:text-slate-300">
            Data Deletion
          </button>
        </div>
      </div>
    </div>
  );
}
