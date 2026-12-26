import { Check, CreditCard } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function PlansBillingCard() {
  const { user, isCloudConnected } = useAuth();

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-[#9275FF]" />
          <h2 className="font-display text-base font-bold text-white">Plans &amp; Billing</h2>
        </div>
        <span className="rounded-md border border-[#9275FF]/35 bg-[#9275FF]/15 px-2 py-0.5 text-[10px] font-bold text-[#C4B5FD]">
          {user?.plan ?? 'Starter'}
        </span>
      </div>
      <p className="text-xs text-slate-400">
        {isCloudConnected
          ? 'You are on the free Starter cloud tier with Google Sign-In and Firestore sync. Pro/Max checkout is preview-only — no card is charged.'
          : 'You are previewing the Starter demo sandbox. Connect Google for free cloud sync; Pro/Max checkout is preview-only.'}
      </p>
      <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
        {[
          'Per-user isolated Firestore sync with Google Sign-In',
          'Live ATS connectors (Greenhouse, Lever, Ashby, Remotive)',
          'SHA-256 locked application packs & audit receipts',
          'Salary-stripped shareable public portfolio (/u/:slug)',
        ].map((feat) => (
          <li key={feat} className="flex items-center gap-2">
            <Check className="h-3.5 w-3.5 text-[#55E6A5]" />
            <span>{feat}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
