import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { CareerProvider, useCareerStore } from './store/useCareerStore';
import { AmbientBackground } from './components/AmbientBackground';
import { DesktopShell } from './components/shells/DesktopShell';
import { MobileShell } from './components/shells/MobileShell';
import { PreFlightApplyDrawer } from './components/preflight/PreFlightApplyDrawer';
import { ManageHistoryModal } from './components/modals/ManageHistoryModal';
import { ResumeImportModal } from './components/modals/ResumeImportModal';
import { useOnlineStatus } from './hooks/usePWAInstall';

function CareerAppContent() {
  const { shellPreview, reducedMotion, toast, dismissToast } = useCareerStore();
  const isOnline = useOnlineStatus();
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

  const showMobile =
    shellPreview === 'mobile' || (shellPreview === 'auto' && viewportMobile);
  const previewFrame = shellPreview === 'mobile' && !viewportMobile;

  return (
    <div className="relative min-h-screen bg-[#070B14] text-[#F8FAFC]">
      <AmbientBackground reducedMotion={reducedMotion} />

      {showMobile ? <MobileShell previewFrame={previewFrame} /> : <DesktopShell />}

      <PreFlightApplyDrawer isMobileMode={showMobile} />
      <ManageHistoryModal />
      <ResumeImportModal />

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

export default function App() {
  return (
    <CareerProvider>
      <CareerAppContent />
    </CareerProvider>
  );
}
