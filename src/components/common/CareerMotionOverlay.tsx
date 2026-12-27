import { useEffect, useMemo } from 'react';
import { Award, Building2, CheckCircle2, HeartHandshake, Send, X } from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';

const FIREWORK_BURSTS = [
  { x: '24%', y: '28%', colors: ['#55E6A5', '#36E0D0', '#FDE047'] },
  { x: '76%', y: '26%', colors: ['#4DA3FF', '#FDE047', '#F472B6'] },
  { x: '50%', y: '20%', colors: ['#55E6A5', '#FBBF24', '#9275FF'] },
];

const PARTICLE_ANGLES = Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2);

export function CareerMotionOverlay() {
  const { motionEvent, clearMotion, reducedMotion } = useCareerStore();

  useEffect(() => {
    if (!motionEvent) return;
    const duration =
      motionEvent.type === 'rocket'
        ? 2300
        : motionEvent.type === 'fireworks'
          ? 3400
          : 4000;
    const timer = window.setTimeout(() => clearMotion(), duration);
    return () => window.clearTimeout(timer);
  }, [motionEvent, clearMotion]);

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: `${6 + ((i * 37) % 88)}%`,
        delay: `${(i % 8) * 90}ms`,
        drift: `${((i % 2 === 0 ? 1 : -1) * (20 + (i % 5) * 14))}px`,
        color: ['#55E6A5', '#4DA3FF', '#FDE047', '#36E0D0', '#C084FC', '#FB7185'][i % 6],
        w: i % 3 === 0 ? 10 : 7,
        h: i % 3 === 0 ? 5 : 9,
      })),
    []
  );

  if (!motionEvent) return null;

  // Accessible calm banner for reduced-motion preference
  if (reducedMotion) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-6 z-[70] flex justify-center px-4">
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex max-w-md items-start gap-3 rounded-xl border border-white/15 bg-[#0E1422]/95 px-4 py-3 text-xs text-white shadow-2xl backdrop-blur-md"
        >
          {motionEvent.type === 'rocket' && <Send className="mt-0.5 h-4 w-4 shrink-0 text-[#4DA3FF]" />}
          {motionEvent.type === 'fireworks' && <Award className="mt-0.5 h-4 w-4 shrink-0 text-[#55E6A5]" />}
          {motionEvent.type === 'dustbin' && <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />}
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-white">
              {motionEvent.headline ??
                (motionEvent.type === 'rocket'
                  ? `Application sent to ${motionEvent.company}`
                  : motionEvent.type === 'fireworks'
                    ? `Offer accepted at ${motionEvent.company}!`
                    : `${motionEvent.company} moved to Closed`)}
            </p>
            {motionEvent.quote && (
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{motionEvent.quote}</p>
            )}
          </div>
          <button
            type="button"
            onClick={clearMotion}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // 1. ROCKET / PAPER AIRPLANE -> OFFICE BUILDING (Top-Right Corner)
  if (motionEvent.type === 'rocket') {
    return (
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
      >
        {/* Target Office Building in Top-Right */}
        <div className="animate-office-ping fixed right-6 top-6 flex items-center gap-3 rounded-2xl border border-[#4DA3FF]/45 bg-[#0C1426]/95 px-4 py-3 shadow-[0_18px_50px_rgba(77,163,255,0.28)] backdrop-blur-md">
          <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#4DA3FF]/25 to-[#36E0D0]/20 text-[#4DA3FF]">
            <Building2 className="h-6 w-6" />
            <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#55E6A5] text-[#060A14]">
              <CheckCircle2 className="h-3 w-3" />
            </span>
          </div>
          <div>
            <p className="font-display text-xs font-bold text-white">
              {motionEvent.headline ?? `Sent to ${motionEvent.company}!`}
            </p>
            <p className="text-[11px] text-slate-400">
              {motionEvent.role ?? 'Delivered to recruiter queue'}
            </p>
          </div>
        </div>

        {/* Flying Paper-Plane Resume */}
        <div className="fixed inset-0 flex items-center justify-center">
          <div className="animate-paper-plane flex items-center gap-2 rounded-xl border border-[#36E0D0]/50 bg-[#0E182E]/95 px-3 py-2 shadow-[0_0_40px_rgba(54,224,208,0.4)]">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <path
                d="M25.5 3.5L11 16.5M25.5 3.5L17.5 24.5L11 16.5M25.5 3.5L3.5 11.5L11 16.5"
                stroke="#36E0D0"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M25.5 3.5L11 16.5L17.5 24.5L25.5 3.5Z" fill="#4DA3FF" fillOpacity="0.35" />
            </svg>
            <span className="font-display text-xs font-semibold text-white">
              {motionEvent.company}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // 2. FIREWORKS CELEBRATION (Offer Accepted / You're Accepted!)
  if (motionEvent.type === 'fireworks') {
    return (
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
      >
        {/* Radial firework bursts */}
        {FIREWORK_BURSTS.map((burst, bi) => (
          <div
            key={bi}
            style={{ left: burst.x, top: burst.y }}
            className="absolute"
          >
            {PARTICLE_ANGLES.map((angle, pi) => {
              const dist = 70 + (pi % 3) * 32;
              const fx = Math.cos(angle) * dist;
              const fy = Math.sin(angle) * dist;
              const color = burst.colors[pi % burst.colors.length];
              return (
                <span
                  key={pi}
                  className="animate-fw-particle absolute h-2 w-2 rounded-full"
                  style={
                    {
                      backgroundColor: color,
                      boxShadow: `0 0 12px ${color}`,
                      animationDelay: `${bi * 220}ms`,
                      '--fw-x': `${fx}px`,
                      '--fw-y': `${fy}px`,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>
        ))}

        {/* Floating confetti ribbons */}
        {confettiPieces.map((piece) => (
          <span
            key={piece.id}
            className="animate-confetti-drop absolute top-0 rounded-[2px]"
            style={
              {
                left: piece.left,
                width: `${piece.w}px`,
                height: `${piece.h}px`,
                backgroundColor: piece.color,
                animationDelay: piece.delay,
                '--cf-x': piece.drift,
              } as React.CSSProperties
            }
          />
        ))}

        {/* Center celebratory Offer card */}
        <div className="fixed inset-x-0 top-20 flex justify-center px-4">
          <div className="animate-offer-pop pointer-events-auto relative max-w-md rounded-2xl border border-[#55E6A5]/45 bg-[#0C1722]/95 px-7 py-5 text-center shadow-[0_24px_70px_rgba(85,230,165,0.28)] backdrop-blur-md">
            <button
              type="button"
              onClick={clearMotion}
              aria-label="Close celebration"
              className="absolute right-3 top-3 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#55E6A5]/15 text-[#55E6A5]">
              <Award className="h-6 w-6" />
            </div>
            <p className="font-display text-lg font-bold tracking-tight text-white">
              {motionEvent.headline ?? `You're headed to ${motionEvent.company}!`}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {motionEvent.role
                ? `${motionEvent.role} · Added to your Career Journey Graph`
                : 'Offer accepted and synced to your Career Journey Graph.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3. DUSTBIN TOSS + ENCOURAGING QUOTE (Rejected / Declined)
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
    >
      {/* Crumpled card arcing into bottom-right dustbin */}
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="animate-card-toss w-36 rounded-lg border border-white/15 bg-[#1E293B] px-3 py-2 text-[10px] text-slate-300 shadow-lg">
          <p className="truncate font-semibold text-white">{motionEvent.company}</p>
          <p className="truncate text-slate-400">{motionEvent.role ?? 'Application'}</p>
        </div>
      </div>

      {/* Bottom-right Dustbin */}
      <div className="fixed bottom-6 right-6 flex flex-col items-end gap-2">
        <div className="animate-quote-rise pointer-events-auto max-w-xs rounded-xl border border-amber-300/25 bg-[#121826]/95 px-4 py-3 text-xs shadow-2xl backdrop-blur-md">
          <div className="flex items-start gap-2.5">
            <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-white">
                {motionEvent.headline ?? `Closed ${motionEvent.company}`}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                {motionEvent.quote ?? 'Every rejection is redirection — better doors are ahead.'}
              </p>
            </div>
            <button
              type="button"
              onClick={clearMotion}
              aria-label="Close message"
              className="text-slate-500 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/12 bg-[#0E1422]/95 shadow-xl">
          <svg width="26" height="28" viewBox="0 0 26 28" fill="none" aria-hidden="true">
            <g className="animate-bin-lid">
              <rect x="3" y="6" width="20" height="3" rx="1.5" fill="#94A3B8" />
              <rect x="9" y="3" width="8" height="3" rx="1.2" fill="#64748B" />
            </g>
            <path
              d="M6 10H20L18.6 24.2C18.5 25.2 17.6 26 16.6 26H9.4C8.4 26 7.5 25.2 7.4 24.2L6 10Z"
              fill="#1E293B"
              stroke="#94A3B8"
              strokeWidth="1.5"
            />
            <line x1="10.5" y1="13.5" x2="11" y2="22.5" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="15.5" y1="13.5" x2="15" y2="22.5" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}
