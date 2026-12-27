import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowUpRight,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Layers,
  MapPin,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { PortfolioTheme, PublicPortfolio } from '../../types/career';

export type PortfolioWorldData = Pick<
  PublicPortfolio,
  | 'fullName'
  | 'headline'
  | 'location'
  | 'summary'
  | 'skills'
  | 'milestones'
  | 'education'
  | 'caseStudies'
  | 'openToRoles'
  | 'theme'
  | 'portfolioUrl'
>;

type ChapterId = 'hero' | 'education' | 'projects' | 'experience' | 'contact';

interface StudioPalette {
  bg: string;
  bgEnd: string;
  primary: string;
  secondary: string;
  tertiary: string;
  metal: string;
  glassTint: string;
  text: string;
  muted: string;
  cardBg: string;
  cardBorder: string;
  accentHex: string;
}

const STUDIO_THEMES: Record<PortfolioTheme, StudioPalette> = {
  'obsidian-grid': {
    bg: '#050811',
    bgEnd: '#0E1528',
    primary: '#36E0D0',
    secondary: '#7C5CFF',
    tertiary: '#4DA3FF',
    metal: '#D8E2F0',
    glassTint: '#8BE9FD',
    text: '#F8FAFC',
    muted: '#94A3B8',
    cardBg: 'rgba(11, 17, 32, 0.84)',
    cardBorder: 'rgba(148, 163, 184, 0.22)',
    accentHex: '#36E0D0',
  },
  'cobalt-glass': {
    bg: '#060E21',
    bgEnd: '#10244D',
    primary: '#4DA3FF',
    secondary: '#38BDF8',
    tertiary: '#A78BFA',
    metal: '#E2ECFA',
    glassTint: '#93C5FD',
    text: '#F8FBFF',
    muted: '#A3B8D6',
    cardBg: 'rgba(10, 22, 48, 0.84)',
    cardBorder: 'rgba(147, 197, 253, 0.24)',
    accentHex: '#4DA3FF',
  },
  'emerald-minimal': {
    bg: '#06120F',
    bgEnd: '#0F2A22',
    primary: '#34D399',
    secondary: '#F59E0B',
    tertiary: '#2DD4BF',
    metal: '#E4EFEA',
    glassTint: '#6EE7B7',
    text: '#F4FBF8',
    muted: '#9BB9AE',
    cardBg: 'rgba(9, 25, 21, 0.85)',
    cardBorder: 'rgba(110, 231, 183, 0.22)',
    accentHex: '#34D399',
  },
};

const CHAPTERS: Array<{
  id: ChapterId;
  index: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  sculpturePos: [number, number, number];
  camPos: [number, number, number];
}> = [
  {
    id: 'hero',
    index: '01',
    label: 'Intro',
    icon: Sparkles,
    sculpturePos: [0.1, 0.05, 0],
    camPos: [0, 0.2, 6.2],
  },
  {
    id: 'education',
    index: '02',
    label: 'Education',
    icon: GraduationCap,
    sculpturePos: [-2.1, -0.15, -0.4],
    camPos: [-0.6, 0.35, 6.5],
  },
  {
    id: 'projects',
    index: '03',
    label: 'Projects',
    icon: Layers,
    sculpturePos: [2.25, 0.25, -0.6],
    camPos: [0.7, -0.25, 6.1],
  },
  {
    id: 'experience',
    index: '04',
    label: 'Experience',
    icon: Briefcase,
    sculpturePos: [-2.2, 0.35, -0.5],
    camPos: [-0.5, 0.15, 6.6],
  },
  {
    id: 'contact',
    index: '05',
    label: 'Profile',
    icon: UserCheck,
    sculpturePos: [0, -0.05, -0.9],
    camPos: [0, 0.1, 5.75],
  },
];

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const info = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    return /swiftshader|llvmpipe|software|mesa offscreen/.test(info);
  } catch {
    return false;
  }
}

