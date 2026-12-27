import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SPEED_CONFIG, type AnimationSpeed } from '../../types/career';
import { useCareerStore } from '../../store/useCareerStore';
import { formatMonthYear, formatSalary } from '../../data/sampleData';

interface Point {
  x: number;
  y: number;
}

interface CubicSeg {
  p0: Point;
  c1: Point;
  c2: Point;
  p1: Point;
}

interface SamplePoint {
  x: number;
  y: number;
  len: number;
  fraction: number;
  val: number;
}

const WORLD_W = 980;
const WORLD_H = 420;
const PAD_L = 68;
const PAD_R = 76;
const PAD_T = 62;
const PAD_B = 64;
const PLOT_W = WORLD_W - PAD_L - PAD_R;
const PLOT_H = WORLD_H - PAD_T - PAD_B;

function evalCubic(seg: CubicSeg, t: number): Point {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * seg.p0.x + 3 * mt2 * t * seg.c1.x + 3 * mt * t2 * seg.c2.x + t2 * t * seg.p1.x,
    y: mt2 * mt * seg.p0.y + 3 * mt2 * t * seg.c1.y + 3 * mt * t2 * seg.c2.y + t2 * t * seg.p1.y,
  };
}

function buildMonotoneSpline(pts: Point[]): { d: string; segments: CubicSeg[] } {
  const n = pts.length;
  if (n === 0) return { d: '', segments: [] };
  if (n === 1) return { d: `M ${pts[0].x} ${pts[0].y}`, segments: [] };

  const dx: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dxi = pts[i + 1].x - pts[i].x;
    const dyi = pts[i + 1].y - pts[i].y;
    dx.push(dxi);
    slopes.push(dxi === 0 ? 0 : dyi / dxi);
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = slopes[0];
  m[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    m[i] = slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(slopes[i]) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / slopes[i];
      const b = m[i + 1] / slopes[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * slopes[i];
        m[i + 1] = t * b * slopes[i];
      }
    }
  }

  const segments: CubicSeg[] = [];
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const c1 = { x: pts[i].x + h, y: pts[i].y + m[i] * h };
    const c2 = { x: pts[i + 1].x - h, y: pts[i + 1].y - m[i + 1] * h };
    segments.push({ p0: pts[i], c1, c2, p1: pts[i + 1] });
    d += ` C ${c1.x.toFixed(2)} ${c1.y.toFixed(2)}, ${c2.x.toFixed(2)} ${c2.y.toFixed(2)}, ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(2)}`;
  }
  return { d, segments };
}

function niceCeil(maxVal: number): { max: number; step: number } {
  if (maxVal <= 15) return { max: 20, step: 5 };
  if (maxVal <= 35) return { max: 40, step: 10 };
  if (maxVal <= 58) return { max: 60, step: 15 };
  if (maxVal <= 76) return { max: 80, step: 20 };
  if (maxVal <= 95) return { max: 100, step: 25 };
  const mag = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const niceMax = Math.ceil((maxVal * 1.15) / mag) * mag;
  return { max: niceMax, step: niceMax / 4 };
}

interface CareerJourneyGraphProps {
  compact?: boolean;
  onMilestoneTap?: (index: number) => void;
}

