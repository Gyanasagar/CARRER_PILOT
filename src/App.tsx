import { useCallback, useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CareerProvider, useCareerStore } from './store/useCareerStore';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AmbientBackground } from './components/AmbientBackground';
import { DesktopShell } from './components/shells/DesktopShell';
import { MobileShell } from './components/shells/MobileShell';
import { PreFlightApplyDrawer } from './components/preflight/PreFlightApplyDrawer';
import { ManageHistoryModal } from './components/modals/ManageHistoryModal';
import { ResumeImportModal } from './components/modals/ResumeImportModal';
import { CareerMotionOverlay } from './components/common/CareerMotionOverlay';
import { HangingInboxDrawer } from './components/common/HangingInboxDrawer';
import { AuthScreen } from './components/auth/AuthScreen';
import { CommandPalette } from './components/chrome/CommandPalette';
import { OnboardingWizard } from './components/chrome/OnboardingWizard';
import { PublicPortfolioPage } from './components/my-career/PublicPortfolioPage';
import { PrivacyPolicyPage } from './components/legal/PrivacyPolicyPage';
import { TermsOfServicePage } from './components/legal/TermsOfServicePage';
import { DataDeletionPage } from './components/legal/DataDeletionPage';
import { useOnlineStatus } from './hooks/usePWAInstall';

function useAppRoute() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
    window.scrollTo({ top: 0 });
  }, []);

  return { pathname, navigate };
}

function AuthenticatedWorkspace({ onNavigatePath }: { onNavigatePath: (path: string) => void }) {
  const { shellPreview, reducedMotion, toast, dismissToast } = useCareerStore();
  const isOnline = useOnlineStatus();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [viewportMobile, setViewportMobile] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth <= 768 : false)
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const sync = () => setViewportMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Global Ctrl+K / Cmd+K command palette shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showMobile =
    shellPreview === 'mobile' || (shellPreview === 'auto' && viewportMobile);
  const previewFrame = shellPreview === 'mobile' && !viewportMobile;

  return (
    <div className="relative min-h-screen bg-[#070B14] text-[#F8FAFC]">
      <AmbientBackground reducedMotion={reducedMotion} />

      {showMobile ? (
        <MobileShell previewFrame={previewFrame} onNavigatePath={onNavigatePath} />
      ) : (
        <DesktopShell
          onOpenCommandPalette={() => setCmdOpen(true)}
          onNavigatePath={onNavigatePath}
        />
      )}

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigatePath={onNavigatePath}
      />
      <OnboardingWizard />
      <PreFlightApplyDrawer isMobileMode={showMobile} />
      <ManageHistoryModal />
      <ResumeImportModal />
      <CareerMotionOverlay />
      <HangingInboxDrawer />

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-400/35 bg-[#1C1917]/95 px-3.5 py-2 text-xs font-medium text-amber-200 shadow-xl backdrop-blur-md">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Offline mode — cached data active</span>
        </div>
      )}

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-panel-enter fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-white/15 bg-[#101827]/95 px-4 py-2.5 text-xs font-medium text-white shadow-2xl backdrop-blur-md"
        >
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                dismissToast();
              }}
              className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold text-[#4DA3FF] hover:bg-white/20"
            >
              {toast.undoLabel ?? 'Undo'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function AppRouter() {
  const { user, authReady } = useAuth();
  const { pathname, navigate } = useAppRoute();

  // PUBLIC UNAUTHENTICATED ROUTES — mounted BEFORE AuthGate
  if (pathname === '/privacy') {
    return (
      <div className="relative min-h-screen bg-[#070B14] text-[#F8FAFC]">
        <AmbientBackground reducedMotion={false} />
        <PrivacyPolicyPage onBack={() => navigate('/')} />
      </div>
    );
  }
  if (pathname === '/terms') {
    return (
      <div className="relative min-h-screen bg-[#070B14] text-[#F8FAFC]">
        <AmbientBackground reducedMotion={false} />
        <TermsOfServicePage onBack={() => navigate('/')} />
      </div>
    );
  }
  if (pathname === '/data-deletion') {
    return (
      <div className="relative min-h-screen bg-[#070B14] text-[#F8FAFC]">
        <AmbientBackground reducedMotion={false} />
        <DataDeletionPage onBack={() => navigate('/')} />
      </div>
    );
  }
  if (pathname.startsWith('/u/')) {
    const slug = decodeURIComponent(pathname.slice(3).split('/')[0] || '');
    if (slug) {
      return (
        <div className="relative min-h-screen bg-[#070B14] text-[#F8FAFC]">
          <AmbientBackground reducedMotion={false} />
          <PublicPortfolioPage slug={slug} onBackToApp={() => navigate('/')} />
        </div>
      );
    }
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070B14] text-xs text-slate-400">
        Loading CareerChoice OS…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative min-h-screen bg-[#070B14] text-[#F8FAFC]">
        <AmbientBackground reducedMotion={false} />
        <AuthScreen onNavigateLegal={(path) => navigate(path)} />
      </div>
    );
  }

  return (
    <CareerProvider>
      <AuthenticatedWorkspace onNavigatePath={navigate} />
    </CareerProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
