import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Layers,
  ListChecks,
  PenTool,
  Plus,
  Sparkles,
  Undo2,
} from 'lucide-react';
import {
  MODE_META,
  SPEED_CONFIG,
  type AnimationMode,
  type AnimationSpeed,
  type CareerMilestone,
  type CurrencyFormat,
  type EmploymentType,
} from './types/career';
import {
  DEFAULT_MILESTONES,
  SETTINGS_KEY,
  computeMilestoneMetrics,
  computeOverallStats,
  formatSalary,
  loadMilestones,
  saveMilestones,
} from './data/sampleJourney';
import { AmbientBackground } from './components/AmbientBackground';
import { CareerChart } from './components/CareerChart';
import { InfoPanel } from './components/InfoPanel';
import { MilestoneModal } from './components/MilestoneModal';
import { ManageListDrawer } from './components/ManageListDrawer';
import { AnimatedCounter } from './components/AnimatedCounter';

interface ToastState {
  message: string;
  undoMilestones?: CareerMilestone[];
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function loadSettings(): { currency: CurrencyFormat; mode: AnimationMode; speed: AnimationSpeed } {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { currency: 'INR_LPA', mode: 'combined', speed: 'normal' };
    const parsed = JSON.parse(raw);
    return {
      currency: parsed.currency === 'USD_K' ? 'USD_K' : 'INR_LPA',
      mode: ['draw', 'spotlight', 'focus', 'combined'].includes(parsed.mode) ? parsed.mode : 'combined',
      speed: ['slow', 'normal', 'fast'].includes(parsed.speed) ? parsed.speed : 'normal',
    };
  } catch {
    return { currency: 'INR_LPA', mode: 'combined', speed: 'normal' };
  }
}

