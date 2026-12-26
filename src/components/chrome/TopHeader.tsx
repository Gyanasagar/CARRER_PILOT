import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bot,
  Eye,
  EyeOff,
  ExternalLink,
  LogOut,
  Monitor,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import { useAuth } from '../../context/AuthContext';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface TopHeaderProps {
  onOpenCommandPalette: () => void;
  onNavigatePath: (path: string) => void;
}

export function TopHeader({ onOpenCommandPalette, onNavigatePath }: TopHeaderProps) {
  const {
    activeTab,
    setActiveTab,
    setImportModalOpen,
    shellPreview,
    setShellPreview,
    privacyBlur,
    togglePrivacyBlur,
    botStatus,
    pendingApprovalCount,
    activityFeed,
    publishedPortfolioSlug,
  } = useCareerStore();
  const { user, isDemoMode, isCloudConnected, signInWithGoogle, signOut, resetOnboarding } = useAuth();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const botMeta =
    botStatus === 'scanning'
      ? { label: 'Scanning Jobs', dot: 'bg-[#36E0D0] animate-pulse', ring: 'border-[#36E0D0]/35 text-[#36E0D0]' }
      : botStatus === 'tailoring'
        ? { label: 'AI Tailoring', dot: 'bg-[#9275FF] animate-pulse', ring: 'border-[#9275FF]/35 text-[#9275FF]' }
        : botStatus === 'paused-verification'
          ? { label: 'Needs OTP/Verify', dot: 'bg-amber-400 animate-pulse', ring: 'border-amber-400/40 text-amber-300' }
          : {
              label: pendingApprovalCount > 0 ? `Bot · ${pendingApprovalCount} queued` : 'Bot Ready',
              dot: 'bg-[#55E6A5]',
              ring: 'border-white/10 text-slate-200',
            };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#070B14]/88 px-4 backdrop-blur-md lg:px-5">
      {/* Left: Brand + Global Ctrl+K Search */}
      <div className="flex min-w-0 items-center gap-3">
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('home');
          }}
          className="shrink-0 whitespace-nowrap font-display text-lg font-extrabold tracking-tight text-white"
        >
          Career<span className="text-[#4DA3FF]">Choice</span>
        </a>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden h-8 w-56 items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0D1424]/90 px-2.5 text-xs text-slate-400 transition-colors hover:border-[#4DA3FF]/40 hover:text-slate-200 sm:flex lg:w-64"
        >
          <span className="flex items-center gap-1.5 truncate">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span className="truncate">Search jobs, actions…</span>
          </span>
          <kbd className="rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            Ctrl K
          </kbd>
        </button>

        <PWAInstallButton />
      </div>

      {/* Right — EXACT REQUIRED ORDER:
          1. Live Bot Status Pill
          2. Privacy / Salary Blur Eye Toggle
          3. Notifications Bell
          4. Desktop / Mobile Switcher
          5. Profile Avatar Symbol right beside the switcher */}
      <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
        {/* Upload Resume quick button (compact on smaller desktops) */}
        <button
          type="button"
          onClick={() => setImportModalOpen(true)}
          className="hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#4DA3FF] px-3 text-xs font-semibold text-[#060A14] transition-colors hover:bg-[#6CB5FF] xl:inline-flex"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Upload Resume</span>
        </button>

        {/* 1. Live Bot Status Pill */}
        <button
          type="button"
          onClick={() => setActiveTab('apply-bot')}
          title="Open Apply Bot Approval Center"
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border bg-[#0D1424] px-2.5 text-[11px] font-semibold transition-colors hover:bg-white/[0.06] ${botMeta.ring}`}
        >
          <span className={`h-2 w-2 rounded-full ${botMeta.dot}`} />
          <Bot className="hidden h-3.5 w-3.5 sm:block" />
          <span className="hidden whitespace-nowrap md:inline">{botMeta.label}</span>
        </button>

        {/* 2. Privacy / Salary Blur Eye Toggle */}
        <button
          type="button"
          onClick={togglePrivacyBlur}
          title={privacyBlur ? 'Show salary figures' : 'Blur all salary figures'}
          aria-label={privacyBlur ? 'Show salaries' : 'Blur salaries'}
          aria-pressed={privacyBlur}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
            privacyBlur
              ? 'border-[#36E0D0]/50 bg-[#36E0D0]/15 text-[#36E0D0]'
              : 'border-white/10 bg-[#0D1424] text-slate-300 hover:text-white'
          }`}
        >
          {privacyBlur ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>

        {/* 3. Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
            className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0D1424] text-slate-300 transition-colors hover:text-white"
          >
            <Bell className="h-3.5 w-3.5" />
            {pendingApprovalCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-bold text-[#060A14]">
                {pendingApprovalCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="animate-panel-enter absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-white/12 bg-[#0D1526]/98 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <span className="text-xs font-bold text-white">Activity &amp; Alerts</span>
                <span className="text-[10px] text-slate-400">{activityFeed.length} recent</span>
              </div>
              <div className="custom-scroll max-h-72 divide-y divide-white/[0.06] overflow-y-auto">
                {activityFeed.slice(0, 8).map((ev) => (
                  <div key={ev.id} className="px-4 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-slate-100">{ev.title}</p>
                      <span className="shrink-0 text-[10px] text-slate-500">{ev.timestamp}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{ev.detail}</p>
                  </div>
                ))}
                {activityFeed.length === 0 && (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">No recent notifications.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 4. Desktop / Mobile Switcher */}
        <div
          role="group"
          aria-label="Interface preview mode"
          className="flex shrink-0 items-center gap-0.5 rounded-lg border border-white/10 bg-[#0D1424] p-0.5"
        >
          <button
            type="button"
            onClick={() => setShellPreview('desktop')}
            title="Desktop Command Center"
            aria-label="Desktop view"
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
              shellPreview !== 'mobile' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShellPreview('mobile')}
            title="Preview Mobile Companion"
            aria-label="Mobile preview"
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
              shellPreview === 'mobile' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 5. Profile Avatar Symbol RIGHT BESIDE the switcher */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            aria-label="Account profile menu"
            title={user ? `${user.displayName} (${user.email})` : 'Profile'}
            className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border text-[11px] font-bold transition-transform hover:scale-105 ${
              activeTab === 'settings'
                ? 'border-[#4DA3FF] bg-[#4DA3FF]/25 text-white'
                : isCloudConnected
                  ? 'border-emerald-400/50 bg-[#0D1526] text-white'
                  : 'border-[#36E0D0]/45 bg-gradient-to-br from-[#4DA3FF]/25 to-[#9275FF]/25 text-white'
            }`}
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              user?.avatarInitials ?? 'CC'
            )}
          </button>

          {profileOpen && (
            <div className="animate-panel-enter absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-white/12 bg-[#0D1526]/98 shadow-2xl backdrop-blur-xl">
              <div className="border-b border-white/10 px-4 py-3">
                <p className="truncate text-xs font-bold text-white">{user?.displayName ?? 'Candidate'}</p>
                <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
                <span
                  className={`mt-1.5 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                    isCloudConnected
                      ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-amber-400/25 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  {isCloudConnected
                    ? 'Google Account · Cloud Synced'
                    : isDemoMode
                      ? 'Interactive Demo Sandbox'
                      : 'Not Signed In'}
                </span>
                {!isCloudConnected && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void signInWithGoogle();
                    }}
                    className="mt-2.5 flex h-8 w-full items-center justify-center rounded-lg bg-white text-[11px] font-bold text-slate-900 hover:bg-slate-100"
                  >
                    Connect Google Account
                  </button>
                )}
              </div>

              <div className="p-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setActiveTab('ai-tools');
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-white/[0.06]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#C4B5FD]" />
                  <span>AI Tools &amp; Plans</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setActiveTab('resume');
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-white/[0.06]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#36E0D0]" />
                  <span>My Career &amp; Portfolio</span>
                </button>
                {publishedPortfolioSlug && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigatePath(`/u/${publishedPortfolioSlug}`);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-white/[0.06]"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-[#55E6A5]" />
                    <span>Open Public Portfolio</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setActiveTab('settings');
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-white/[0.06]"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-400" />
                  <span>Settings &amp; Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    resetOnboarding();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-white/[0.06]"
                >
                  <Upload className="h-3.5 w-3.5 text-slate-400" />
                  <span>Launch Setup Wizard</span>
                </button>

                <div className="my-1 border-t border-white/[0.07]" />
                <div className="flex gap-2 px-2.5 py-1.5 text-[10px] text-slate-500">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigatePath('/privacy');
                    }}
                    className="hover:text-slate-300"
                  >
                    Privacy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigatePath('/terms');
                    }}
                    className="hover:text-slate-300"
                  >
                    Terms
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigatePath('/data-deletion');
                    }}
                    className="hover:text-slate-300"
                  >
                    Delete Data
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    signOut();
                  }}
                  className="mt-0.5 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-rose-300 hover:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
