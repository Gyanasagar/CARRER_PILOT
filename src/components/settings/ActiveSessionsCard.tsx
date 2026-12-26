import { Laptop, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function ActiveSessionsCard() {
  const { sessions, revokeSession, revokeOtherSessions } = useAuth();

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#55E6A5]" />
          <h2 className="font-display text-base font-bold text-white">Active Sessions</h2>
        </div>
        {sessions.length > 1 && (
          <button
            type="button"
            onClick={revokeOtherSessions}
            className="text-[11px] font-semibold text-amber-300 hover:underline"
          >
            Revoke other sessions
          </button>
        )}
      </div>

      <div className="space-y-2">
        {sessions.map((s) => (
          <div
            key={s.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#070B14]/70 px-3.5 py-2.5 text-xs"
          >
            <div className="flex items-center gap-3">
              <Laptop className="h-4 w-4 text-[#4DA3FF]" />
              <div>
                <p className="font-semibold text-white">
                  {s.device} · {s.browser}{' '}
                  {s.isCurrent && (
                    <span className="ml-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-[#55E6A5]">
                      Current
                    </span>
                  )}
                </p>
                <p className="text-[10px] text-slate-500">{s.locationLabel}</p>
              </div>
            </div>
            {!s.isCurrent && (
              <button
                type="button"
                onClick={() => revokeSession(s.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] text-rose-300 hover:bg-rose-500/10"
              >
                <LogOut className="h-3 w-3" />
                <span>Revoke</span>
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