export default function App() {
  const initialSettings = useMemo(() => loadSettings(), []);
  const [milestones, setMilestones] = useState<CareerMilestone[]>(() => loadMilestones());
  const [currency, setCurrency] = useState<CurrencyFormat>(initialSettings.currency);
  const [mode, setMode] = useState<AnimationMode>(initialSettings.mode);
  const [speed, setSpeed] = useState<AnimationSpeed>(initialSettings.speed);

  // Start on Microsoft (index 2) if default list has >= 3 milestones for an immediate compelling showcase
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    const loaded = loadMilestones();
    return loaded.length >= 3 ? 2 : 0;
  });

  // Playback / animation engine state
  const [isPlaying, setIsPlaying] = useState(false);
  const [drawProgress, setDrawProgress] = useState(1);
  const [markerProgress, setMarkerProgress] = useState(0.66);
  const [cameraTargetIndex, setCameraTargetIndex] = useState<number | null>(null);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);

  // Exact curve fractions reported from CareerChart geometry
  const nodeFractionsRef = useRef<number[]>([0, 0.33, 0.66, 1]);

  // Modals & drawers
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<CareerMilestone | null>(null);
  const [presetType, setPresetType] = useState<EmploymentType>('Full-time');
  const [managerOpen, setManagerOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Accessibility: prefers-reduced-motion
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Persist milestones & settings to localStorage
  useEffect(() => {
    saveMilestones(milestones);
  }, [milestones]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ currency, mode, speed }));
    } catch {
      // Ignore storage quota issues
    }
  }, [currency, mode, speed]);

  // Keep selectedIndex within bounds after deletions
  useEffect(() => {
    if (milestones.length === 0) {
      setSelectedIndex(0);
    } else if (selectedIndex >= milestones.length) {
      setSelectedIndex(milestones.length - 1);
    }
  }, [milestones.length, selectedIndex]);

  const metrics = useMemo(() => computeMilestoneMetrics(milestones), [milestones]);
  const overall = useMemo(() => computeOverallStats(milestones), [milestones]);

  const selectedMilestone = milestones[selectedIndex] ?? null;
  const selectedMetrics = metrics[selectedIndex] ?? null;

  const showToast = useCallback((message: string, undoMilestones?: CareerMilestone[]) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, undoMilestones });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, undoMilestones ? 5500 : 2800);
  }, []);

  // Receive exact spline fractions when chart geometry recalculates
  const handleMilestonesFractionReady = useCallback(
    (fractions: number[]) => {
      nodeFractionsRef.current = fractions;
      if (!isPlaying && fractions[selectedIndex] !== undefined) {
        setMarkerProgress(fractions[selectedIndex]);
      }
    },
    [isPlaying, selectedIndex]
  );

  // Stop playback helper
  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
  }, []);

  // Playback rAF animation loop supporting all 4 modes cleanly
  const animStateRef = useRef<{
    phase: 'draw' | 'travel' | 'hold';
    segStartIdx: number;
    phaseElapsed: number;
    drawElapsed: number;
    lastTs: number;
  }>({
    phase: 'travel',
    segStartIdx: 0,
    phaseElapsed: 0,
    drawElapsed: 0,
    lastTs: 0,
  });

  useEffect(() => {
    if (!isPlaying || milestones.length === 0) return;

    const cfg = SPEED_CONFIG[speed];
    const fractions = nodeFractionsRef.current;
    const lastIdx = milestones.length - 1;
    let rafId = 0;

    animStateRef.current.lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(80, now - animStateRef.current.lastTs);
      animStateRef.current.lastTs = now;
      const st = animStateRef.current;

      // Single milestone edge case
      if (milestones.length === 1) {
        setDrawProgress(1);
        setMarkerProgress(0);
        setSelectedIndex(0);
        setCameraTargetIndex(mode === 'focus' || mode === 'combined' ? 0 : null);
        setIsPlaying(false);
        return;
      }

      if (mode === 'draw') {
        st.drawElapsed += dt;
        const t = Math.min(1, st.drawElapsed / cfg.drawMs);
        const eased = reducedMotion ? 1 : easeInOutCubic(t);
        setDrawProgress(eased);
        setMarkerProgress(eased);

        // Reveal & highlight each milestone as the line passes it
        let activeIdx = 0;
        for (let i = 0; i < fractions.length; i++) {
          if (eased + 0.01 >= (fractions[i] ?? 0)) {
            activeIdx = i;
          }
        }
        setSelectedIndex(activeIdx);

        if (t >= 1) {
          setIsPlaying(false);
          return;
        }
      } else if (mode === 'spotlight') {
        setDrawProgress(1);
        if (st.phase === 'hold') {
          st.phaseElapsed += dt;
          if (st.phaseElapsed >= cfg.holdMs) {
            if (st.segStartIdx >= lastIdx) {
              setIsPlaying(false);
              return;
            }
            st.phase = 'travel';
            st.phaseElapsed = 0;
          }
        } else {
          st.phaseElapsed += dt;
          const t = Math.min(1, st.phaseElapsed / cfg.segmentMs);
          const eased = reducedMotion ? 1 : easeInOutCubic(t);
          const f0 = fractions[st.segStartIdx] ?? 0;
          const f1 = fractions[Math.min(lastIdx, st.segStartIdx + 1)] ?? 1;
          setMarkerProgress(f0 + (f1 - f0) * eased);

          if (t >= 1) {
            const nextIdx = Math.min(lastIdx, st.segStartIdx + 1);
            st.segStartIdx = nextIdx;
            setSelectedIndex(nextIdx);
            st.phase = 'hold';
            st.phaseElapsed = 0;
          }
        }
      } else if (mode === 'focus') {
        setDrawProgress(1);
        st.phaseElapsed += dt;
        if (st.phaseElapsed >= cfg.holdMs) {
          if (st.segStartIdx >= lastIdx) {
            setIsPlaying(false);
            return;
          }
          const nextIdx = st.segStartIdx + 1;
          st.segStartIdx = nextIdx;
          st.phaseElapsed = 0;
          setSelectedIndex(nextIdx);
          setMarkerProgress(fractions[nextIdx] ?? 0);
          setCameraTargetIndex(nextIdx);
        }
      } else {
        // MODE D — Combined Experience: progressive draw + moving marker + highlight + smooth camera focus
        if (st.phase === 'hold') {
          st.phaseElapsed += dt;
          if (st.phaseElapsed >= cfg.holdMs) {
            if (st.segStartIdx >= lastIdx) {
              // Finish by pulling smoothly back to reveal full trajectory
              setCameraTargetIndex(null);
              setIsPlaying(false);
              return;
            }
            st.phase = 'travel';
            st.phaseElapsed = 0;
            // Lead camera softly to next milestone as curve draws toward it
            setCameraTargetIndex(Math.min(lastIdx, st.segStartIdx + 1));
          }
        } else {
          st.phaseElapsed += dt;
          const t = Math.min(1, st.phaseElapsed / cfg.segmentMs);
          const eased = reducedMotion ? 1 : easeInOutCubic(t);
          const f0 = fractions[st.segStartIdx] ?? 0;
          const f1 = fractions[Math.min(lastIdx, st.segStartIdx + 1)] ?? 1;
          const curFrac = f0 + (f1 - f0) * eased;
          setDrawProgress(curFrac);
          setMarkerProgress(curFrac);

          if (t >= 1) {
            const nextIdx = Math.min(lastIdx, st.segStartIdx + 1);
            st.segStartIdx = nextIdx;
            setSelectedIndex(nextIdx);
            setCameraTargetIndex(nextIdx);
            st.phase = 'hold';
            st.phaseElapsed = 0;
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, mode, speed, milestones.length, reducedMotion]);

  // Start / Restart journey from beginning
  const startFreshJourney = useCallback(
    (targetMode: AnimationMode = mode) => {
      if (milestones.length === 0) return;
      const fractions = nodeFractionsRef.current;

      if (targetMode === 'draw') {
        setDrawProgress(0);
        setMarkerProgress(0);
        setSelectedIndex(0);
        setCameraTargetIndex(null);
        animStateRef.current = {
          phase: 'draw',
          segStartIdx: 0,
          phaseElapsed: 0,
          drawElapsed: 0,
          lastTs: performance.now(),
        };
      } else if (targetMode === 'spotlight') {
        setDrawProgress(1);
        setMarkerProgress(fractions[0] ?? 0);
        setSelectedIndex(0);
        setCameraTargetIndex(null);
        animStateRef.current = {
          phase: 'hold',
          segStartIdx: 0,
          phaseElapsed: 0,
          drawElapsed: 0,
          lastTs: performance.now(),
        };
      } else if (targetMode === 'focus') {
        setDrawProgress(1);
        setMarkerProgress(fractions[0] ?? 0);
        setSelectedIndex(0);
        setCameraTargetIndex(0);
        animStateRef.current = {
          phase: 'hold',
          segStartIdx: 0,
          phaseElapsed: 0,
          drawElapsed: 0,
          lastTs: performance.now(),
        };
      } else {
        // Combined
        setDrawProgress(0.02);
        setMarkerProgress(0);
        setSelectedIndex(0);
        setCameraTargetIndex(0);
        animStateRef.current = {
          phase: 'hold',
          segStartIdx: 0,
          phaseElapsed: SPEED_CONFIG[speed].holdMs * 0.45, // Brief pause at start before drawing forward
          drawElapsed: 0,
          lastTs: performance.now(),
        };
      }
      setIsPlaying(true);
    },
    [milestones.length, mode, speed]
  );

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    const atEnd =
      (mode === 'draw' && drawProgress >= 0.99) ||
      (mode !== 'draw' && selectedIndex >= milestones.length - 1);
    if (atEnd || drawProgress >= 0.99) {
      startFreshJourney(mode);
    } else {
      animStateRef.current.lastTs = performance.now();
      setIsPlaying(true);
    }
  }, [isPlaying, mode, drawProgress, selectedIndex, milestones.length, startFreshJourney]);

  const handleModeSelect = useCallback(
    (nextMode: AnimationMode) => {
      setMode(nextMode);
      setIsPlaying(false);
      setDrawProgress(1);
      const frac = nodeFractionsRef.current[selectedIndex] ?? 0;
      setMarkerProgress(frac);
      if (nextMode === 'focus' || nextMode === 'combined') {
        setCameraTargetIndex(selectedIndex);
      } else {
        setCameraTargetIndex(null);
      }
    },
    [selectedIndex]
  );

  const handleSelectMilestone = useCallback(
    (idx: number, fromUser = true) => {
      if (idx < 0 || idx >= milestones.length) return;
      if (fromUser) setIsPlaying(false);
      setSelectedIndex(idx);
      setDrawProgress(1);
      setMarkerProgress(nodeFractionsRef.current[idx] ?? 0);
      if (mode === 'focus' || mode === 'combined') {
        setCameraTargetIndex(idx);
      } else {
        setCameraTargetIndex(null);
      }
    },
    [milestones.length, mode]
  );

  const handlePrev = useCallback(() => {
    if (selectedIndex > 0) handleSelectMilestone(selectedIndex - 1, true);
  }, [selectedIndex, handleSelectMilestone]);

  const handleNext = useCallback(() => {
    if (selectedIndex < milestones.length - 1) handleSelectMilestone(selectedIndex + 1, true);
  }, [selectedIndex, milestones.length, handleSelectMilestone]);

  const handleResetCamera = useCallback(() => {
    setCameraTargetIndex(null);
    setCameraResetSignal((s) => s + 1);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (modalOpen || managerOpen) {
        if (e.key === 'Escape') {
          setModalOpen(false);
          setManagerOpen(false);
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === ' ') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetCamera();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, managerOpen, handlePrev, handleNext, handleTogglePlay, handleResetCamera]);

  // CRUD handlers
  const handleSaveMilestone = (saved: CareerMilestone, isNew: boolean) => {
    setMilestones((prev) => {
      let next: CareerMilestone[];
      if (isNew) {
        next = [...prev, saved];
        // Sort chronologically by startDate
        next.sort((a, b) => a.startDate.localeCompare(b.startDate));
      } else {
        next = prev.map((m) => (m.id === saved.id ? saved : m));
      }
      // If user marked this as current, unset other current flags for clarity
      if (saved.isCurrent) {
        next = next.map((m) =>
          m.id === saved.id ? m : { ...m, isCurrent: false, endDate: m.endDate || saved.startDate }
        );
      }
      const newIdx = next.findIndex((m) => m.id === saved.id);
      if (newIdx >= 0) {
        setSelectedIndex(newIdx);
        if (mode === 'focus' || mode === 'combined') setCameraTargetIndex(newIdx);
      }
      return next;
    });
    setDrawProgress(1);
    setModalOpen(false);
    setEditingMilestone(null);
    showToast(isNew ? `Added ${saved.company} to your journey` : `Updated ${saved.company}`);
  };

  const handleDeleteMilestone = (target: CareerMilestone) => {
    const snapshot = milestones;
    const next = milestones.filter((m) => m.id !== target.id);
    setMilestones(next);
    setIsPlaying(false);
    setDrawProgress(1);
    setCameraTargetIndex(null);
    showToast(`Removed ${target.company}`, snapshot);
  };

  const handleMoveMilestone = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= milestones.length) return;
    setMilestones((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setSelectedIndex(target);
    if (mode === 'focus' || mode === 'combined') setCameraTargetIndex(target);
  };

  const handleMarkCurrent = (id: string) => {
    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isCurrent: true, endDate: null } : { ...m, isCurrent: false }))
    );
    showToast('Updated current role');
  };

  const handleRestoreDefaults = () => {
    const snapshot = milestones;
    setMilestones(DEFAULT_MILESTONES);
    setSelectedIndex(2);
    setDrawProgress(1);
    setCameraTargetIndex(null);
    setManagerOpen(false);
    showToast('Restored illustrative sample journey', snapshot);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ currency, milestones }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'careerchoice-journey.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported career journey JSON');
  };

  const openAddModal = (type: EmploymentType = 'Full-time') => {
    stopPlayback();
    setEditingMilestone(null);
    setPresetType(type);
    setModalOpen(true);
    setManagerOpen(false);
  };

  const openEditModal = (m: CareerMilestone) => {
    stopPlayback();
    setEditingMilestone(m);
    setModalOpen(true);
    setManagerOpen(false);
  };

  const modeIcons: Record<AnimationMode, typeof PenTool> = {
    draw: PenTool,
    spotlight: Sparkles,
    focus: Camera,
    combined: Layers,
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#070B14] text-slate-100">
      <AmbientBackground reducedMotion={reducedMotion} />

      {/* Top Navigation Bar — Clean 3-Zone Contract */}
      <header className="relative z-20 border-b border-white/[0.06] bg-[#070B14]/75 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleResetCamera();
            }}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Career<span className="text-[#4DA3FF]">Choice</span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-400 md:flex">
            <a
              href="#journey-chart"
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Trajectory
            </a>
            <button
              type="button"
              onClick={() => setManagerOpen(true)}
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Milestones
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Export
            </button>
            <button
              type="button"
              onClick={() => setCurrency((c) => (c === 'INR_LPA' ? 'USD_K' : 'INR_LPA'))}
              className="font-mono text-xs transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              {currency === 'INR_LPA' ? 'INR · LPA' : 'USD · $K'}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setManagerOpen(true)}
              aria-label="Manage milestones"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.08] md:hidden whitespace-nowrap shrink-0"
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span>Manage</span>
            </button>
            <button
              type="button"
              onClick={() => openAddModal('Full-time')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-3.5 text-xs font-semibold text-[#060A14] transition-colors hover:bg-[#6CB5FF] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Company</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Interactive Workspace */}
      <main id="top" className="relative z-10 mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        {/* Hero Heading + Summary Metrics Row */}
        <section className="flex flex-col gap-5 pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-[0.04em] text-white sm:text-3xl lg:text-[2.15rem] lg:leading-tight [text-wrap:balance]">
              YOUR CAREER JOURNEY
            </h1>
            <p className="mt-1 text-sm text-slate-400 sm:text-base">
              Every opportunity moves you forward.
            </p>
          </div>

          {/* Unboxed KPI Strip with Tabular Numerals */}
          <dl className="flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-white/[0.06] pt-4 lg:border-t-0 lg:pt-0">
            <div>
              <dt className="text-[11px] font-medium text-slate-500">Total growth</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-lg font-bold text-[#55E6A5]">
                {overall.totalGrowthPct !== null ? (
                  <AnimatedCounter
                    value={overall.totalGrowthPct}
                    prefix={overall.totalGrowthPct >= 0 ? '+' : ''}
                    suffix="%"
                    reducedMotion={reducedMotion}
                  />
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div className="hidden h-8 w-px bg-white/[0.08] sm:block" aria-hidden="true" />
            <div>
              <dt className="text-[11px] font-medium text-slate-500">Current package</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-lg font-bold text-white">
                {overall.currentSalary !== null ? formatSalary(overall.currentSalary, currency) : '—'}
              </dd>
            </div>
            <div className="hidden h-8 w-px bg-white/[0.08] sm:block" aria-hidden="true" />
            <div>
              <dt className="text-[11px] font-medium text-slate-500">Experience</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-100">
                {overall.totalDurationLabel}
              </dd>
            </div>
            <div className="hidden h-8 w-px bg-white/[0.08] sm:block" aria-hidden="true" />
            <div>
              <dt className="text-[11px] font-medium text-slate-500">Companies</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-100">
                {overall.companyCount}
              </dd>
            </div>
          </dl>
        </section>

        {/* Motivational Quote + 4 Animation Mode Selector */}
        <section
          aria-label="Animation modes and journey quote"
          className="mb-4 flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-[#101827]/45 px-4 py-3 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between"
        >
          <p
            key={selectedMilestone?.id ?? 'default-quote'}
            className="animate-quote-fade text-sm italic text-slate-300 lg:max-w-xl"
          >
            &ldquo;
            {selectedMilestone?.quote ??
              'Your career is not a straight line. Every experience builds your next opportunity.'}
            &rdquo;
          </p>

          <div
            role="tablist"
            aria-label="Graph animation modes"
            className="custom-scroll flex items-center gap-1 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#070B14]/85 p-1 shrink-0"
          >
            {(['draw', 'spotlight', 'focus', 'combined'] as AnimationMode[]).map((mId) => {
              const meta = MODE_META[mId];
              const Icon = modeIcons[mId];
              const active = mode === mId;
              return (
                <button
                  key={mId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={meta.description}
                  onClick={() => handleModeSelect(mId)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#4DA3FF]/18 text-white ring-1 ring-[#4DA3FF]/45'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#4DA3FF]' : 'text-slate-500'}`} />
                  <span className="font-mono text-[10px] opacity-75">{meta.code}</span>
                  <span>{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Subtle active mode helper caption */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500">
          <span>
            <strong className="font-medium text-slate-300">
              Mode {MODE_META[mode].code} · {MODE_META[mode].label}:
            </strong>{' '}
            {MODE_META[mode].description}
          </span>
          <span className="hidden sm:inline">
            Drag to pan · Scroll to zoom · Arrow keys to step · Space to play
          </span>
        </div>

        {/* Core Dual-Panel Workspace: Chart (left) + Info Panel (right) */}
        <section
          id="journey-chart"
          className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_410px]"
        >
          <CareerChart
            milestones={milestones}
            metrics={metrics}
            selectedIndex={selectedIndex}
            mode={mode}
            speed={speed}
            currency={currency}
            isPlaying={isPlaying}
            drawProgress={drawProgress}
            markerProgress={markerProgress}
            cameraTargetIndex={cameraTargetIndex}
            cameraResetSignal={cameraResetSignal}
            reducedMotion={reducedMotion}
            onSelectMilestone={handleSelectMilestone}
            onTogglePlay={handleTogglePlay}
            onRestart={() => startFreshJourney(mode)}
            onSpeedChange={setSpeed}
            onPrev={handlePrev}
            onNext={handleNext}
            onResetCamera={handleResetCamera}
            onMilestonesFractionReady={handleMilestonesFractionReady}
          />

          <InfoPanel
            milestone={selectedMilestone}
            metrics={selectedMetrics}
            currency={currency}
            totalCount={milestones.length}
            reducedMotion={reducedMotion}
            onEdit={openEditModal}
            onDelete={handleDeleteMilestone}
            onAddNew={() => openAddModal('Full-time')}
          />
        </section>

        {/* Quiet Footer Note */}
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4 text-xs text-slate-500">
          <p>
            Sample milestones shown (StartLine Tech Labs, Apex Digital, Microsoft, Google) are
            illustrative records stored locally in your browser.
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setManagerOpen(true)}
              className="transition-colors hover:text-slate-300"
            >
              Manage milestones
            </button>
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="transition-colors hover:text-slate-300"
            >
              Restore sample data
            </button>
          </div>
        </footer>
      </main>

      {/* Add / Edit Milestone Modal */}
      <MilestoneModal
        open={modalOpen}
        editing={editingMilestone}
        presetType={presetType}
        currency={currency}
        onClose={() => {
          setModalOpen(false);
          setEditingMilestone(null);
        }}
        onSave={handleSaveMilestone}
      />

      {/* Manage Journey Drawer */}
      <ManageListDrawer
        open={managerOpen}
        milestones={milestones}
        selectedIndex={selectedIndex}
        currency={currency}
        onClose={() => setManagerOpen(false)}
        onSelect={(idx) => handleSelectMilestone(idx, true)}
        onMove={handleMoveMilestone}
        onMarkCurrent={handleMarkCurrent}
        onEdit={openEditModal}
        onDelete={handleDeleteMilestone}
        onAddPreset={(type) => openAddModal(type)}
        onCurrencyChange={(c) => {
          setCurrency(c);
          showToast(`Display updated to ${c === 'INR_LPA' ? '₹ LPA' : '$K USD'}`);
        }}
        onRestoreDefaults={handleRestoreDefaults}
        onExportJson={handleExportJson}
      />

      {/* Non-blocking Toast with optional Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-panel-enter fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-white/15 bg-[#101827]/95 px-4 py-2.5 text-xs font-medium text-white shadow-2xl backdrop-blur-md"
        >
          <span>{toast.message}</span>
          {toast.undoMilestones && (
            <button
              type="button"
              onClick={() => {
                setMilestones(toast.undoMilestones!);
                setToast(null);
              }}
              className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold text-[#4DA3FF] hover:bg-white/20"
            >
              <Undo2 className="h-3 w-3" />
              <span>Undo</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
