import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Download, Mail, MessageCircle, RotateCcw, Send, Smartphone } from 'lucide-react';
import type { DiscoveryCadence } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { AccountSyncCard } from './AccountSyncCard';
import { ConnectedAccountsCard } from './ConnectedAccountsCard';
import { PlansBillingCard } from './PlansBillingCard';
import { ActiveSessionsCard } from './ActiveSessionsCard';
import { DeleteAccountCard } from './DeleteAccountCard';

interface AlertChannelStatus {
  email: boolean;
  telegram: boolean;
  sms: boolean;
  whatsapp: boolean;
}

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
    resumeTracks,
    portfolioCaseStudies,
    savedWatchlist,
    connectedPlatforms,
    savedJobIds,
    restoreDefaults,
    runAutoDiscoveryCheck,
    showToast,
  } = useCareerStore();

  const [channelStatus, setChannelStatus] = useState<AlertChannelStatus>({
    email: false,
    telegram: false,
    sms: false,
    whatsapp: false,
  });
  const [testingChannel, setTestingChannel] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/notifications/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setChannelStatus(data as AlertChannelStatus);
      })
      .catch(() => {
        // leave honest false defaults
      });
  }, []);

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

  const handleTestChannel = async (
    channel: 'email' | 'whatsapp' | 'sms' | 'telegram',
    target: string
  ) => {
    if (!target.trim()) {
      showToast(`Enter your ${channel} contact details first.`);
      return;
    }
    setTestingChannel(channel);
    try {
      const res = await fetch('/api/notifications/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, target: target.trim() }),
      });
      const data = (await res.json()) as { sent?: boolean; error?: string };
      if (res.ok && data.sent) {
        showToast(`Test alert sent via ${channel}!`);
      } else {
        showToast(data.error || `${channel} alerts need provider credentials in Secrets.`);
      }
    } catch {
      showToast(`Could not reach ${channel} alert server.`);
    } finally {
      setTestingChannel(null);
    }
  };

  const handleExportAll = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        profile,
        milestones,
        applications,
        resumeTracks,
        portfolioCaseStudies,
        savedWatchlist,
        connectedPlatforms,
        savedJobIds,
        notifications,
        matchWeights,
        currency,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'careerchoice-export.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported complete CareerChoice backup as JSON');
  };

  const contacts = notifications.contacts ?? {};

  return (
    <div className="space-y-5">
      <AccountSyncCard />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-white/[0.07] bg-[#0E1422] p-5">
          <h2 className="font-display text-base font-bold text-white">Profile &amp; Preferences</h2>
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Full name</label>
                <input
                  value={profile.fullName}
                  onChange={(e) => updateProfile({ fullName: e.target.value })}
                  className="h-9 w-full rounded-lg border border-white/10 bg-[#090D16] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Email</label>
                <input
                  value={profile.email}
                  onChange={(e) => updateProfile({ email: e.target.value })}
                  className="h-9 w-full rounded-lg border border-white/10 bg-[#090D16] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Preferred location</label>
              <input
                value={profile.location}
                onChange={(e) => updateProfile({ location: e.target.value })}
                className="h-9 w-full rounded-lg border border-white/10 bg-[#090D16] px-3 text-xs text-white focus:border-[#4DA3FF] focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
              <span className="text-xs text-slate-300">Salary display currency</span>
              <div className="flex gap-1 rounded-lg border border-white/10 bg-[#090D16] p-0.5">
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
                <Download className="h-3.5 w-3.5" /> Export Full Backup (JSON)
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

        <section className="rounded-xl border border-white/[0.07] bg-[#0E1422] p-5">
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

        {/* Multi-Channel Alerts & Schedules (WhatsApp, Gmail/Email, SMS, Telegram, Push, In-App) */}
        <section className="space-y-4 rounded-xl border border-white/[0.07] bg-[#0E1422] p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#4DA3FF]" />
              <h2 className="font-display text-base font-bold text-white">
                Multi-Channel Alerts &amp; Schedule
              </h2>
            </div>
            <span className="text-[11px] text-slate-400">
              Never miss high-match roles or interview follow-ups
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
            <div className="space-y-4 text-xs">
              <div>
                <p className="mb-1.5 text-slate-400">Discovery schedule</p>
                <div className="grid grid-cols-4 gap-1 rounded-lg border border-white/10 bg-[#090D16] p-1">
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
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="truncate">
                    {notifications.lastDigestSummary || 'Automatic resume check runs per schedule.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void runAutoDiscoveryCheck(true)}
                    className="shrink-0 rounded-md border border-[#36E0D0]/35 px-2 py-0.5 text-[10px] font-semibold text-[#36E0D0] hover:bg-[#36E0D0]/15"
                  >
                    Run now
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-slate-400">Follow-up (d)</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={notifications.followUpAfterDays ?? 3}
                    onChange={(e) =>
                      setNotifications((n) => ({
                        ...n,
                        followUpAfterDays: Math.min(30, Math.max(1, Number(e.target.value) || 3)),
                      }))
                    }
                    className="h-8 w-full rounded-md border border-white/10 bg-[#090D16] px-2 font-mono text-xs tabular-nums text-white"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-slate-400">Quiet close (d)</span>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={notifications.autoCloseAfterDays ?? 14}
                    onChange={(e) =>
                      setNotifications((n) => ({
                        ...n,
                        autoCloseAfterDays: Math.min(60, Math.max(3, Number(e.target.value) || 14)),
                      }))
                    }
                    className="h-8 w-full rounded-md border border-white/10 bg-[#090D16] px-2 font-mono text-xs tabular-nums text-white"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-slate-400">Reset (hrs)</span>
                  <input
                    type="number"
                    min={12}
                    max={168}
                    value={notifications.closedResetHours ?? 48}
                    onChange={(e) =>
                      setNotifications((n) => ({
                        ...n,
                        closedResetHours: Math.min(168, Math.max(12, Number(e.target.value) || 48)),
                      }))
                    }
                    className="h-8 w-full rounded-md border border-white/10 bg-[#090D16] px-2 font-mono text-xs tabular-nums text-white"
                  />
                </label>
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
                <label className="flex items-center justify-between text-slate-200">
                  <span>Quiet hours (22:00 – 07:00)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(notifications.quietHours?.enabled)}
                    onChange={(e) =>
                      setNotifications((n) => ({
                        ...n,
                        quietHours: {
                          enabled: e.target.checked,
                          start: n.quietHours?.start || '22:00',
                          end: n.quietHours?.end || '07:00',
                        },
                      }))
                    }
                    className="accent-[#4DA3FF]"
                  />
                </label>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  id: 'email' as const,
                  label: 'Email / Gmail',
                  icon: Mail,
                  enabled: notifications.channels.email,
                  configured: channelStatus.email,
                  placeholder: 'you@gmail.com',
                  value: contacts.email ?? profile.email ?? '',
                  envHint: 'RESEND_API_KEY',
                  onToggle: (v: boolean) =>
                    setNotifications((n) => ({ ...n, channels: { ...n.channels, email: v } })),
                  onChange: (val: string) =>
                    setNotifications((n) => ({ ...n, contacts: { ...n.contacts, email: val } })),
                },
                {
                  id: 'whatsapp' as const,
                  label: 'WhatsApp',
                  icon: MessageCircle,
                  enabled: notifications.channels.whatsappConsent,
                  configured: channelStatus.whatsapp,
                  placeholder: '+91 98XXXXXXXX',
                  value: contacts.whatsapp ?? profile.phone ?? '',
                  envHint: 'TWILIO_WHATSAPP_FROM',
                  onToggle: (v: boolean) =>
                    setNotifications((n) => ({ ...n, channels: { ...n.channels, whatsappConsent: v } })),
                  onChange: (val: string) =>
                    setNotifications((n) => ({ ...n, contacts: { ...n.contacts, whatsapp: val } })),
                },
                {
                  id: 'sms' as const,
                  label: 'SMS Text',
                  icon: Smartphone,
                  enabled: Boolean(notifications.channels.sms),
                  configured: channelStatus.sms,
                  placeholder: '+91 98XXXXXXXX',
                  value: contacts.sms ?? profile.phone ?? '',
                  envHint: 'TWILIO_SMS_FROM',
                  onToggle: (v: boolean) =>
                    setNotifications((n) => ({ ...n, channels: { ...n.channels, sms: v } })),
                  onChange: (val: string) =>
                    setNotifications((n) => ({ ...n, contacts: { ...n.contacts, sms: val } })),
                },
                {
                  id: 'telegram' as const,
                  label: 'Telegram Bot',
                  icon: Send,
                  enabled: Boolean(notifications.channels.telegram),
                  configured: channelStatus.telegram,
                  placeholder: 'Chat ID (e.g. 123456789)',
                  value: contacts.telegramChatId ?? '',
                  envHint: 'TELEGRAM_BOT_TOKEN',
                  onToggle: (v: boolean) =>
                    setNotifications((n) => ({ ...n, channels: { ...n.channels, telegram: v } })),
                  onChange: (val: string) =>
                    setNotifications((n) => ({ ...n, contacts: { ...n.contacts, telegramChatId: val } })),
                },
              ].map((ch) => {
                const Icon = ch.icon;
                return (
                  <div key={ch.id} className="space-y-2 rounded-lg border border-white/[0.07] bg-[#090D16] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                        <Icon className="h-3.5 w-3.5 text-[#36E0D0]" />
                        {ch.label}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className={`font-mono text-[9.5px] ${ch.configured ? 'text-[#55E6A5]' : 'text-amber-300'}`}>
                          {ch.configured ? (
                            <span className="inline-flex items-center gap-0.5"><CheckCircle2 className="h-3 w-3" /> Live</span>
                          ) : (
                            `Needs ${ch.envHint}`
                          )}
                        </span>
                        <input
                          type="checkbox"
                          checked={ch.enabled}
                          onChange={(e) => ch.onToggle(e.target.checked)}
                          className="accent-[#4DA3FF]"
                        />
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        value={ch.value}
                        onChange={(e) => ch.onChange(e.target.value)}
                        placeholder={ch.placeholder}
                        className="h-8 min-w-0 flex-1 rounded-md border border-white/10 bg-[#0E1422] px-2.5 text-[11px] text-white placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={testingChannel === ch.id}
                        onClick={() => void handleTestChannel(ch.id, ch.value)}
                        className="h-8 shrink-0 rounded-md border border-white/12 bg-white/[0.05] px-2.5 text-[10px] font-semibold text-slate-200 hover:bg-white/[0.1] disabled:opacity-50"
                      >
                        {testingChannel === ch.id ? 'Testing…' : 'Test'}
                      </button>
                    </div>
                  </div>
                );
              })}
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
