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
import type {
  AnimationMode,
  AnimationSpeed,
  CareerMilestone,
  ComputedMilestoneMetrics,
  CurrencyFormat,
} from '../types/career';
import { formatDateRange, formatMonthYear, formatSalary } from '../data/sampleJourney';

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
  fraction: number; // 0..1 across full path length
  segIdx: number;
  val: number;
}

const WORLD_W = 920;
const WORLD_H = 420;
const PAD_L = 74;
const PAD_R = 64;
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

/**
 * Builds a Fritsch-Carlson monotone cubic Hermite spline in SVG path syntax
 * so the trajectory looks sleek like a financial stock chart without overshoots.
 */
function buildMonotoneSpline(pts: Point[]): { d: string; segments: CubicSeg[] } {
  const n = pts.length;
  if (n === 0) return { d: '', segments: [] };
  if (n === 1) return { d: `M ${pts[0].x} ${pts[0].y}`, segments: [] };

  const dx: number[] = [];
  const dy: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dxi = pts[i + 1].x - pts[i].x;
    const dyi = pts[i + 1].y - pts[i].y;
    dx.push(dxi);
    dy.push(dyi);
    slopes.push(dxi === 0 ? 0 : dyi / dxi);
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = slopes[0];
  m[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = (slopes[i - 1] + slopes[i]) / 2;
    }
  }

  // Enforce monotonicity constraints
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
  if (maxVal <= 10) return { max: 12, step: 3 };
  if (maxVal <= 20) return { max: 24, step: 6 };
  if (maxVal <= 35) return { max: 40, step: 10 };
  if (maxVal <= 55) return { max: 60, step: 15 };
  if (maxVal <= 85) return { max: 100, step: 25 };
  if (maxVal <= 140) return { max: 160, step: 40 };
  if (maxVal <= 220) return { max: 240, step: 60 };
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const niceMax = Math.ceil((maxVal * 1.2) / magnitude) * magnitude;
  return { max: niceMax, step: niceMax / 4 };
}

interface CareerChartProps {
  milestones: CareerMilestone[];
  metrics: ComputedMilestoneMetrics[];
  selectedIndex: number;
  mode: AnimationMode;
  speed: AnimationSpeed;
  currency: CurrencyFormat;
  isPlaying: boolean;
  drawProgress: number; // 0..1 controls line drawing & reveal
  markerProgress: number; // 0..1 controls spotlight marker along curve
  cameraTargetIndex: number | null;
  cameraResetSignal: number;
  reducedMotion: boolean;
  onSelectMilestone: (index: number, fromUser?: boolean) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSpeedChange: (speed: AnimationSpeed) => void;
  onPrev: () => void;
  onNext: () => void;
  onResetCamera: () => void;
  onMilestonesFractionReady?: (fractions: number[]) => void;
}

