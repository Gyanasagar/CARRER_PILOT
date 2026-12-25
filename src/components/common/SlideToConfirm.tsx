import React, { useRef, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';

interface SlideToConfirmProps {
  label?: string;
  confirmedLabel?: string;
  disabled?: boolean;
  onConfirm: () => void;
}

export function SlideToConfirm({
  label = 'Slide to One-Click Apply',
  confirmedLabel = 'Dispatching package…',
  disabled = false,
  onConfirm,
}: SlideToConfirmProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0); // 0..1
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const startXRef = useRef(0);
  const maxTravelRef = useRef(200);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || confirmed) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    maxTravelRef.current = Math.max(120, rect.width - 56);
    startXRef.current = e.clientX - progress * maxTravelRef.current;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || confirmed) return;
    const next = Math.max(0, Math.min(1, (e.clientX - startXRef.current) / maxTravelRef.current));
    setProgress(next);
  };

  const handlePointerUp = () => {
    if (!dragging || confirmed) return;
    setDragging(false);
    if (progress >= 0.78) {
      setProgress(1);
      setConfirmed(true);
      onConfirm();
    } else {
      setProgress(0);
    }
  };

  return (
    <div
      ref={trackRef}
      role="button"
      tabIndex={0}
      aria-label={label}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled && !confirmed) {
          e.preventDefault();
          setProgress(1);
          setConfirmed(true);
          onConfirm();
        }
      }}
      className={`relative flex h-13 w-full select-none items-center overflow-hidden rounded-2xl border p-1.5 transition-colors ${
        confirmed
          ? 'border-[#55E6A5]/50 bg-[#55E6A5]/15'
          : 'border-[#4DA3FF]/40 bg-[#0A1322]'
      } ${disabled ? 'opacity-50' : ''}`}
    >
      {/* Filled trail */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-[#4DA3FF]/25 via-[#36E0D0]/20 to-[#55E6A5]/30 transition-all"
        style={{
          width: `${Math.max(0, progress * 100)}%`,
          transitionDuration: dragging ? '0ms' : '220ms',
        }}
      />

      {/* Centered text */}
      <span
        className="pointer-events-none relative z-10 w-full text-center text-xs font-semibold tracking-wide text-slate-200 transition-opacity"
        style={{ opacity: confirmed ? 1 : Math.max(0.2, 1 - progress * 1.1) }}
      >
        {confirmed ? confirmedLabel : label}
      </span>

      {/* Thumb knob */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute left-1.5 top-1.5 z-20 flex h-10 w-10 touch-none items-center justify-center rounded-xl shadow-lg transition-transform"
        style={{
          backgroundColor: confirmed ? '#55E6A5' : '#4DA3FF',
          color: '#060A14',
          transform: `translateX(${progress * (trackRef.current ? Math.max(120, trackRef.current.clientWidth - 56) : 200)}px)`,
          transitionDuration: dragging ? '0ms' : '260ms',
          cursor: disabled ? 'not-allowed' : dragging ? 'grabbing' : 'grab',
        }}
      >
        {confirmed ? <Check className="h-4 w-4" strokeWidth={2.5} /> : <ChevronRight className="h-4 w-4" strokeWidth={2.5} />}
      </div>
    </div>
  );
}
