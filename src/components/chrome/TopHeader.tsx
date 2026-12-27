import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Eye,
  EyeOff,
  LogOut,
  Monitor,
  Search,
  Smartphone,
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
    setActiveTab,
    shellPreview,
    setShellPreview,
    privacyBlur,
    togglePrivacyBlur,
    unreadReplyCount,
    openReplyInboxForApp,
    activityFeed,
  } = useCareerStore();
  const { user, isDemoMode, isCloudConnected, signInWithGoogle, signOut } = useAuth();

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

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#090D16]/92 px-4 backdrop-blur-md lg:px-6">
      {/* Left: Single-line Brand + Global Search */}
      <div className="flex min-w-0 items-center gap-4">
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
          className="hidden h-8 w-56 items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0E1422] px-2.5 text-xs text-slate-400 transition-colors hover:border-white/20 hover:text-slate-200 sm:flex lg:w-64"
        >
          <span className="flex items-center gap-1.5 truncate">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span className="truncate">Search…</span>
          </span>
          <kbd className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
            Ctrl K
          </kbd>
        </button>

        <PWAInstallButton />
      </div>

      {/* Right: Quiet utility controls — no duplicate sidebar redirects */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={togglePrivacyBlur}
          title={privacyBlur ? 'Show salary figures' : 'Blur salary figures'}
          aria-label={privacyBlur ? 'Show salaries' : 'Blur salaries'}
          aria-pressed={privacyBlur}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
            privacyBlur
              ? 'border-[#36E0D0]/45 bg-[#36E0D0]/12 text-[#36E0D0]'
              : 'border-white/[0.08] bg-[#0E1422] text-slate-400 hover:text-white'
          }`}
        >
          {privacyBlur ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
            className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0E1422] text-slate-400 transition-colors hover:text-white"
          >
            <Bell className="h-3.5 w-3.5" />
            {unreadReplyCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[9px] font-bold text-[#060A14]">
                {unreadReplyCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="animate-panel-enter absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-white/10 bg-[#0E1422] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                <span className="text-xs font-semibold text-white">Notifications</span>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    openReplyInboxForApp(null);
                  }}
                  className="text-[11px] font-medium text-[#4DA3FF] hover:text-[#7EC0FF]"
                >
                  Open Replies ({unreadReplyCount})
                </button>
              </div>
              <div className="custom-scroll max-h-72 divide-y divide-white/[0.06] overflow-y-auto">
                {activityFeed.slice(0, 8).map((ev) => (
                  <div key={ev.id} className="px-4 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-medium text-slate-100">{ev.title}</p>
                      <span className="shrink-0 font-mono text-[10px] text-slate-500">{ev.timestamp}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{ev.detail}</p>
                  </div>
                ))}
                {activityFeed.length === 0 && (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">No recent activity.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Desktop / Mobile preview switch */}
        <div
          role="group"
          aria-label="Interface preview mode"
          className="flex shrink-0 items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#0E1422] p-0.5"
        >
          <button
            type="button"
            onClick={() => setShellPreview('desktop')}
            title="Desktop view"
            aria-label="Desktop view"
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
              shellPreview !== 'mobile' ? 'bg-white/[0.1] text-white' : 'text-slate-500 hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShellPreview('mobile')}
            title="Mobile preview"
            aria-label="Mobile preview"
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
              shellPreview === 'mobile' ? 'bg-white/[0.1] text-white' : 'text-slate-500 hover:text-white'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Profile avatar menu — strictly identity, legal, and Sign Out */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            aria-label="Account menu"
            title={user ? `${user.displayName} (${user.email})` : 'Account'}
            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-[#151D2F] text-[11px] font-semibold text-white transition-colors hover:border-white/35"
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
            <div className="animate-panel-enter absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-white/10 bg-[#0E1422] shadow-2xl">
              <div className="border-b border-white/[0.07] px-4 py-3">
                <p className="truncate text-xs font-semibold text-white">{user?.displayName ?? 'Candidate'}</p>
                <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {isCloudConnected
                    ? 'Google account · Cloud synced'
                    : isDemoMode
                      ? 'Demo sandbox (browser only)'
                      : 'Signed out'}
                </p>
                {!isCloudConnected && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void signInWithGoogle();
                    }}
                    className="mt-2.5 flex h-8 w-full items-center justify-center rounded-lg bg-white text-[11px] font-semibold text-slate-900 hover:bg-slate-100"
                  >
                    Continue with Google
                  </button>
                )}
              </div>

              <div className="p-1.5 text-xs">
                <div className="flex items-center gap-3 px-2.5 py-2 text-[11px] text-slate-500">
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
                    Data
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    void signOut();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-rose-300 hover:bg-rose-500/10"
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