export function CareerChart({
  milestones,
  metrics,
  selectedIndex,
  mode,
  speed,
  currency,
  isPlaying,
  drawProgress,
  markerProgress,
  cameraTargetIndex,
  cameraResetSignal,
  reducedMotion,
  onSelectMilestone,
  onTogglePlay,
  onRestart,
  onSpeedChange,
  onPrev,
  onNext,
  onResetCamera,
  onMilestonesFractionReady,
}: CareerChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const measurePathRef = useRef<SVGPathElement | null>(null);
  const [svgPathLength, setSvgPathLength] = useState<number>(1000);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [hoverSample, setHoverSample] = useState<{
    x: number;
    y: number;
    val: number;
    label: string;
  } | null>(null);
  const [cursorGlow, setCursorGlow] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });
  const [isDragging, setIsDragging] = useState(false);

  // Camera state (world coordinates)
  const targetCamRef = useRef({ x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 });
  const currentCamRef = useRef({ x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 });
  const [camView, setCamView] = useState({ x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 });

  const dragStartRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    camX: number;
    camY: number;
    moved: boolean;
  } | null>(null);

  // Compute plot coordinates & spline geometry
  const geometry = useMemo(() => {
    // Forward-fill salary for breaks or undisclosed points so trajectory stays smooth
    const resolvedSalaries: number[] = [];
    let lastKnown = 0;
    const firstNonNull = milestones.find((m) => m.salary !== null && m.salary > 0)?.salary ?? 10;
    for (let i = 0; i < milestones.length; i++) {
      const m = milestones[i];
      if (m.employmentType !== 'Employment Break' && m.salary !== null && m.salary >= 0) {
        lastKnown = m.salary;
        resolvedSalaries.push(m.salary);
      } else if (i === 0) {
        lastKnown = firstNonNull * 0.4;
        resolvedSalaries.push(lastKnown);
      } else {
        resolvedSalaries.push(lastKnown);
      }
    }

    const maxSalary = Math.max(10, ...resolvedSalaries);
    const { max: yMax, step: yStep } = niceCeil(maxSalary * 1.12);
    const yTicks: number[] = [];
    for (let v = 0; v <= yMax + 0.001; v += yStep) {
      yTicks.push(Math.round(v * 10) / 10);
    }

    const count = milestones.length;
    const points: Point[] = milestones.map((_, idx) => {
      const x = count === 1 ? PAD_L + PLOT_W / 2 : PAD_L + (idx / (count - 1)) * PLOT_W;
      const ratio = yMax === 0 ? 0 : resolvedSalaries[idx] / yMax;
      const y = PAD_T + PLOT_H - ratio * PLOT_H;
      return { x, y };
    });

    const { d: linePath, segments } = buildMonotoneSpline(points);

    // Closed area path for gradient fill beneath curve
    const baseLineY = PAD_T + PLOT_H;
    const areaPath =
      points.length >= 2
        ? `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${baseLineY.toFixed(2)} L ${points[0].x.toFixed(2)} ${baseLineY.toFixed(2)} Z`
        : '';

    // Sample curve densely to get exact arc lengths & node fractions
    const samples: SamplePoint[] = [];
    const nodeFractions: number[] = new Array(points.length).fill(0);
    let cumulativeLen = 0;

    if (segments.length > 0) {
      const stepsPerSeg = 64;
      let prev = evalCubic(segments[0], 0);
      samples.push({ x: prev.x, y: prev.y, len: 0, fraction: 0, segIdx: 0, val: resolvedSalaries[0] });

      for (let s = 0; s < segments.length; s++) {
        for (let k = 1; k <= stepsPerSeg; k++) {
          const t = k / stepsPerSeg;
          const p = evalCubic(segments[s], t);
          cumulativeLen += Math.hypot(p.x - prev.x, p.y - prev.y);
          const val = yMax * (1 - (p.y - PAD_T) / PLOT_H);
          samples.push({
            x: p.x,
            y: p.y,
            len: cumulativeLen,
            fraction: 0,
            segIdx: s,
            val: Math.max(0, val),
          });
          prev = p;
        }
        nodeFractions[s + 1] = cumulativeLen;
      }

      const total = Math.max(1, cumulativeLen);
      for (const sm of samples) {
        sm.fraction = sm.len / total;
      }
      for (let i = 0; i < nodeFractions.length; i++) {
        nodeFractions[i] = nodeFractions[i] / total;
      }
    } else if (points.length === 1) {
      samples.push({
        x: points[0].x,
        y: points[0].y,
        len: 0,
        fraction: 0,
        segIdx: 0,
        val: resolvedSalaries[0],
      });
      nodeFractions[0] = 0;
    }

    return {
      points,
      resolvedSalaries,
      linePath,
      areaPath,
      segments,
      samples,
      nodeFractions,
      totalLength: Math.max(1, cumulativeLen),
      yMax,
      yTicks,
      baseLineY,
    };
  }, [milestones]);

  // Report exact curve fractions for each milestone back to App playback engine
  useEffect(() => {
    onMilestonesFractionReady?.(geometry.nodeFractions);
  }, [geometry.nodeFractions, onMilestonesFractionReady]);

  // Measure actual SVG path length for crisp dashoffset drawing
  useLayoutEffect(() => {
    if (measurePathRef.current && geometry.linePath) {
      try {
        const len = measurePathRef.current.getTotalLength();
        if (len > 0 && Number.isFinite(len)) {
          setSvgPathLength(len);
          return;
        }
      } catch {
        // Fallback to analytical arc length
      }
    }
    setSvgPathLength(geometry.totalLength);
  }, [geometry.linePath, geometry.totalLength]);

  // Lookup curve position at normalized fraction [0..1]
  const sampleAtFraction = useCallback(
    (frac: number): SamplePoint => {
      const { samples } = geometry;
      if (samples.length === 0) {
        return { x: WORLD_W / 2, y: WORLD_H / 2, len: 0, fraction: 0, segIdx: 0, val: 0 };
      }
      const clamped = Math.max(0, Math.min(1, frac));
      // Binary search
      let lo = 0;
      let hi = samples.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (samples[mid].fraction < clamped) lo = mid + 1;
        else hi = mid;
      }
      if (lo === 0) return samples[0];
      const a = samples[lo - 1];
      const b = samples[lo];
      const span = b.fraction - a.fraction;
      const t = span > 1e-6 ? (clamped - a.fraction) / span : 0;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        len: a.len + (b.len - a.len) * t,
        fraction: clamped,
        segIdx: a.segIdx,
        val: a.val + (b.val - a.val) * t,
      };
    },
    [geometry]
  );

  // Lookup curve position at world X coordinate (for crosshair)
  const sampleAtWorldX = useCallback(
    (wx: number) => {
      const { samples } = geometry;
      if (samples.length === 0) return null;
      const clampedX = Math.max(samples[0].x, Math.min(samples[samples.length - 1].x, wx));
      let lo = 0;
      let hi = samples.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (samples[mid].x < clampedX) lo = mid + 1;
        else hi = mid;
      }
      const sm = lo === 0 ? samples[0] : samples[lo];
      // Find nearest milestone interval label
      let nearIdx = 0;
      let minDist = Infinity;
      for (let i = 0; i < geometry.points.length; i++) {
        const d = Math.abs(geometry.points[i].x - sm.x);
        if (d < minDist) {
          minDist = d;
          nearIdx = i;
        }
      }
      return {
        x: sm.x,
        y: sm.y,
        val: sm.val,
        label: milestones[nearIdx]
          ? `${milestones[nearIdx].company} · ${formatMonthYear(milestones[nearIdx].startDate, true)}`
          : '',
      };
    },
    [geometry, milestones]
  );

  // Smooth camera clamping helper
  const clampCamera = useCallback((cx: number, cy: number, zoom: number) => {
    const z = Math.max(0.95, Math.min(2.6, zoom));
    const halfW = WORLD_W / (2 * z);
    const halfH = WORLD_H / (2 * z);
    const marginX = z <= 1.02 ? 0 : 90;
    const marginY = z <= 1.02 ? 0 : 60;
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

  // Update camera target when mode/cameraTargetIndex changes
  useEffect(() => {
    if (cameraTargetIndex === null || !geometry.points[cameraTargetIndex]) {
      targetCamRef.current = { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 };
      return;
    }
    const p = geometry.points[cameraTargetIndex];
    const desiredZoom = mode === 'focus' ? 1.62 : mode === 'combined' ? 1.48 : 1;
    if (desiredZoom <= 1) {
      targetCamRef.current = { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 };
    } else {
      // Bias slightly upward so label & lower curve stay nicely framed
      targetCamRef.current = clampCamera(p.x, p.y - 6, desiredZoom);
    }
  }, [cameraTargetIndex, mode, geometry.points, clampCamera]);

  // Explicit reset signal
  useEffect(() => {
    targetCamRef.current = { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 };
  }, [cameraResetSignal]);

  // Smooth camera rAF loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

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
      } else {
        const k = 1 - Math.exp(-dt * 6.8);
        const nx = cur.x + dx * k;
        const ny = cur.y + dy * k;
        const nz = cur.zoom + dz * k;

        if (Math.abs(dx) > 0.08 || Math.abs(dy) > 0.08 || Math.abs(dz) > 0.001) {
          currentCamRef.current = { x: nx, y: ny, zoom: nz };
          setCamView({ x: nx, y: ny, zoom: nz });
        } else if (cur.x !== tgt.x || cur.y !== tgt.y || cur.zoom !== tgt.zoom) {
          currentCamRef.current = { ...tgt };
          setCamView({ ...tgt });
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  // Convert client pointer to SVG world coords
  const clientToWorld = useCallback((clientX: number, clientY: number): Point | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const cam = currentCamRef.current;
    const vw = WORLD_W / cam.zoom;
    const vh = WORLD_H / cam.zoom;
    const vx = cam.x - vw / 2;
    const vy = cam.y - vh / 2;
    // Preserve aspect ratio meet
    const scaleX = rect.width / vw;
    const scaleY = rect.height / vh;
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (rect.width - vw * scale) / 2;
    const offsetY = (rect.height - vh * scale) / 2;
    return {
      x: vx + (clientX - rect.left - offsetX) / scale,
      y: vy + (clientY - rect.top - offsetY) / scale,
    };
  }, []);

  // Drag-to-pan handlers
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    // Ignore drags starting directly on clickable milestone buttons
    if ((e.target as Element).closest('[data-milestone-node="true"]')) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      camX: targetCamRef.current.x,
      camY: targetCamRef.current.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    // Ambient cursor glow inside wrapper
    const container = containerRef.current;
    if (container) {
      const r = container.getBoundingClientRect();
      setCursorGlow({ x: e.clientX - r.left, y: e.clientY - r.top, visible: true });
    }

    if (dragStartRef.current && dragStartRef.current.pointerId === e.pointerId) {
      const dx = e.clientX - dragStartRef.current.clientX;
      const dy = e.clientY - dragStartRef.current.clientY;
      if (Math.hypot(dx, dy) > 4) {
        dragStartRef.current.moved = true;
      }
      const rect = svgRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0) {
        const vw = WORLD_W / targetCamRef.current.zoom;
        const vh = WORLD_H / targetCamRef.current.zoom;
        const scale = Math.min(rect.width / vw, rect.height / vh);
        const worldDx = dx / scale;
        const worldDy = dy / scale;
        targetCamRef.current = clampCamera(
          dragStartRef.current.camX - worldDx,
          dragStartRef.current.camY - worldDy,
          targetCamRef.current.zoom
        );
      }
      return;
    }

    // Update hover crosshair
    const wp = clientToWorld(e.clientX, e.clientY);
    if (wp && wp.x >= PAD_L - 12 && wp.x <= WORLD_W - PAD_R + 12 && wp.y >= PAD_T - 20 && wp.y <= WORLD_H - PAD_B + 16) {
      setHoverSample(sampleAtWorldX(wp.x));
    } else {
      setHoverSample(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStartRef.current && dragStartRef.current.pointerId === e.pointerId) {
      dragStartRef.current = null;
      setIsDragging(false);
      try {
        (e.currentTarget as Element).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }
  };

  const handlePointerLeave = () => {
    setHoverSample(null);
    setCursorGlow((prev) => ({ ...prev, visible: false }));
  };

  // Native non-passive scroll-to-zoom listener to avoid passive event warnings in Chrome
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      const prevZoom = targetCamRef.current.zoom;
      const nextZoom = Math.max(0.95, Math.min(2.6, prevZoom * factor));
      if (Math.abs(nextZoom - prevZoom) < 0.001) return;

      const anchor = clientToWorld(e.clientX, e.clientY);
      if (anchor) {
        const ratio = 1 - prevZoom / nextZoom;
        const nx = targetCamRef.current.x + (anchor.x - targetCamRef.current.x) * ratio;
        const ny = targetCamRef.current.y + (anchor.y - targetCamRef.current.y) * ratio;
        targetCamRef.current = clampCamera(nx, ny, nextZoom);
      } else {
        targetCamRef.current = clampCamera(targetCamRef.current.x, targetCamRef.current.y, nextZoom);
      }
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [clientToWorld, clampCamera, milestones.length]);

  const handleZoomBy = (factor: number) => {
    targetCamRef.current = clampCamera(
      targetCamRef.current.x,
      targetCamRef.current.y,
      targetCamRef.current.zoom * factor
    );
  };

  // ViewBox string
  const vw = WORLD_W / camView.zoom;
  const vh = WORLD_H / camView.zoom;
  const vx = camView.x - vw / 2;
  const vy = camView.y - vh / 2;
  const viewBoxStr = `${vx.toFixed(2)} ${vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`;

  // Derived draw and marker points
  const effectiveDraw = mode === 'draw' || mode === 'combined' ? drawProgress : 1;
  const drawHeadSample = sampleAtFraction(effectiveDraw);
  const spotlightSample = sampleAtFraction(
    mode === 'draw' ? effectiveDraw : mode === 'spotlight' || mode === 'combined' ? markerProgress : geometry.nodeFractions[selectedIndex] ?? 0
  );

  const areaClipWidth = Math.max(0, Math.min(WORLD_W, drawHeadSample.x + 1));
  const dashOffset = svgPathLength * (1 - effectiveDraw);
  const isZoomed = camView.zoom > 1.04;
  const finalIdx = milestones.length - 1;
  const finalVisible = effectiveDraw >= 0.992;

  return (
    <div className="flex flex-col gap-3">
      {/* Main Chart Glass Surface */}
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101827]/72 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)]"
      >
        {/* Subtle cursor ambient glow */}
        <div
          className="pointer-events-none absolute -inset-px transition-opacity duration-300"
          aria-hidden="true"
          style={{
            opacity: cursorGlow.visible ? 1 : 0,
            background: `radial-gradient(360px circle at ${cursorGlow.x}px ${cursorGlow.y}px, rgba(77,163,255,0.08), transparent 65%)`,
          }}
        />

        {/* Top chart bar: quiet readout + zoom buttons */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5 text-xs text-slate-400">
            <span className="font-medium text-slate-200 whitespace-nowrap shrink-0">
              Compensation trajectory
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="truncate font-mono tabular-nums text-[11px] text-slate-400">
              {milestones.length > 0
                ? `${formatMonthYear(milestones[0].startDate, true)} – ${
                    milestones[finalIdx].isCurrent
                      ? 'Present'
                      : formatMonthYear(milestones[finalIdx].endDate, true)
                  }`
                : 'No milestones'}
            </span>
            {isZoomed && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono tabular-nums text-[11px] text-[#36E0D0]">
                  {camView.zoom.toFixed(1)}× zoom
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleZoomBy(0.8)}
              aria-label="Zoom out"
              title="Zoom out"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomBy(1.25)}
              aria-label="Zoom in"
              title="Zoom in"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              aria-label="Reset camera view"
              title="Reset camera (R)"
              className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white whitespace-nowrap shrink-0"
            >
              <Maximize2 className="h-3 w-3" />
              <span>Reset view</span>
            </button>
          </div>
        </div>

        {/* Interactive SVG Viewport */}
        <div className="relative aspect-[16/9] min-h-[290px] w-full sm:aspect-[2.12/1] lg:aspect-auto lg:h-[400px] xl:h-[430px]">
          {milestones.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <p className="font-display text-base font-semibold text-white">
                Your trajectory is ready to start
              </p>
              <p className="max-w-sm text-sm text-slate-400">
                Add your first company or internship to render your interactive growth chart.
              </p>
            </div>
          ) : (
            <svg
              ref={svgRef}
              viewBox={viewBoxStr}
              preserveAspectRatio="xMidYMid meet"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerLeave}
              onDoubleClick={onResetCamera}
              role="img"
              aria-label="Interactive career growth chart showing companies and compensation over time"
              className={`h-full w-full select-none touch-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <defs>
                {/* Main trajectory line gradient */}
                <linearGradient id="ccLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#36E0D0" />
                  <stop offset="35%" stopColor="#4DA3FF" />
                  <stop offset="70%" stopColor="#55E6A5" />
                  <stop offset="100%" stopColor="#9275FF" />
                </linearGradient>

                {/* Area gradient underneath trajectory */}
                <linearGradient id="ccAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#4DA3FF" stopOpacity="0.22" />
                  <stop offset="45%" stopColor="#36E0D0" stopOpacity="0.09" />
                  <stop offset="100%" stopColor="#070B14" stopOpacity="0" />
                </linearGradient>

                {/* Subtle glow filter for line & active markers */}
                <filter id="ccGlowSoft" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>

                <filter id="ccGlowStrong" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="7" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>

                {/* Clip path for progressive area fill */}
                <clipPath id="ccAreaClip">
                  <rect x={0} y={0} width={areaClipWidth} height={WORLD_H} />
                </clipPath>
              </defs>

              {/* Financial chart horizontal gridlines & Y-axis labels */}
              <g aria-hidden="true">
                {geometry.yTicks.map((tickVal) => {
                  const y = PAD_T + PLOT_H - (tickVal / geometry.yMax) * PLOT_H;
                  return (
                    <g key={tickVal}>
                      <line
                        x1={PAD_L - 8}
                        x2={WORLD_W - PAD_R + 8}
                        y1={y}
                        y2={y}
                        stroke={tickVal === 0 ? 'rgba(148,163,184,0.22)' : 'rgba(148,163,184,0.08)'}
                        strokeWidth={tickVal === 0 ? 1.1 : 1}
                        strokeDasharray={tickVal === 0 ? undefined : '3 5'}
                      />
                      <text
                        x={PAD_L - 16}
                        y={y + 4}
                        textAnchor="end"
                        fill="#64748B"
                        fontSize="10.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {formatSalary(tickVal, currency, true)}
                      </text>
                    </g>
                  );
                })}

                {/* Subtle vertical guides aligned to milestones */}
                {geometry.points.map((pt, i) => (
                  <line
                    key={`vg-${milestones[i].id}`}
                    x1={pt.x}
                    x2={pt.x}
                    y1={PAD_T - 12}
                    y2={geometry.baseLineY}
                    stroke={
                      i === selectedIndex
                        ? 'rgba(77,163,255,0.20)'
                        : 'rgba(148,163,184,0.055)'
                    }
                    strokeWidth={i === selectedIndex ? 1.1 : 1}
                    strokeDasharray="2 6"
                  />
                ))}
              </g>

              {/* Subtle ghost baseline curve in Draw / Combined mode so context feels anchored */}
              {geometry.linePath && (mode === 'draw' || mode === 'combined') && effectiveDraw < 0.999 && (
                <path
                  d={geometry.linePath}
                  fill="none"
                  stroke="rgba(148,163,184,0.12)"
                  strokeWidth="1.5"
                  strokeDasharray="4 6"
                />
              )}

              {/* Hidden path strictly for exact DOM getTotalLength measurement */}
              {geometry.linePath && (
                <path
                  ref={measurePathRef}
                  d={geometry.linePath}
                  fill="none"
                  stroke="none"
                  pointerEvents="none"
                />
              )}

              {/* Progressive Gradient Area Fill */}
              {geometry.areaPath && (
                <path
                  d={geometry.areaPath}
                  fill="url(#ccAreaGrad)"
                  clipPath="url(#ccAreaClip)"
                  className="transition-opacity duration-300"
                />
              )}

              {/* Soft ambient glow under trajectory line */}
              {geometry.linePath && (
                <path
                  d={geometry.linePath}
                  fill="none"
                  stroke="url(#ccLineGrad)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeOpacity="0.22"
                  strokeDasharray={svgPathLength}
                  strokeDashoffset={dashOffset}
                  filter="url(#ccGlowSoft)"
                />
              )}

              {/* Primary sharp trajectory stroke */}
              {geometry.linePath && (
                <path
                  d={geometry.linePath}
                  fill="none"
                  stroke="url(#ccLineGrad)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray={svgPathLength}
                  strokeDashoffset={dashOffset}
                />
              )}

              {/* Optional dashed overlays for employment break intervals */}
              {geometry.segments.map((seg, sIdx) => {
                const targetMilestone = milestones[sIdx + 1];
                if (targetMilestone?.employmentType !== 'Employment Break') return null;
                const d = `M ${seg.p0.x} ${seg.p0.y} C ${seg.c1.x} ${seg.c1.y}, ${seg.c2.x} ${seg.c2.y}, ${seg.p1.x} ${seg.p1.y}`;
                return (
                  <path
                    key={`brk-${targetMilestone.id}`}
                    d={d}
                    fill="none"
                    stroke="#070B14"
                    strokeWidth="4.2"
                    strokeDasharray="6 8"
                  />
                );
              })}

              {/* Hover crosshair */}
              {hoverSample && !isDragging && effectiveDraw > 0.15 && (
                <g pointerEvents="none" aria-hidden="true">
                  <line
                    x1={hoverSample.x}
                    x2={hoverSample.x}
                    y1={PAD_T - 12}
                    y2={geometry.baseLineY}
                    stroke="rgba(54,224,208,0.28)"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                  <line
                    x1={PAD_L - 8}
                    x2={WORLD_W - PAD_R + 8}
                    y1={hoverSample.y}
                    y2={hoverSample.y}
                    stroke="rgba(54,224,208,0.18)"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                  <circle
                    cx={hoverSample.x}
                    cy={hoverSample.y}
                    r="4"
                    fill="#36E0D0"
                    fillOpacity="0.9"
                  />
                  {/* Dynamic readout box on curve */}
                  {(() => {
                    const txt = formatSalary(Number(hoverSample.val.toFixed(1)), currency, false);
                    const boxW = Math.max(96, txt.length * 6.8 + 20);
                    return (
                      <g
                        transform={`translate(${Math.min(
                          WORLD_W - PAD_R - boxW + 4,
                          Math.max(PAD_L + 4, hoverSample.x + 12)
                        )}, ${Math.max(PAD_T - 6, hoverSample.y - 34)})`}
                      >
                        <rect
                          x={0}
                          y={0}
                          width={boxW}
                          height={26}
                          rx={6}
                          fill="#0B1120"
                          fillOpacity="0.94"
                          stroke="rgba(54,224,208,0.35)"
                          strokeWidth="0.9"
                        />
                        <text
                          x={10}
                          y={16.5}
                          fill="#E2E8F0"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {txt}
                        </text>
                      </g>
                    );
                  })()}
                </g>
              )}

              {/* Moving Glowing Spotlight Marker */}
              {(mode === 'draw' || mode === 'spotlight' || mode === 'combined') &&
                milestones.length > 0 && (
                  <g
                    transform={`translate(${spotlightSample.x.toFixed(2)}, ${spotlightSample.y.toFixed(2)})`}
                    pointerEvents="none"
                    aria-hidden="true"
                  >
                    <circle
                      r="20"
                      fill={milestones[selectedIndex]?.accentColor ?? '#36E0D0'}
                      fillOpacity="0.14"
                      filter="url(#ccGlowStrong)"
                    />
                    <circle
                      r="11"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeOpacity="0.55"
                      strokeWidth="1.2"
                    />
                    <circle
                      r="4.8"
                      fill="#FFFFFF"
                      stroke={milestones[selectedIndex]?.accentColor ?? '#36E0D0'}
                      strokeWidth="2.2"
                    />
                  </g>
                )}

              {/* X-axis bottom dates */}
              <g aria-hidden="true">
                {geometry.points.map((pt, idx) => {
                  const m = milestones[idx];
                  const isSel = idx === selectedIndex;
                  return (
                    <g key={`xax-${m.id}`} transform={`translate(${pt.x}, ${geometry.baseLineY + 22})`}>
                      <text
                        textAnchor="middle"
                        fill={isSel ? '#F1F5F9' : '#64748B'}
                        fontSize="10.5"
                        fontWeight={isSel ? 600 : 400}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {formatMonthYear(m.startDate, true)}
                      </text>
                      <text
                        y={14}
                        textAnchor="middle"
                        fill={isSel ? m.accentColor : '#475569'}
                        fontSize="9.5"
                        fontFamily="DM Sans, sans-serif"
                      >
                        {m.isCurrent ? 'Present' : metrics[idx]?.durationLabel ?? ''}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Interactive Milestone Nodes */}
              {geometry.points.map((pt, idx) => {
                const m = milestones[idx];
                const met = metrics[idx];
                const nodeFrac = geometry.nodeFractions[idx] ?? 0;
                const isRevealed =
                  mode === 'draw' || mode === 'combined'
                    ? effectiveDraw + 0.015 >= nodeFrac || idx === 0
                    : true;
                const isSelected = idx === selectedIndex;
                const isHovered = idx === hoveredIndex;
                const isBreak = m.employmentType === 'Employment Break';
                const isFinal = idx === finalIdx;

                const shouldDim =
                  !isSelected &&
                  !isHovered &&
                  (mode === 'spotlight' || mode === 'focus' || mode === 'combined');

                // Smart label vertical placement so first/high points never clip off canvas
                const placeBelow = pt.y < PAD_T + 46;
                const labelYOffset = placeBelow ? 30 : -24;

                return (
                  <g
                    key={m.id}
                    data-milestone-node="true"
                    transform={`translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${m.company}, ${m.role}, ${formatDateRange(m, true)}${
                      m.salary !== null ? `, ${formatSalary(m.salary, currency)}` : ''
                    }`}
                    aria-pressed={isSelected}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectMilestone(idx, true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectMilestone(idx, true);
                      }
                    }}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    style={{
                      opacity: !isRevealed ? 0 : shouldDim ? 0.58 : 1,
                      transformOrigin: `${pt.x}px ${pt.y}px`,
                      transition: reducedMotion ? 'none' : 'opacity 280ms ease',
                      cursor: 'pointer',
                    }}
                  >
                    {/* Generous invisible hit circle for easy mouse & touch selection */}
                    <circle r="28" fill="transparent" />

                    {/* Highlight halo for final milestone once draw finishes */}
                    {isFinal && finalVisible && !reducedMotion && (
                      <circle
                        r="16"
                        fill="none"
                        stroke={m.accentColor}
                        strokeOpacity="0.45"
                        strokeWidth="1.4"
                      >
                        <animate
                          attributeName="r"
                          values="10;24;10"
                          dur="2.8s"
                          repeatCount="indefinite"
                        />
                        <animate
                          attributeName="stroke-opacity"
                          values="0.55;0;0.55"
                          dur="2.8s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}

                    {/* Active / hover soft glow */}
                    {(isSelected || isHovered) && (
                      <circle
                        r={isSelected ? 18 : 14}
                        fill={m.accentColor}
                        fillOpacity={isSelected ? 0.2 : 0.14}
                        filter="url(#ccGlowSoft)"
                      />
                    )}

                    {/* Outer ring */}
                    {isBreak ? (
                      <rect
                        x={isSelected ? -7 : -5.5}
                        y={isSelected ? -7 : -5.5}
                        width={isSelected ? 14 : 11}
                        height={isSelected ? 14 : 11}
                        rx="3"
                        transform="rotate(45)"
                        fill="#070B14"
                        stroke={m.accentColor}
                        strokeWidth={isSelected ? 2.4 : 1.8}
                      />
                    ) : (
                      <circle
                        r={isSelected ? 8.5 : isHovered ? 7.2 : 6}
                        fill="#070B14"
                        stroke={isSelected ? '#FFFFFF' : m.accentColor}
                        strokeWidth={isSelected ? 2.5 : 2.2}
                      />
                    )}

                    {/* Core center dot */}
                    <circle
                      r={isSelected ? 3.5 : 2.4}
                      fill={m.accentColor}
                    />

                    {/* Crisp inline label */}
                    <g transform={`translate(0, ${labelYOffset})`} pointerEvents="none">
                      <text
                        textAnchor="middle"
                        fill={isSelected || isHovered ? '#FFFFFF' : '#CBD5E1'}
                        fontSize={isSelected ? '12.5' : '11.5'}
                        fontWeight={isSelected ? 700 : 600}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {m.company}
                      </text>
                      <text
                        y={placeBelow ? 15 : -15}
                        textAnchor="middle"
                        fill={isSelected ? m.accentColor : '#94A3B8'}
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {isBreak
                          ? 'Career break'
                          : m.salary !== null
                            ? `${formatSalary(m.salary, currency, true)}${
                                met?.growthPercent !== null && met?.growthPercent !== undefined
                                  ? `  ${met.growthPercent >= 0 ? '+' : ''}${met.growthPercent}%`
                                  : ''
                              }`
                            : m.employmentType}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Integrated Playback & Timeline Controls Bar */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] bg-[#0B1120]/70 px-4 py-3 sm:px-5">
          {/* Left: Play/Pause, Restart, Prev/Next */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={milestones.length === 0}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#4DA3FF] px-4 text-xs font-semibold text-[#060A14] transition-colors hover:bg-[#6CB5FF] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play Journey'}</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              disabled={milestones.length === 0}
              title="Replay animation"
              aria-label="Replay animation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <div className="mx-1 hidden h-5 w-px bg-white/10 sm:block" aria-hidden="true" />

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPrev}
                disabled={selectedIndex <= 0}
                aria-label="Previous company"
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Prev</span>
              </button>
              <button
                type="button"
                onClick={onNext}
                disabled={selectedIndex >= milestones.length - 1}
                aria-label="Next company"
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right: Speed selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
              Speed
            </span>
            <div
              role="group"
              aria-label="Animation speed"
              className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#070B14]/80 p-0.5"
            >
              {(['slow', 'normal', 'fast'] as AnimationSpeed[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSpeedChange(s)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    speed === s
                      ? 'bg-white/12 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Timeline Navigation Rail */}
      {milestones.length > 0 && (
        <div
          className="custom-scroll flex items-stretch gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Career milestone timeline"
        >
          {milestones.map((m, idx) => {
            const isSel = idx === selectedIndex;
            const met = metrics[idx];
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={isSel}
                onClick={() => onSelectMilestone(idx, true)}
                className={`group flex min-w-[168px] flex-1 flex-col items-start gap-1 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                  isSel
                    ? 'border-white/20 bg-[#141E30]/90 shadow-[0_12px_28px_-16px_rgba(77,163,255,0.45)]'
                    : 'border-white/[0.06] bg-[#101827]/50 hover:border-white/12 hover:bg-[#101827]/85'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`truncate font-display text-xs font-semibold ${
                      isSel ? 'text-white' : 'text-slate-300 group-hover:text-white'
                    }`}
                  >
                    {m.company}
                  </span>
                  <span
                    className="font-mono tabular-nums text-[10px] shrink-0"
                    style={{ color: isSel ? m.accentColor : '#64748B' }}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>
                <div className="flex w-full items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="truncate">{m.employmentType === 'Employment Break' ? 'Break' : m.role}</span>
                  {met?.growthPercent !== null && met?.growthPercent !== undefined && (
                    <span
                      className={`font-mono tabular-nums text-[10.5px] font-medium shrink-0 ${
                        met.growthPercent >= 0 ? 'text-[#55E6A5]' : 'text-rose-400'
                      }`}
                    >
                      {met.growthPercent >= 0 ? '+' : ''}
                      {met.growthPercent}%
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