export function CareerJourneyGraph({
  compact = false,
  onMilestoneTap,
}: CareerJourneyGraphProps) {
  const {
    milestones,
    metrics,
    projectedFutureJobs,
    currency,
    speed,
    setSpeed,
    reducedMotion,
    selectedMilestoneIndex,
    setSelectedMilestoneIndex,
    openPreflightForJob,
    liveSignalText,
    applications,
  } = useCareerStore();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const measurePathRef = useRef<SVGPathElement | null>(null);
  const [svgPathLength, setSvgPathLength] = useState(1000);

  // Single signature playback state:
  // Idle (default): drawProgress = 1, futureProgress = 1, full-scale view
  // Playing: resets to Dot 1, animates uphill dot-by-dot, pans camera smoothly, then illuminates dashed Next Jump nodes
  const [isPlaying, setIsPlaying] = useState(false);
  const [drawProgress, setDrawProgress] = useState(1);
  const [markerProgress, setMarkerProgress] = useState(1);
  const [futureReveal, setFutureReveal] = useState(1); // 0..1 dashed branch illumination
  const [hoveredPastIdx, setHoveredPastIdx] = useState<number | null>(null);
  const [hoveredJobId, setHoveredJobId] = useState<string | null>(null);
  const [hoverSample, setHoverSample] = useState<{ x: number; y: number; val: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Camera state
  const targetCamRef = useRef({ x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 });
  const currentCamRef = useRef({ x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 });
  const [camView, setCamView] = useState({ x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 });
  const dragRef = useRef<{
    id: number;
    cx: number;
    cy: number;
    camX: number;
    camY: number;
  } | null>(null);

  // Build coordinates for solid past history (left 62% of plot) + dashed future projections (right 38%)
  const geometry = useMemo(() => {
    const resolvedSalaries: number[] = [];
    let lastKnown = 0;
    const firstValid = milestones.find((m) => m.salary !== null && m.salary > 0)?.salary ?? 10;
    for (let i = 0; i < milestones.length; i++) {
      const m = milestones[i];
      if (m.employmentType !== 'Employment Break' && m.salary !== null && m.salary >= 0) {
        lastKnown = m.salary;
        resolvedSalaries.push(m.salary);
      } else if (i === 0) {
        lastKnown = firstValid * 0.4;
        resolvedSalaries.push(lastKnown);
      } else {
        resolvedSalaries.push(lastKnown);
      }
    }

    const futureMidpoints = projectedFutureJobs.map(({ job }) => (job.salaryMin + job.salaryMax) / 2);
    const maxVal = Math.max(20, ...resolvedSalaries, ...futureMidpoints);
    const { max: yMax, step: yStep } = niceCeil(maxVal * 1.1);
    const yTicks: number[] = [];
    for (let v = 0; v <= yMax + 0.001; v += yStep) yTicks.push(Math.round(v * 10) / 10);

    const hasFuture = projectedFutureJobs.length > 0;
    const historyWidth = hasFuture ? PLOT_W * 0.62 : PLOT_W;
    const mCount = milestones.length;

    const historyPts: Point[] = milestones.map((_, i) => {
      const x = mCount === 1 ? PAD_L + historyWidth * 0.5 : PAD_L + (i / (mCount - 1)) * historyWidth;
      const y = PAD_T + PLOT_H - (resolvedSalaries[i] / yMax) * PLOT_H;
      return { x, y };
    });

    const { d: linePath, segments } = buildMonotoneSpline(historyPts);
    const baseLineY = PAD_T + PLOT_H;
    const areaPath =
      historyPts.length >= 2
        ? `${linePath} L ${historyPts[historyPts.length - 1].x.toFixed(2)} ${baseLineY.toFixed(2)} L ${historyPts[0].x.toFixed(2)} ${baseLineY.toFixed(2)} Z`
        : '';

    // Arc-length sampling for precise uphill dot-to-dot travel
    const samples: SamplePoint[] = [];
    const nodeFractions: number[] = new Array(historyPts.length).fill(0);
    let cumulative = 0;

    if (segments.length > 0) {
      const steps = 60;
      let prev = evalCubic(segments[0], 0);
      samples.push({ x: prev.x, y: prev.y, len: 0, fraction: 0, val: resolvedSalaries[0] });
      for (let s = 0; s < segments.length; s++) {
        for (let k = 1; k <= steps; k++) {
          const p = evalCubic(segments[s], k / steps);
          cumulative += Math.hypot(p.x - prev.x, p.y - prev.y);
          samples.push({
            x: p.x,
            y: p.y,
            len: cumulative,
            fraction: 0,
            val: Math.max(0, yMax * (1 - (p.y - PAD_T) / PLOT_H)),
          });
          prev = p;
        }
        nodeFractions[s + 1] = cumulative;
      }
      const total = Math.max(1, cumulative);
      samples.forEach((sm) => (sm.fraction = sm.len / total));
      for (let i = 0; i < nodeFractions.length; i++) nodeFractions[i] /= total;
    } else if (historyPts.length === 1) {
      samples.push({ x: historyPts[0].x, y: historyPts[0].y, len: 0, fraction: 0, val: resolvedSalaries[0] });
    }

    // Build dashed "Next Jump" future job nodes fanning cleanly forward & upward from current company
    const anchor = historyPts[historyPts.length - 1] ?? { x: PAD_L + historyWidth, y: PAD_T + PLOT_H * 0.45 };
    const fCount = projectedFutureJobs.length;
    const futureNodes = projectedFutureJobs.map((scored, i) => {
      const midSal = (scored.job.salaryMin + scored.job.salaryMax) / 2;
      // Stagger X cleanly across right zone so labels never collide
      const spreadX = hasFuture
        ? PAD_L + historyWidth + (PLOT_W - historyWidth) * (fCount === 1 ? 0.65 : 0.34 + (i / (fCount - 1)) * 0.62)
        : anchor.x;
      // Base Y from salary, plus gentle fan separation so closely priced jobs remain ultra-legible
      const rawY = PAD_T + PLOT_H - (midSal / yMax) * PLOT_H;
      const fanAdjust = fCount > 1 ? (i - (fCount - 1) / 2) * 26 : 0;
      const y = Math.max(PAD_T + 18, Math.min(PAD_T + PLOT_H - 54, rawY + fanAdjust * 0.45));

      const cx1 = anchor.x + (spreadX - anchor.x) * 0.48;
      const cy1 = anchor.y;
      const cx2 = anchor.x + (spreadX - anchor.x) * 0.56;
      const cy2 = y;
      const branchPath = `M ${anchor.x.toFixed(1)} ${anchor.y.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${spreadX.toFixed(1)} ${y.toFixed(1)}`;
      return {
        scored,
        x: spreadX,
        y,
        branchPath,
        midSal,
      };
    });

    return {
      historyPts,
      futureNodes,
      anchor,
      linePath,
      areaPath,
      samples,
      nodeFractions,
      totalLength: Math.max(1, cumulative),
      yMax,
      yTicks,
      baseLineY,
      splitX: anchor.x,
    };
  }, [milestones, projectedFutureJobs]);

  useLayoutEffect(() => {
    if (measurePathRef.current && geometry.linePath) {
      try {
        const len = measurePathRef.current.getTotalLength();
        if (len > 0 && Number.isFinite(len)) {
          setSvgPathLength(len);
          return;
        }
      } catch {
        // Fallback
      }
    }
    setSvgPathLength(geometry.totalLength);
  }, [geometry.linePath, geometry.totalLength]);

  const sampleAtFraction = useCallback(
    (frac: number): SamplePoint => {
      const { samples } = geometry;
      if (samples.length === 0) return { x: WORLD_W / 2, y: WORLD_H / 2, len: 0, fraction: 0, val: 0 };
      const c = Math.max(0, Math.min(1, frac));
      let lo = 0;
      let hi = samples.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (samples[mid].fraction < c) lo = mid + 1;
        else hi = mid;
      }
      if (lo === 0) return samples[0];
      const a = samples[lo - 1];
      const b = samples[lo];
      const span = b.fraction - a.fraction;
      const t = span > 1e-6 ? (c - a.fraction) / span : 0;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        len: a.len + (b.len - a.len) * t,
        fraction: c,
        val: a.val + (b.val - a.val) * t,
      };
    },
    [geometry]
  );

  // Camera clamp & smooth rAF loop
  const clampCamera = useCallback((cx: number, cy: number, zoom: number) => {
    const z = Math.max(0.95, Math.min(2.4, zoom));
    const halfW = WORLD_W / (2 * z);
    const halfH = WORLD_H / (2 * z);
    const marginX = z <= 1.03 ? 0 : 90;
    const marginY = z <= 1.03 ? 0 : 60;
    const minX = Math.min(WORLD_W / 2, halfW - marginX);
    const maxX = Math.max(WORLD_W / 2, WORLD_W - halfW + marginX);
    const minY = Math.min(WORLD_H / 2, halfH - marginY);
    const maxY = Math.max(WORLD_H / 2, WORLD_H - halfH + marginY);
    return {
      x: Math.max(minX, Math.min(maxX, cx)),
      y: Math.max(minY, Math.min(maxY, cy)),
      zoom: z,
    };
  }, []);

  const resetCamera = useCallback(() => {
    targetCamRef.current = { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 };
  }, []);

  const focusOnHistoryNode = useCallback(
    (idx: number, zoom = 1.42) => {
      const pt = geometry.historyPts[idx];
      if (!pt) return;
      targetCamRef.current = clampCamera(pt.x + 28, pt.y - 6, compact ? 1.25 : zoom);
    },
    [geometry.historyPts, clampCamera, compact]
  );

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const cur = currentCamRef.current;
      const tgt = targetCamRef.current;
      const dx = tgt.x - cur.x;
      const dy = tgt.y - cur.y;
      const dz = tgt.zoom - cur.zoom;
      if (reducedMotion) {
        if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1 || Math.abs(dz) > 0.001) {
          currentCamRef.current = { ...tgt };
          setCamView({ ...tgt });
        }
      } else if (Math.abs(dx) > 0.08 || Math.abs(dy) > 0.08 || Math.abs(dz) > 0.001) {
        const k = 1 - Math.exp(-dt * 6.5);
        const next = { x: cur.x + dx * k, y: cur.y + dy * k, zoom: cur.zoom + dz * k };
        currentCamRef.current = next;
        setCamView(next);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  // Point-to-point uphill Play Journey engine
  const playRef = useRef<{
    phase: 'hold' | 'climb' | 'future';
    idx: number;
    elapsed: number;
    lastTs: number;
  }>({ phase: 'hold', idx: 0, elapsed: 0, lastTs: 0 });

  const startPlayback = useCallback(() => {
    if (milestones.length === 0) return;
    setSelectedMilestoneIndex(0);
    setDrawProgress(0);
    setMarkerProgress(0);
    setFutureReveal(0);
    focusOnHistoryNode(0, 1.38);
    playRef.current = {
      phase: 'hold',
      idx: 0,
      elapsed: SPEED_CONFIG[speed].holdMs * 0.45,
      lastTs: performance.now(),
    };
    setIsPlaying(true);
  }, [milestones.length, setSelectedMilestoneIndex, focusOnHistoryNode, speed]);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      startPlayback();
    }
  }, [isPlaying, startPlayback]);

  useEffect(() => {
    if (!isPlaying || milestones.length === 0) return;
    const cfg = SPEED_CONFIG[speed];
    const lastIdx = milestones.length - 1;
    const fractions = geometry.nodeFractions;
    let rafId = 0;

    playRef.current.lastTs = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(80, now - playRef.current.lastTs);
      playRef.current.lastTs = now;
      const st = playRef.current;
      st.elapsed += dt;

      if (st.phase === 'hold') {
        if (st.elapsed >= cfg.holdMs) {
          if (st.idx >= lastIdx) {
            // Reached current company -> illuminate dashed Next Jump projections & zoom out cleanly
            st.phase = 'future';
            st.elapsed = 0;
            resetCamera();
          } else {
            st.phase = 'climb';
            st.elapsed = 0;
            focusOnHistoryNode(st.idx + 1, 1.38);
          }
        }
      } else if (st.phase === 'climb') {
        const rawT = Math.min(1, st.elapsed / cfg.segmentMs);
        const eased = reducedMotion
          ? 1
          : rawT < 0.5
            ? 4 * rawT * rawT * rawT
            : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
        const f0 = fractions[st.idx] ?? 0;
        const f1 = fractions[Math.min(lastIdx, st.idx + 1)] ?? 1;
        const frac = f0 + (f1 - f0) * eased;
        setDrawProgress(frac);
        setMarkerProgress(frac);

        if (rawT >= 1) {
          st.idx = Math.min(lastIdx, st.idx + 1);
          setSelectedMilestoneIndex(st.idx);
          st.phase = 'hold';
          st.elapsed = 0;
        }
      } else {
        // Future dashed branches illumination
        const t = Math.min(1, st.elapsed / (cfg.segmentMs * 0.95));
        setFutureReveal(reducedMotion ? 1 : 1 - Math.pow(1 - t, 3));
        if (t >= 1) {
          setIsPlaying(false);
          return;
        }
      }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, milestones.length, speed, geometry.nodeFractions, reducedMotion, focusOnHistoryNode, resetCamera, setSelectedMilestoneIndex]);

  // Keyboard shortcuts for journey navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return;
      if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        resetCamera();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, resetCamera]);

  const clientToWorld = useCallback((clientX: number, clientY: number): Point | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const cam = currentCamRef.current;
    const vw = WORLD_W / cam.zoom;
    const vh = WORLD_H / cam.zoom;
    const vx = cam.x - vw / 2;
    const vy = cam.y - vh / 2;
    const scale = Math.min(rect.width / vw, rect.height / vh);
    const ox = (rect.width - vw * scale) / 2;
    const oy = (rect.height - vh * scale) / 2;
    return { x: vx + (clientX - rect.left - ox) / scale, y: vy + (clientY - rect.top - oy) / scale };
  }, []);

  // Native non-passive scroll-to-zoom (no console warnings)
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || compact) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      const prevZ = targetCamRef.current.zoom;
      const nextZ = Math.max(0.95, Math.min(2.4, prevZ * factor));
      if (Math.abs(nextZ - prevZ) < 0.001) return;
      const anchor = clientToWorld(e.clientX, e.clientY);
      if (anchor) {
        const ratio = 1 - prevZ / nextZ;
        targetCamRef.current = clampCamera(
          targetCamRef.current.x + (anchor.x - targetCamRef.current.x) * ratio,
          targetCamRef.current.y + (anchor.y - targetCamRef.current.y) * ratio,
          nextZ
        );
      }
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [clientToWorld, clampCamera, compact]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || (e.target as Element).closest('[data-graph-node="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: e.pointerId,
      cx: e.clientX,
      cy: e.clientY,
      camX: targetCamRef.current.x,
      camY: targetCamRef.current.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current && dragRef.current.id === e.pointerId) {
      const rect = svgRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0) {
        const vw = WORLD_W / targetCamRef.current.zoom;
        const vh = WORLD_H / targetCamRef.current.zoom;
        const scale = Math.min(rect.width / vw, rect.height / vh);
        targetCamRef.current = clampCamera(
          dragRef.current.camX - (e.clientX - dragRef.current.cx) / scale,
          dragRef.current.camY - (e.clientY - dragRef.current.cy) / scale,
          targetCamRef.current.zoom
        );
      }
      return;
    }

    if (!compact) {
      const wp = clientToWorld(e.clientX, e.clientY);
      if (wp && wp.x >= PAD_L && wp.x <= geometry.splitX && geometry.samples.length > 1) {
        let best = geometry.samples[0];
        let minD = Math.abs(best.x - wp.x);
        for (const sm of geometry.samples) {
          const d = Math.abs(sm.x - wp.x);
          if (d < minD) {
            minD = d;
            best = sm;
          }
        }
        setHoverSample({ x: best.x, y: best.y, val: best.val });
      } else {
        setHoverSample(null);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current && dragRef.current.id === e.pointerId) {
      dragRef.current = null;
      setIsDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  const handleSelectPast = (idx: number) => {
    setIsPlaying(false);
    setDrawProgress(1);
    setFutureReveal(1);
    setMarkerProgress(geometry.nodeFractions[idx] ?? 0);
    setSelectedMilestoneIndex(idx);
    onMilestoneTap?.(idx);
  };

  const vw = WORLD_W / camView.zoom;
  const vh = WORLD_H / camView.zoom;
  const viewBoxStr = `${(camView.x - vw / 2).toFixed(2)} ${(camView.y - vh / 2).toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`;
  const headSample = sampleAtFraction(drawProgress);
  const activeMarker = sampleAtFraction(isPlaying ? markerProgress : geometry.nodeFractions[selectedMilestoneIndex] ?? 1);
  const areaClipW = Math.max(0, Math.min(WORLD_W, headSample.x + 1));
  const appliedJobIds = new Set(applications.map((a) => a.jobId));

  return (
    <div className="flex flex-col gap-3">
      {/* Live Career Signals Banner (replaces static quotes) */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#101827]/60 px-3.5 py-2.5 backdrop-blur-md">
        <p className="truncate text-xs font-medium text-slate-200 sm:text-[13px]">
          <span className="font-mono text-[#36E0D0]">Live Signals</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-slate-300">{liveSignalText}</span>
        </p>
      </div>

      {/* Main Chart Glass Container */}
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/72 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)]"
      >
        {/* Top legend & zoom controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-0.5 w-4 rounded-full bg-gradient-to-r from-[#36E0D0] to-[#9275FF]" />
              <span>Verified path</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-0 w-4 border-t-2 border-dashed border-[#9275FF]" />
              <span>Next Jump matches</span>
            </span>
          </div>

          {!compact && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  targetCamRef.current = clampCamera(
                    targetCamRef.current.x,
                    targetCamRef.current.y,
                    targetCamRef.current.zoom * 0.8
                  );
                }}
                aria-label="Zoom out"
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  targetCamRef.current = clampCamera(
                    targetCamRef.current.x,
                    targetCamRef.current.y,
                    targetCamRef.current.zoom * 1.25
                  );
                }}
                aria-label="Zoom in"
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={resetCamera}
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white whitespace-nowrap"
              >
                <Maximize2 className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>
          )}
        </div>

        {/* SVG Viewport */}
        <div
          className={
            compact
              ? 'relative h-[250px] w-full overflow-hidden'
              : 'relative h-[340px] w-full sm:h-[385px] lg:h-[420px]'
          }
        >
          <svg
            ref={svgRef}
            viewBox={viewBoxStr}
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => setHoverSample(null)}
            onDoubleClick={resetCamera}
            role="img"
            aria-label="Interactive uphill career journey chart with dashed next jump matched job projections"
            className={`h-full w-full select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <defs>
              <linearGradient id="ccPastLine" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#36E0D0" />
                <stop offset="40%" stopColor="#4DA3FF" />
                <stop offset="78%" stopColor="#55E6A5" />
                <stop offset="100%" stopColor="#9275FF" />
              </linearGradient>
              <linearGradient id="ccPastArea" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#4DA3FF" stopOpacity="0.22" />
                <stop offset="55%" stopColor="#36E0D0" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#070B14" stopOpacity="0" />
              </linearGradient>
              <filter id="ccGlowLine" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <clipPath id="ccPastAreaClip">
                <rect x={0} y={0} width={areaClipW} height={WORLD_H} />
              </clipPath>
            </defs>

            {/* Gridlines & Y-Axis */}
            <g aria-hidden="true">
              {geometry.yTicks.map((tick) => {
                const y = PAD_T + PLOT_H - (tick / geometry.yMax) * PLOT_H;
                return (
                  <g key={tick}>
                    <line
                      x1={PAD_L - 8}
                      x2={WORLD_W - PAD_R + 12}
                      y1={y}
                      y2={y}
                      stroke={tick === 0 ? 'rgba(148,163,184,0.22)' : 'rgba(148,163,184,0.075)'}
                      strokeDasharray={tick === 0 ? undefined : '3 5'}
                    />
                    <text
                      x={PAD_L - 14}
                      y={y + 4}
                      textAnchor="end"
                      fill="#64748B"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {formatSalary(tick, currency, true)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical present-day divider separating Verified Past from Next Jump projections */}
              {geometry.futureNodes.length > 0 && (
                <g>
                  <line
                    x1={geometry.splitX}
                    x2={geometry.splitX}
                    y1={PAD_T - 20}
                    y2={geometry.baseLineY}
                    stroke="rgba(146,117,255,0.22)"
                    strokeWidth="1"
                    strokeDasharray="4 6"
                  />
                  <text
                    x={geometry.splitX + 8}
                    y={PAD_T - 18}
                    fill="#9275FF"
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    PROJECTED NEXT JUMPS →
                  </text>
                </g>
              )}
            </g>

            {/* Ghost base path during uphill playback */}
            {geometry.linePath && drawProgress < 0.999 && (
              <path
                d={geometry.linePath}
                fill="none"
                stroke="rgba(148,163,184,0.12)"
                strokeWidth="1.6"
                strokeDasharray="4 6"
              />
            )}

            {/* Hidden length measurement path */}
            {geometry.linePath && (
              <path ref={measurePathRef} d={geometry.linePath} fill="none" stroke="none" pointerEvents="none" />
            )}

            {/* Area fill under verified history */}
            {geometry.areaPath && (
              <path d={geometry.areaPath} fill="url(#ccPastArea)" clipPath="url(#ccPastAreaClip)" />
            )}

            {/* Glowing halo & crisp solid uphill path */}
            {geometry.linePath && (
              <>
                <path
                  d={geometry.linePath}
                  fill="none"
                  stroke="url(#ccPastLine)"
                  strokeWidth="6.5"
                  strokeOpacity="0.22"
                  strokeLinecap="round"
                  strokeDasharray={svgPathLength}
                  strokeDashoffset={svgPathLength * (1 - drawProgress)}
                  filter="url(#ccGlowLine)"
                />
                <path
                  d={geometry.linePath}
                  fill="none"
                  stroke="url(#ccPastLine)"
                  strokeWidth="2.9"
                  strokeLinecap="round"
                  strokeDasharray={svgPathLength}
                  strokeDashoffset={svgPathLength * (1 - drawProgress)}
                />
              </>
            )}

            {/* Dashed Future Trajectory Branches to Live Matched Jobs */}
            {geometry.futureNodes.map((fn) => {
              const isJobHover = hoveredJobId === fn.scored.job.id;
              return (
                <path
                  key={`branch-${fn.scored.job.id}`}
                  d={fn.branchPath}
                  fill="none"
                  stroke={fn.scored.job.accentColor}
                  strokeWidth={isJobHover ? 2.4 : 1.7}
                  strokeOpacity={futureReveal * (isJobHover ? 0.95 : 0.62)}
                  strokeDasharray="6 6"
                  style={{ transition: reducedMotion ? 'none' : 'stroke-opacity 300ms ease, stroke-width 200ms ease' }}
                />
              );
            })}

            {/* Hover Crosshair on Verified Path */}
            {hoverSample && !isDragging && !compact && (
              <g pointerEvents="none" aria-hidden="true">
                <line
                  x1={hoverSample.x}
                  x2={hoverSample.x}
                  y1={PAD_T - 12}
                  y2={geometry.baseLineY}
                  stroke="rgba(54,224,208,0.28)"
                  strokeDasharray="3 4"
                />
                <circle cx={hoverSample.x} cy={hoverSample.y} r="4" fill="#36E0D0" />
                <g
                  transform={`translate(${Math.min(
                    WORLD_W - PAD_R - 110,
                    hoverSample.x + 12
                  )}, ${Math.max(PAD_T - 8, hoverSample.y - 32)})`}
                >
                  <rect width="102" height="24" rx="6" fill="#0B1120" fillOpacity="0.94" stroke="rgba(54,224,208,0.38)" />
                  <text x="10" y="15.5" fill="#F1F5F9" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    {formatSalary(Number(hoverSample.val.toFixed(1)), currency)}
                  </text>
                </g>
              </g>
            )}

            {/* Moving Spotlight Beacon */}
            {isPlaying && milestones.length > 0 && (
              <g transform={`translate(${activeMarker.x.toFixed(2)}, ${activeMarker.y.toFixed(2)})`} pointerEvents="none">
                <circle r="18" fill="#36E0D0" fillOpacity="0.18" filter="url(#ccGlowLine)" />
                <circle r="9.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.3" />
                <circle r="4.2" fill="#FFFFFF" />
              </g>
            )}

            {/* Verified Past & Current Milestone Nodes */}
            {geometry.historyPts.map((pt, idx) => {
              const m = milestones[idx];
              const met = metrics[idx];
              const nodeFrac = geometry.nodeFractions[idx] ?? 0;
              const revealed = drawProgress + 0.02 >= nodeFrac || idx === 0;
              const isSel = idx === selectedMilestoneIndex;
              const isHov = idx === hoveredPastIdx;
              const dimmed = isPlaying && !isSel;
              const placeBelow = pt.y < PAD_T + 44;
              const ly = placeBelow ? 28 : -22;

              return (
                <g
                  key={m.id}
                  data-graph-node="true"
                  transform={`translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${m.company}, ${m.role}${m.salary !== null ? `, ${formatSalary(m.salary, currency)}` : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectPast(idx);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectPast(idx);
                    }
                  }}
                  onMouseEnter={() => setHoveredPastIdx(idx)}
                  onMouseLeave={() => setHoveredPastIdx(null)}
                  style={{
                    opacity: !revealed ? 0 : dimmed ? 0.42 : 1,
                    transition: reducedMotion ? 'none' : 'opacity 280ms ease',
                    cursor: 'pointer',
                  }}
                >
                  <circle r="28" fill="transparent" />
                  {(isSel || isHov) && (
                    <circle r="17" fill={m.accentColor} fillOpacity="0.2" filter="url(#ccGlowLine)" />
                  )}
                  <circle
                    r={isSel ? 8.5 : isHov ? 7 : 6}
                    fill="#070B14"
                    stroke={isSel ? '#FFFFFF' : m.accentColor}
                    strokeWidth={isSel ? 2.6 : 2.1}
                  />
                  <circle r={isSel ? 3.4 : 2.4} fill={m.accentColor} />

                  {/* Node labels */}
                  <g transform={`translate(0, ${ly})`} pointerEvents="none">
                    <text
                      textAnchor="middle"
                      fill={isSel || isHov ? '#FFFFFF' : '#CBD5E1'}
                      fontSize={compact ? '11.5' : isSel ? '12.5' : '11.5'}
                      fontWeight={isSel ? 700 : 600}
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {m.company}
                    </text>
                    {m.salary !== null || (met?.growthPercent !== null && met?.growthPercent !== undefined) ? (
                      <text
                        y={placeBelow ? 14 : -14}
                        textAnchor="middle"
                        fill={isSel ? m.accentColor : '#94A3B8'}
                        fontSize="9.8"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {m.salary !== null ? formatSalary(m.salary, currency, true) : ''}
                        {met?.growthPercent !== null && met?.growthPercent !== undefined
                          ? `  ${met.growthPercent >= 0 ? '+' : ''}${met.growthPercent}%`
                          : ''}
                      </text>
                    ) : (
                      <text
                        y={placeBelow ? 14 : -14}
                        textAnchor="middle"
                        fill={isSel ? m.accentColor : '#64748B'}
                        fontSize="9.2"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {m.role.length > 22 ? `${m.role.slice(0, 21)}…` : m.role}
                      </text>
                    )}
                  </g>

                  {/* Bottom axis date */}
                  <text
                    x={0}
                    y={geometry.baseLineY - pt.y + 22}
                    textAnchor="middle"
                    fill={isSel ? '#E2E8F0' : '#64748B'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    pointerEvents="none"
                  >
                    {formatMonthYear(m.startDate, true)}
                  </text>
                </g>
              );
            })}

            {/* Clickable Dashed Future "Next Jump" Job Nodes */}
            {geometry.futureNodes.map((fn) => {
              const { job, match } = fn.scored;
              const isHov = hoveredJobId === job.id;
              const alreadyApplied = appliedJobIds.has(job.id);
              return (
                <g
                  key={job.id}
                  data-graph-node="true"
                  transform={`translate(${fn.x.toFixed(2)}, ${fn.y.toFixed(2)})`}
                  role="button"
                  tabIndex={0}
                  aria-label={`Projected match: ${job.company} ${job.role}, ${match.total}% fit. Click to open Pre-Flight Apply.`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openPreflightForJob(job.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openPreflightForJob(job.id);
                    }
                  }}
                  onMouseEnter={() => setHoveredJobId(job.id)}
                  onMouseLeave={() => setHoveredJobId(null)}
                  style={{
                    opacity: futureReveal,
                    transition: reducedMotion ? 'none' : 'opacity 380ms ease',
                    cursor: 'pointer',
                  }}
                >
                  <circle r="30" fill="transparent" />
                  {!reducedMotion && futureReveal > 0.8 && (
                    <circle
                      r="17"
                      fill="none"
                      stroke={alreadyApplied ? '#55E6A5' : job.accentColor}
                      strokeOpacity="0.35"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                    />
                  )}
                  <circle
                    r={isHov ? 18 : 15}
                    fill="#0B1324"
                    stroke={alreadyApplied ? '#55E6A5' : job.accentColor}
                    strokeWidth={isHov ? 2.4 : 1.7}
                    strokeDasharray={alreadyApplied ? undefined : '4 3'}
                    filter={isHov ? 'url(#ccGlowLine)' : undefined}
                  />
                  <text
                    y="4"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    pointerEvents="none"
                  >
                    {job.monogram}
                  </text>

                  {/* Projected Company + Jump % + Fit */}
                  <g transform="translate(0, -24)" pointerEvents="none">
                    <text
                      textAnchor="middle"
                      fill={isHov ? '#FFFFFF' : '#E2E8F0'}
                      fontSize="11.2"
                      fontWeight="700"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {job.company}
                    </text>
                  </g>
                  <g transform="translate(0, 29)" pointerEvents="none">
                    <text
                      textAnchor="middle"
                      fill={alreadyApplied ? '#55E6A5' : '#36E0D0'}
                      fontSize="9.8"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {alreadyApplied
                        ? 'Applied'
                        : `${match.total}% Fit${
                            match.projectedJumpPercent !== null && match.projectedJumpPercent > 0
                              ? ` · +${match.projectedJumpPercent}%`
                              : ''
                          }`}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Clean Single-Toolbar Playback Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.06] bg-[#0B1120]/70 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4DA3FF] px-3.5 text-xs font-semibold text-[#060A14] transition-colors hover:bg-[#6CB5FF] whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play Journey'}</span>
            </button>
            <button
              type="button"
              onClick={startPlayback}
              title="Replay uphill journey"
              aria-label="Replay journey"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={selectedMilestoneIndex <= 0}
                onClick={() => handleSelectPast(selectedMilestoneIndex - 1)}
                aria-label="Previous milestone"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.08] disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={selectedMilestoneIndex >= milestones.length - 1}
                onClick={() => handleSelectPast(selectedMilestoneIndex + 1)}
                aria-label="Next milestone"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.08] disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#070B14]/80 p-0.5">
            {(['slow', 'normal', 'fast'] as AnimationSpeed[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                  speed === s ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Horizontal clickable quick-jump strip for past & future nodes */}
      {!compact && (
        <div className="custom-scroll flex items-center gap-2 overflow-x-auto pb-0.5">
          {milestones.map((m, idx) => {
            const isSel = idx === selectedMilestoneIndex;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectPast(idx)}
                className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                  isSel
                    ? 'border-white/25 bg-[#141E30] text-white'
                    : 'border-white/[0.06] bg-[#101827]/50 text-slate-400 hover:text-white'
                }`}
              >
                <span className="font-mono text-[10px]" style={{ color: m.accentColor }}>
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="font-medium whitespace-nowrap">{m.company}</span>
              </button>
            );
          })}
          {projectedFutureJobs.length > 0 && (
            <span className="mx-1 text-slate-600" aria-hidden="true">→</span>
          )}
          {projectedFutureJobs.map(({ job, match }) => (
            <button
              key={`jump-${job.id}`}
              type="button"
              onClick={() => openPreflightForJob(job.id)}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-dashed border-[#9275FF]/45 bg-[#9275FF]/10 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-[#9275FF] hover:bg-[#9275FF]/20"
            >
              <span className="font-medium whitespace-nowrap">{job.company}</span>
              <span className="font-mono text-[10px] text-[#36E0D0]">{match.total}%</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
