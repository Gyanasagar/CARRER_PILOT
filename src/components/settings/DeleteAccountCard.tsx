import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCareerStore } from '../../store/useCareerStore';

export function DeleteAccountCard() {
  const { isCloudConnected, authBusy, deleteAccount } = useAuth();
  const { clearAllData, publishedPortfolioSlug } = useCareerStore();
  const [confirmText, setConfirmText] = useState('');
  const [armed, setArmed] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE') return;
    setErr(null);
    const res = await deleteAccount(publishedPortfolioSlug);
    if (!res.ok) {
      setErr(res.error || 'Could not remove account data.');
      return;
    }
    clearAllData();
  };

  return (
    <section className="rounded-2xl border border-rose-500/25 bg-[#19111A]/80 p-5 backdrop-blur-xl">
      <div className="mb-2 flex items-center gap-2">
        <Trash2 className="h-4 w-4 text-rose-400" />
        <h2 className="font-display text-base font-bold text-white">
          {isCloudConnected ? 'Delete Account & Cloud Data' : 'Reset Demo Sandbox Data'}
        </h2>
      </div>
      <p className="text-xs text-slate-400">
        {isCloudConnected
          ? 'Permanently removes your Google-linked CareerChoice profile, Firestore cloud records, milestones, applications, audit receipts, and published portfolio snapshot.'
          : 'Permanently clears all demo resumes, career milestones, applications, audit receipts, and local portfolio snapshots stored in this browser.'}
      </p>

      {!armed ? (
        <button
          type="button"
          onClick={() => setArmed(true)}
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/10 px-4 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{isCloudConnected ? 'Delete Cloud Account…' : 'Clear Sandbox Data…'}</span>
        </button>
      ) : (
        <div className="mt-4 space-y-2.5">
          <p className="text-[11px] text-rose-200">
            Type <strong>DELETE</strong> to confirm permanent removal:
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="h-9 flex-1 rounded-lg border border-rose-400/40 bg-[#070B14] px-3 text-xs text-white focus:outline-none"
            />
            <button
              type="button"
              disabled={authBusy || confirmText.trim().toUpperCase() !== 'DELETE'}
              onClick={() => void handleConfirmDelete()}
              className="h-9 rounded-lg bg-rose-500 px-4 text-xs font-bold text-white disabled:opacity-40"
            >
              {authBusy ? 'Deleting…' : 'Confirm Delete'}
            </button>
            <button
              type="button"
              onClick={() => {
                setArmed(false);
                setConfirmText('');
                setErr(null);
              }}
              className="h-9 rounded-lg border border-white/10 px-3 text-xs text-slate-300"
            >
              Cancel
            </button>
          </div>
          {err && <p className="text-[11px] text-rose-300">{err}</p>}
        </div>
      )}
    </section>
  );
}
