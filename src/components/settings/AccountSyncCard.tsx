import { CheckCircle2, Cloud, CloudOff, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCareerStore } from '../../store/useCareerStore';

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

export function AccountSyncCard() {
  const { user, isCloudConnected, authBusy, authError, signInWithGoogle, signOut } = useAuth();
  const { cloudSyncStatus, syncNowToCloud } = useCareerStore();

  const statusMeta =
    !isCloudConnected
      ? { label: 'Demo Sandbox (Browser Only)', cls: 'border-amber-400/30 bg-amber-500/10 text-amber-200', icon: CloudOff }
      : cloudSyncStatus === 'syncing' || cloudSyncStatus === 'loading'
        ? { label: 'Syncing with Firestore…', cls: 'border-[#4DA3FF]/35 bg-[#4DA3FF]/10 text-[#93C5FD]', icon: RefreshCw }
        : cloudSyncStatus === 'error'
          ? { label: 'Sync Needs Attention', cls: 'border-rose-400/35 bg-rose-500/10 text-rose-200', icon: CloudOff }
          : { label: 'Cloud Synced (Firestore)', cls: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300', icon: CheckCircle2 };

  const StatusIcon = statusMeta.icon;

  return (
    <section
      className={`rounded-2xl border p-5 backdrop-blur-xl ${
        isCloudConnected
          ? 'border-emerald-400/20 bg-[#0D1A24]/85'
          : 'border-[#4DA3FF]/30 bg-gradient-to-br from-[#0F1B30]/90 to-[#0B1220]/90'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              className="h-12 w-12 shrink-0 rounded-full border border-emerald-400/40 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br from-[#4DA3FF]/25 to-[#9275FF]/25 font-display text-sm font-bold text-white">
              {user?.avatarInitials ?? 'CC'}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-display text-base font-bold text-white">
                {user?.displayName ?? 'CareerChoice User'}
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.cls}`}
              >
                <StatusIcon className={`h-3 w-3 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                <span>{statusMeta.label}</span>
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-400">{user?.email}</p>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
              {isCloudConnected ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-[#55E6A5]" />
                  <span>
                    Signed in with Google · Private records are isolated to your account ID in Firestore.
                  </span>
                </>
              ) : (
                <>
                  <Cloud className="h-3.5 w-3.5 text-[#4DA3FF]" />
                  <span>
                    Connect your Google account to sync resumes, job matches, applications, and shareable{' '}
                    <code className="text-slate-300">/u/:slug</code> portfolios across devices.
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {!isCloudConnected ? (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={authBusy}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-slate-900 shadow hover:bg-slate-100 disabled:opacity-60"
            >
              <GoogleMark />
              <span>{authBusy ? 'Connecting…' : 'Continue with Google'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void syncNowToCloud()}
                disabled={cloudSyncStatus === 'syncing'}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 text-xs font-semibold text-white hover:bg-white/[0.1] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                <span>Sync Now</span>
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          )}
        </div>
      </div>

      {authError && (
        <p className="mt-3 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
          {authError}
        </p>
      )}
    </section>
  );
}
