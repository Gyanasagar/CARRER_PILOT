import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Trash2 } from 'lucide-react';

export function DataDeletionPage({ onBack }: { onBack: () => void }) {
  const [wiped, setWiped] = useState(false);

  function handleFullWipe() {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith('cc_') || k.includes('careerchoice'))) {
        keysToDelete.push(k);
      }
    }
    keysToDelete.forEach((k) => window.localStorage.removeItem(k));
    setWiped(true);
  }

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
          <Trash2 className="h-6 w-6 text-rose-400" />
          <h1 className="font-display text-2xl font-bold text-white">Data Deletion</h1>
        </div>
        <p className="mb-5 text-sm leading-relaxed text-slate-300">
          Because this CareerChoice OS workspace runs locally in your browser without cloud sync, deleting your data permanently removes your local account, sessions, resumes, career milestones, private salaries, applications, audit receipts, and published portfolio snapshots stored in this browser.
        </p>

        {wiped ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-xs font-medium text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>All CareerChoice local storage records have been removed from this browser.</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleFullWipe}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/15 px-5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
          >
            <Trash2 className="h-4 w-4" />
            <span>Permanently Delete All Local Data</span>
          </button>
        )}
      </div>
    </div>
  );
}
