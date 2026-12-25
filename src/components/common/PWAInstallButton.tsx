import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOS, setShowIOS] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#36E0D0]/35 bg-[#36E0D0]/12 px-2.5 text-xs font-semibold text-[#36E0D0] transition-colors hover:bg-[#36E0D0]/22 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        {!compact && <span>Install App</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOS(true)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          {!compact && <span>Install</span>}
        </button>

        {showIOS && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070D]/80 p-4 backdrop-blur-sm"
            onClick={() => setShowIOS(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#0D1424] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">Install CareerChoice</h3>
                <button
                  type="button"
                  onClick={() => setShowIOS(false)}
                  aria-label="Close"
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOS(false)}
                className="mt-4 h-9 w-full rounded-lg bg-[#4DA3FF] text-xs font-semibold text-[#060A14]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
