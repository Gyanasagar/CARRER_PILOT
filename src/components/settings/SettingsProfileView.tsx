import { Bell, Download, RotateCcw } from 'lucide-react';
import type { DiscoveryCadence } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { AccountSyncCard } from './AccountSyncCard';
import { ConnectedAccountsCard } from './ConnectedAccountsCard';
import { PlansBillingCard } from './PlansBillingCard';
import { ActiveSessionsCard } from './ActiveSessionsCard';
import { DeleteAccountCard } from './DeleteAccountCard';

export function SettingsProfileView({ onNavigatePath = () => {} }: { onNavigatePath?: (path: string) => void }) {
  const {
    profile,
    updateProfile,
    currency,
    setCurrency,
    notifications,
    setNotifications,
    matchWeights,
    setMatchWeights,
    milestones,
    applications,
    restoreDefaults,
    showToast,
  } = useCareerStore();

  const requestPushPermission = async () => {
    if (!('Notification' in window)) {
      showToast('Browser push notifications are not supported in this browser.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifications((n) => ({
        ...n,
        channels: { ...n.channels, browserPush: perm === 'granted' },
      }));
      showToast(perm === 'granted' ? 'Browser push enabled' : 'Notification permission declined');
    } catch {
      showToast('Could not request notification permission');
    }
  };

  const handleExportAll = () => {
    const payload = JSON.stringify({ profile, milestones, applications, currency }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'careerchoice-export.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported all CareerChoice data as JSON');
  };

  return (
    <div className="space-y-5">
      <AccountSyncCard />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
          <h2 className="font-display text-base font-bold text-white">Profile &amp; Preferences</h2>
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Full name</label>
                <input
                  value={profile.fullName}
                  onChange={(e) => updateProfile({ fullName: e.target.value })}
                  className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Email</label>
                <input
                  value={profile.email}
                  onChange={(e) => updateProfile({ email: e.target.value })}
                  className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Preferred location</label>
              <input
                value={profile.location}
                onChange={(e) => updateProfile({ location: e.target.value })}
                className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
              <span className="text-xs text-slate-300">Salary display currency</span>
              <div className="flex gap-1 rounded-lg border border-white/10 bg-[#070B14] p-0.5">
                <button
                  type="button"
                  onClick={() => setCurrency('INR_LPA')}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${currency === 'INR_LPA' ? 'bg-white/12 text-white' : 'text-slate-400'}`}
                >
                  ₹ LPA
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('USD_K')}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${currency === 'USD_K' ? 'bg-white/12 text-white' : 'text-slate-400'}`}
                >
                  $K USD
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
              <button
                type="button"
                onClick={handleExportAll}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
              >
                <Download className="h-3.5 w-3.5" /> Export JSON
              </button>
              <button
                type="button"
                onClick={restoreDefaults}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-slate-300 hover:bg-white/[0.06]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restore sample
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
          <h2 className="font-display text-base font-bold text-white">Configurable Match Weights</h2>
          <p className="mt-1 text-xs text-slate-400">Weights normalize automatically to 100% across Discovery and Applications.</p>
          <div className="mt-4 space-y-3">
            {(
              [
                { k: 'skills', label: 'Skills match' },
                { k: 'experience', label: 'Experience alignment' },
                { k: 'role', label: 'Role relevance' },
                { k: 'location', label: 'Location & work mode' },
                { k: 'compensation', label: 'Compensation target' },
              ] as const
            ).map(({ k, label }) => (
              <label key={k} className="block text-xs">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">{label}</span>
                  <span className="font-mono text-[#36E0D0]">{matchWeights[k]}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  value={matchWeights[k]}
                  onChange={(e) => setMatchWeights((w) => ({ ...w, [k]: Number(e.target.value) }))}
                  className="h-1.5 w-full cursor-pointer accent-[#4DA3FF]"
                />
              </label>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-[#101827]/75 p-5 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#4DA3FF]" />
            <h2 className="font-display text-base font-bold text-white">Alerts &amp; Schedule</h2>
          </div>

          <div className="mt-4 space-y-4 text-xs">
            <div>
              <p className="mb-1.5 text-slate-400">Discovery schedule preference</p>
              <div className="grid grid-cols-4 gap-1 rounded-lg border border-white/10 bg-[#070B14] p-1">
                {(['manual', 'daily', 'weekly', 'monthly'] as DiscoveryCadence[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNotifications((n) => ({ ...n, schedule: c }))}
                    className={`rounded-md py-1.5 font-medium capitalize ${
                      notifications.schedule === c ? 'bg-white/12 text-white' : 'text-slate-400'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-white/[0.06] pt-3">
              <label className="flex items-center justify-between text-slate-200">
                <span>In-app notifications</span>
                <input
                  type="checkbox"
                  checked={notifications.channels.inApp}
                  onChange={(e) =>
                    setNotifications((n) => ({ ...n, channels: { ...n.channels, inApp: e.target.checked } }))
                  }
                  className="accent-[#4DA3FF]"
                />
              </label>
              <label className="flex items-center justify-between text-slate-200">
                <span>Browser push alerts</span>
                <button
                  type="button"
                  onClick={requestPushPermission}
                  className="rounded-md border border-white/12 px-2.5 py-1 text-[11px] text-[#36E0D0]"
                >
                  {notifications.channels.browserPush ? 'Enabled' : 'Enable'}
                </button>
              </label>
            </div>
          </div>
        </section>

        <ConnectedAccountsCard />
        <PlansBillingCard />
        <ActiveSessionsCard />
      </div>

      <DeleteAccountCard />

      <div className="flex flex-wrap items-center justify-center gap-5 pt-2 text-[11px] text-slate-500">
        <button type="button" onClick={() => onNavigatePath('/privacy')} className="hover:text-slate-300">
          Privacy Policy
        </button>
        <button type="button" onClick={() => onNavigatePath('/terms')} className="hover:text-slate-300">
          Terms of Service
        </button>
        <button type="button" onClick={() => onNavigatePath('/data-deletion')} className="hover:text-slate-300">
          Data Deletion Page
        </button>
      </div>
    </div>
  );
}