function canCreateWebGLContext(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function PortfolioWorld3D({
  portfolio,
  heightClass = 'h-[540px] sm:h-[640px]',
}: {
  portfolio: PortfolioWorldData;
  heightClass?: string;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const targetChapterRef = useRef(0);
  const pointerTargetRef = useRef({ x: 0, y: 0 });

  const palette = STUDIO_THEMES[portfolio.theme] || STUDIO_THEMES['obsidian-grid'];

  const educationList = useMemo(() => portfolio.education || [], [portfolio.education]);
  const offices = useMemo(
    () => (portfolio.milestones || []).filter((m) => m.employmentType !== 'Employment Break'),
    [portfolio.milestones]
  );

  const goTo = (idx: number) => {
    const clamped = Math.max(0, Math.min(CHAPTERS.length - 1, idx));
    targetChapterRef.current = clamped;
    setActiveIdx(clamped);
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    if (!canCreateWebGLContext()) setWebglReady(false);
  }, []);

  // Real-time studio 3D glass & chrome sculpture driven by scroll/chapter + cursor
  useEffect(() => {
    const container = mountRef.current;
    if (!container || !webglReady || reducedMotion) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const isSoftware = detectSoftwareWebGL(renderer);
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 900, container.clientHeight || 560);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 900) / (container.clientHeight || 560),
      0.1,
      80
    );
    camera.position.set(0, 0.2, 6.2);

    // Studio environment reflections (looks like studio glass photography!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environment = envTex;

    // Dramatic three-point studio lighting rig
    scene.add(new THREE.AmbientLight('#FFFFFF', 0.28));
    const keyLight = new THREE.DirectionalLight('#FFFFFF', 2.4);
    keyLight.position.set(5, 6, 7);
    scene.add(keyLight);

    const rimA = new THREE.PointLight(palette.primary, 42, 22, 1.5);
    rimA.position.set(-4.8, 2.4, 3.2);
    scene.add(rimA);

    const rimB = new THREE.PointLight(palette.secondary, 38, 22, 1.5);
    rimB.position.set(4.8, -2.1, 2.8);
    scene.add(rimB);

    const backGlow = new THREE.PointLight(palette.tertiary, 30, 18, 1.6);
    backGlow.position.set(0, 0.4, -4.5);
    scene.add(backGlow);

    // Master sculptural rig
    const heroRig = new THREE.Group();
    scene.add(heroRig);

    // 1. Sculptural Iridescent Glass Torus Knot
    const knotGeo = new THREE.TorusKnotGeometry(
      1.38,
      0.34,
      isSoftware ? 96 : 168,
      isSoftware ? 16 : 28,
      2,
      3
    );
    const knotMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.glassTint),
      metalness: isSoftware ? 0.65 : 0.22,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 1.0,
      iridescenceIOR: 1.45,
      envMapIntensity: 1.6,
      transparent: !isSoftware,
      opacity: isSoftware ? 1 : 0.9,
    });
    const knot = new THREE.Mesh(knotGeo, knotMat);
    heroRig.add(knot);

    // 2. Inner faceted liquid-chrome core
    const coreGeo = new THREE.IcosahedronGeometry(0.76, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.metal),
      metalness: 0.96,
      roughness: 0.14,
      envMapIntensity: 1.9,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    heroRig.add(core);

    // 3. Three ultra-thin precision orbital chrome rings
    const ringMatA = new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.primary),
      emissive: new THREE.Color(palette.primary),
      emissiveIntensity: 0.65,
      metalness: 0.88,
      roughness: 0.18,
    });
    const ringMatB = new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.metal),
      metalness: 0.92,
      roughness: 0.2,
    });

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.018, 16, 120), ringMatA);
    ring1.rotation.set(Math.PI * 0.36, 0.2, 0);
    heroRig.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.012, 12, 120), ringMatB);
    ring2.rotation.set(-Math.PI * 0.28, Math.PI * 0.22, 0.1);
    heroRig.add(ring2);

    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.009, 10, 120), ringMatB);
    ring3.rotation.set(Math.PI * 0.45, -0.45, 0.2);
    heroRig.add(ring3);

    // 4. Orbiting crystal glass satellites
    const satellites: Array<{ mesh: THREE.Mesh; radius: number; speed: number; phase: number; yAmp: number }> = [];
    const satGeo = new THREE.OctahedronGeometry(0.16, 0);
    const satMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.metal),
      metalness: 0.45,
      roughness: 0.08,
      clearcoat: 1,
      emissive: new THREE.Color(palette.secondary),
      emissiveIntensity: 0.25,
    });
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(satGeo, satMat);
      const r = 2.35 + (i % 3) * 0.46;
      heroRig.add(mesh);
      satellites.push({
        mesh,
        radius: r,
        speed: 0.22 + (i % 4) * 0.07,
        phase: (i / 8) * Math.PI * 2,
        yAmp: 0.35 + (i % 3) * 0.22,
      });
    }

    // 5. Delicate depth star/dust constellation field
    const count = isSoftware ? 140 : 280;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const rad = 4.2 + Math.random() * 8.5;
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * rad;
      positions[i * 3 + 1] = Math.cos(phi) * rad * 0.65;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * rad - 2.5;
    }
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const ptsMat = new THREE.PointsMaterial({
      color: new THREE.Color(palette.primary),
      size: 0.045,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const particles = new THREE.Points(ptsGeo, ptsMat);
    scene.add(particles);

    const resizeObs = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    let rigX = CHAPTERS[0].sculpturePos[0];
    let rigY = CHAPTERS[0].sculpturePos[1];
    let rigZ = CHAPTERS[0].sculpturePos[2];
    let camX = CHAPTERS[0].camPos[0];
    let camY = CHAPTERS[0].camPos[1];
    let camZ = CHAPTERS[0].camPos[2];

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const targetCh = CHAPTERS[targetChapterRef.current] || CHAPTERS[0];

      // Silky camera & sculpture choreography per active chapter
      rigX = THREE.MathUtils.damp(rigX, targetCh.sculpturePos[0], 3.2, dt);
      rigY = THREE.MathUtils.damp(rigY, targetCh.sculpturePos[1], 3.2, dt);
      rigZ = THREE.MathUtils.damp(rigZ, targetCh.sculpturePos[2], 3.2, dt);
      camX = THREE.MathUtils.damp(camX, targetCh.camPos[0] + pointerTargetRef.current.x * 0.55, 3.0, dt);
      camY = THREE.MathUtils.damp(camY, targetCh.camPos[1] + pointerTargetRef.current.y * 0.35, 3.0, dt);
      camZ = THREE.MathUtils.damp(camZ, targetCh.camPos[2], 3.0, dt);

      heroRig.position.set(rigX, rigY + Math.sin(elapsed * 0.85) * 0.08, rigZ);
      camera.position.set(camX, camY, camZ);
      camera.lookAt(rigX * 0.4, rigY * 0.3, -0.4);

      // Choreographed multi-axis motion
      knot.rotation.x = elapsed * 0.14 + targetChapterRef.current * 0.35;
      knot.rotation.y = elapsed * 0.22 + targetChapterRef.current * 0.55;
      core.rotation.y = -elapsed * 0.3;
      core.rotation.z = elapsed * 0.18;
      ring1.rotation.z += dt * 0.16;
      ring2.rotation.x -= dt * 0.12;
      ring3.rotation.y += dt * 0.09;

      satellites.forEach((s) => {
        const a = s.phase + elapsed * s.speed;
        s.mesh.position.set(
          Math.cos(a) * s.radius,
          Math.sin(a * 1.4) * s.yAmp,
          Math.sin(a) * s.radius
        );
        s.mesh.rotation.y += dt * 0.8;
        s.mesh.rotation.x += dt * 0.4;
      });

      particles.rotation.y = elapsed * 0.025 + pointerTargetRef.current.x * 0.06;

      // Dynamic orbiting rim lights for living reflections
      rimA.position.x = -4.2 + Math.sin(elapsed * 0.55) * 1.6;
      rimB.position.y = -1.6 + Math.cos(elapsed * 0.45) * 1.4;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [palette, webglReady, reducedMotion]);

  // Smooth wheel step navigation inside the showcase (releases outer page at ends)
  const wheelLockRef = useRef(0);
  const handleWheel = (e: React.WheelEvent) => {
    const now = Date.now();
    if (Math.abs(e.deltaY) < 18) return;
    if (e.deltaY > 0 && activeIdx < CHAPTERS.length - 1) {
      if (now - wheelLockRef.current > 460) {
        wheelLockRef.current = now;
        goTo(activeIdx + 1);
      }
      e.stopPropagation();
    } else if (e.deltaY < 0 && activeIdx > 0) {
      if (now - wheelLockRef.current > 460) {
        wheelLockRef.current = now;
        goTo(activeIdx - 1);
      }
      e.stopPropagation();
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointerTargetRef.current = { x: nx, y: ny };
    setTilt({ rx: ny * 4.5, ry: nx * 6 });
  };

  const handlePointerLeave = () => {
    pointerTargetRef.current = { x: 0, y: 0 };
    setTilt({ rx: 0, ry: 0 });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      goTo(activeIdx + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      goTo(activeIdx - 1);
    }
  };

  const active = CHAPTERS[activeIdx];
  const cardTiltStyle: React.CSSProperties = reducedMotion
    ? {}
    : {
        transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: 'transform 220ms ease-out',
      };

  const cardSurfaceStyle: React.CSSProperties = {
    backgroundColor: palette.cardBg,
    borderColor: palette.cardBorder,
  };

  return (
    <div
      ref={stageRef}
      tabIndex={0}
      onWheel={handleWheel}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onKeyDown={handleKeyDown}
      className={`relative w-full overflow-hidden rounded-3xl border select-none focus:outline-none ${heightClass}`}
      style={{
        background: `radial-gradient(ellipse at 50% 35%, ${palette.bgEnd} 0%, ${palette.bg} 72%)`,
        borderColor: palette.cardBorder,
        color: palette.text,
      }}
    >
      {/* Subtle studio light glow backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: palette.primary }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-1/4 -bottom-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: palette.secondary }}
      />

      {/* Full-bleed WebGL Glass & Chrome Studio Sculpture Mount */}
      {webglReady && !reducedMotion && (
        <div
          ref={mountRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        />
      )}

      {/* Top editorial bar */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-4 sm:px-7 sm:pt-5">
        <div className="flex items-center gap-2 font-mono text-[11px] tracking-widest uppercase">
          <span style={{ color: palette.accentHex }}>{active.index}</span>
          <span style={{ color: palette.muted }}>/ 0{CHAPTERS.length}</span>
          <span style={{ color: palette.muted }}>·</span>
          <span style={{ color: palette.text }}>{active.label}</span>
        </div>
        <span
          className="hidden font-mono text-[10px] tracking-wider uppercase sm:inline"
          style={{ color: palette.muted }}
        >
          {portfolio.location || 'Interactive 3D Portfolio'}
        </span>
      </div>

      {/* Main Scroll-Driven 3D Editorial Stage */}
      <div className="relative z-10 flex h-[calc(100%-116px)] items-center px-5 py-4 sm:px-8">
        {/* 01 · Hero Intro */}
        {active.id === 'hero' && (
          <div className="mx-auto max-w-2xl text-center" style={cardTiltStyle}>
            <p
              className="font-mono text-[11px] font-semibold tracking-[0.28em] uppercase"
              style={{ color: palette.accentHex }}
            >
              Interactive 3D Portfolio
            </p>
            <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
              {portfolio.fullName || 'Your Name'}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm font-medium sm:text-base" style={{ color: palette.muted }}>
              {portfolio.headline || 'Designer & Engineer crafting thoughtful digital products.'}
            </p>
            {portfolio.openToRoles.length > 0 && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {portfolio.openToRoles.slice(0, 3).map((r) => (
                  <span
                    key={r}
                    className="rounded-lg border px-3 py-1 text-xs font-medium"
                    style={{
                      borderColor: palette.cardBorder,
                      backgroundColor: 'rgba(255,255,255,0.05)',
                    }}
                  >
                    {r}
                  </span>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => goTo(1)}
              className="mt-7 inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-bold transition-transform hover:scale-[1.03]"
              style={{ backgroundColor: palette.accentHex, color: '#050811' }}
            >
              <span>Explore Chapters</span>
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 02 · Schooling & College */}
        {active.id === 'education' && (
          <div className="ml-auto w-full max-w-xl space-y-3" style={cardTiltStyle}>
            <div className="mb-2">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest" style={{ color: palette.accentHex }}>
                02 · Foundations
              </p>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Schooling &amp; College
              </h2>
            </div>
            {educationList.length === 0 ? (
              <div className="rounded-2xl border p-5 text-xs" style={cardSurfaceStyle}>
                <p style={{ color: palette.muted }}>
                  Add your schooling and college cards in My Career to feature them inside this 3D chapter.
                </p>
              </div>
            ) : (
              <div className="max-h-[300px] space-y-2.5 overflow-y-auto pr-1">
                {educationList.map((edu) => (
                  <div key={edu.id} className="rounded-2xl border p-4 shadow-xl" style={cardSurfaceStyle}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: palette.accentHex }}>
                          {edu.level === 'school' ? 'Schooling' : edu.level === 'college' ? 'College' : 'Certification'}
                        </p>
                        <h3 className="mt-0.5 font-display text-sm font-bold text-white">{edu.institution}</h3>
                        <p className="text-xs" style={{ color: palette.muted }}>
                          {edu.degree}
                          {edu.field ? ` · ${edu.field}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px]" style={{ color: palette.muted }}>
                        {edu.startYear}–{edu.endYear || 'Present'}
                      </span>
                    </div>
                    {edu.highlights && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-300">{edu.highlights}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 03 · Featured Projects */}
        {active.id === 'projects' && (
          <div className="mr-auto w-full max-w-xl space-y-3" style={cardTiltStyle}>
            <div className="mb-2">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest" style={{ color: palette.accentHex }}>
                03 · Selected Work
              </p>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Featured Projects
              </h2>
            </div>
            {portfolio.caseStudies.length === 0 ? (
              <div className="rounded-2xl border p-5 text-xs" style={cardSurfaceStyle}>
                <p style={{ color: palette.muted }}>
                  Add your projects in the Featured Projects panel below to showcase them here.
                </p>
              </div>
            ) : (
              <div className="grid max-h-[300px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                {portfolio.caseStudies.map((cs, i) => (
                  <article key={cs.id} className="rounded-2xl border p-4 shadow-xl" style={cardSurfaceStyle}>
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span style={{ color: palette.accentHex }}>0{i + 1}</span>
                      <span className="truncate" style={{ color: palette.muted }}>{cs.company}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-sm font-bold text-white">{cs.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {cs.outcome || cs.problem}
                    </p>
                    {cs.tags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {cs.tags.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="rounded px-1.5 py-0.5 font-mono text-[9px]"
                            style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: palette.muted }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 04 · Career Experience (STRICTLY ZERO SALARY) */}
        {active.id === 'experience' && (
          <div className="ml-auto w-full max-w-xl space-y-3" style={cardTiltStyle}>
            <div className="mb-2">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest" style={{ color: palette.accentHex }}>
                04 · Track Record
              </p>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Career Journey
              </h2>
            </div>
            {offices.length === 0 ? (
              <div className="rounded-2xl border p-5 text-xs" style={cardSurfaceStyle}>
                <p style={{ color: palette.muted }}>
                  Add your roles in My Career to render your interactive timeline here.
                </p>
              </div>
            ) : (
              <div className="max-h-[300px] space-y-2.5 overflow-y-auto pr-1">
                {offices.map((m, idx) => (
                  <div key={`${m.company}-${idx}`} className="rounded-2xl border p-4 shadow-xl" style={cardSurfaceStyle}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-white">{m.role}</h3>
                        <p className="text-xs" style={{ color: palette.accentHex }}>
                          {m.company}
                          {m.location ? ` · ${m.location}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px]" style={{ color: palette.muted }}>
                        {m.startDate}–{m.isCurrent ? 'Present' : m.endDate || 'Present'}
                      </span>
                    </div>
                    {m.skills.length > 0 && (
                      <p className="mt-2 font-mono text-[10px]" style={{ color: palette.muted }}>
                        {m.skills.slice(0, 5).join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 05 · Skills & Public Profile */}
        {active.id === 'contact' && (
          <div className="mx-auto w-full max-w-2xl rounded-3xl border p-6 text-center shadow-2xl sm:p-7" style={{ ...cardSurfaceStyle, ...cardTiltStyle }}>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest" style={{ color: palette.accentHex }}>
              05 · Core Stack &amp; Availability
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
              {portfolio.fullName}
            </h2>
            {portfolio.location && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs" style={{ color: palette.muted }}>
                <MapPin className="h-3.5 w-3.5" />
                <span>{portfolio.location}</span>
              </p>
            )}
            <p className="mx-auto mt-3 max-w-lg text-xs leading-relaxed text-slate-300 sm:text-sm">
              {portfolio.summary}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {portfolio.skills.slice(0, 12).map((sk) => (
                <span
                  key={sk}
                  className="rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                  style={{
                    borderColor: palette.cardBorder,
                    backgroundColor: 'rgba(255,255,255,0.04)',
                  }}
                >
                  {sk}
                </span>
              ))}
            </div>
            {portfolio.portfolioUrl && (
              <a
                href={portfolio.portfolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
                style={{ backgroundColor: palette.accentHex, color: '#050811' }}
              >
                <span>Visit External Site</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Sleek Bottom Chapter Dock (zero backdrop-filter directly over WebGL) */}
      <div className="relative z-10 flex items-center justify-center px-4 pb-3.5">
        <div
          className="inline-flex items-center gap-1 rounded-2xl border p-1 shadow-xl"
          style={cardSurfaceStyle}
        >
          <button
            type="button"
            disabled={activeIdx === 0}
            onClick={() => goTo(activeIdx - 1)}
            aria-label="Previous chapter"
            className="rounded-xl p-1.5 text-slate-300 hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {CHAPTERS.map((ch, idx) => {
            const Icon = ch.icon;
            const isAct = idx === activeIdx;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => goTo(idx)}
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors"
                style={
                  isAct
                    ? { backgroundColor: palette.accentHex, color: '#050811' }
                    : { color: palette.muted }
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{ch.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            disabled={activeIdx === CHAPTERS.length - 1}
            onClick={() => goTo(activeIdx + 1)}
            aria-label="Next chapter"
            className="rounded-xl p-1.5 text-slate-300 hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
