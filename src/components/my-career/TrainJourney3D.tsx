import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  Gauge,
  MapPin,
  Pause,
  Play,
  Sparkles,
  TrainFront,
} from 'lucide-react';
import type { PublicPortfolio } from '../../types/career';

export type TrainPortfolioData = Pick<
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

type CameraPreset = 'side' | 'skyline' | 'front';
type TrainSpeed = 'slow' | 'cruise' | 'express';

interface StationStop {
  id: string;
  label: string;
  role: string;
  period: string;
  location: string;
  skills: string[];
  accent: string;
  z: number;
  isNext?: boolean;
}

const SPEED_FACTORS: Record<TrainSpeed, number> = {
  slow: 0.45,
  cruise: 1,
  express: 1.9,
};

function makeWindowTexture(seed: number, primaryHex: string, secondaryHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070b18';
    ctx.fillRect(0, 0, 128, 256);

    const cols = 6;
    const rows = 18;
    const padX = 8;
    const padY = 6;
    const cellW = (128 - padX * 2) / cols;
    const cellH = (256 - padY * 2) / rows;
    let s = seed * 16807 % 2147483647;
    const rand = () => {
      s = (s * 48271) % 2147483647;
      return (s - 1) / 2147483646;
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const roll = rand();
        if (roll > 0.42) {
          ctx.fillStyle =
            roll > 0.88
              ? primaryHex
              : roll > 0.72
                ? secondaryHex
                : roll > 0.56
                  ? 'rgba(255, 224, 150, 0.82)'
                  : 'rgba(120, 175, 255, 0.45)';
          ctx.fillRect(
            padX + c * cellW + 2,
            padY + r * cellH + 2,
            cellW - 4,
            cellH - 5
          );
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeStationSignTexture(
  company: string,
  role: string,
  period: string,
  accent: string,
  isNext?: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep glass card background
    const grad = ctx.createLinearGradient(0, 0, 512, 192);
    grad.addColorStop(0, '#071124');
    grad.addColorStop(1, '#0e1d3a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 192);

    // Glowing border
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 182);

    // Accent strip top
    ctx.fillStyle = accent;
    ctx.fillRect(5, 5, 502, 10);

    // Station label eyebrow
    ctx.fillStyle = accent;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(isNext ? 'NEXT DESTINATION' : 'CAREER STATION', 28, 46);

    // Real company name (auto-fit)
    ctx.fillStyle = '#FFFFFF';
    const displayCompany = company.length > 22 ? `${company.slice(0, 21)}…` : company;
    ctx.font = displayCompany.length > 15 ? 'bold 34px sans-serif' : 'bold 42px sans-serif';
    ctx.fillText(displayCompany, 28, 100);

    // Role
    ctx.fillStyle = '#CBD5E1';
    const displayRole = role.length > 34 ? `${role.slice(0, 33)}…` : role;
    ctx.font = '22px sans-serif';
    ctx.fillText(displayRole, 28, 138);

    // Period
    ctx.fillStyle = '#94A3B8';
    ctx.font = '19px monospace';
    ctx.fillText(period, 28, 168);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStarfieldTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#040712';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 240; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = Math.random() * 1.4 + 0.3;
      const alpha = 0.35 + Math.random() * 0.65;
      ctx.fillStyle = i % 7 === 0 ? `rgba(110,220,255,${alpha})` : `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function TrainJourney3D({
  portfolio,
  heightClass = 'h-[520px] sm:h-[600px]',
}: {
  portfolio: TrainPortfolioData;
  heightClass?: string;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglOk, setWebglOk] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedMode, setSpeedMode] = useState<TrainSpeed>('cruise');
  const [cameraMode, setCameraMode] = useState<CameraPreset>('side');
  const [activeStationIdx, setActiveStationIdx] = useState(0);

  const controlsRef = useRef({
    isPlaying: true,
    speedMode: 'cruise' as TrainSpeed,
    cameraMode: 'side' as CameraPreset,
    targetZ: 0,
    manualJump: false,
  });

  const stations = useMemo<StationStop[]>(() => {
    const spacing = 36;
    const valid = portfolio.milestones.filter(
      (m) => m.company && m.company.trim().length > 0
    );
    const list: StationStop[] = valid.map((m, idx) => ({
      id: `st-${idx}-${m.company}`,
      label: m.company,
      role: m.role,
      period: `${m.startDate} – ${m.isCurrent ? 'Present' : m.endDate || 'Present'}`,
      location: m.location || portfolio.location || 'India',
      skills: m.skills?.slice(0, 6) || [],
      accent: m.accentColor || (idx % 2 === 0 ? '#36E0D0' : '#4DA3FF'),
      z: -idx * spacing,
    }));

    const nextRole =
      portfolio.openToRoles?.[0] || portfolio.headline?.split('·')[0]?.trim() || 'Next Big Role';
    list.push({
      id: 'st-next',
      label: 'Next Stop',
      role: nextRole,
      period: 'Open to Opportunities',
      location: portfolio.location || 'Remote / Hybrid',
      skills: portfolio.skills?.slice(0, 6) || [],
      accent: '#55E6A5',
      z: -list.length * spacing,
      isNext: true,
    });
    return list;
  }, [portfolio]);

  const stationsRef = useRef(stations);
  stationsRef.current = stations;

  useEffect(() => {
    controlsRef.current.isPlaying = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    controlsRef.current.speedMode = speedMode;
  }, [speedMode]);

  useEffect(() => {
    controlsRef.current.cameraMode = cameraMode;
  }, [cameraMode]);

  const handleJumpToStation = (idx: number) => {
    setActiveStationIdx(idx);
    const target = stations[idx];
    if (target) {
      controlsRef.current.targetZ = target.z;
      controlsRef.current.manualJump = true;
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglOk(false);
      return;
    }

    const gl = renderer.getContext();
    const debugExt = gl?.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugExt ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040714');
    scene.fog = new THREE.FogExp2('#070d21', 0.0082);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 420);
    camera.position.set(17, 7.5, 16);

    const disposables: Array<{ dispose: () => void }> = [];
    const trackDisp = <T extends { dispose: () => void }>(obj: T): T => {
      disposables.push(obj);
      return obj;
    };

    // Lighting — nighttime city neon aesthetic
    const hemi = new THREE.HemisphereLight('#5c8dff', '#081226', 0.65);
    scene.add(hemi);
    const moonDir = new THREE.DirectionalLight('#b7d5ff', 1.1);
    moonDir.position.set(-28, 42, 18);
    scene.add(moonDir);
    const neonRim = new THREE.DirectionalLight('#36e0d0', 0.75);
    neonRim.position.set(24, 14, -20);
    scene.add(neonRim);

    // Track length covering all stations + runway buffer
    const trackStartZ = 45;
    const trackEndZ = -(stationsRef.current.length * 36 + 75);
    const trackLength = trackStartZ - trackEndZ;
    const trackCenterZ = (trackStartZ + trackEndZ) / 2;

    // Starry sky sphere
    const skyTex = trackDisp(makeStarfieldTexture());
    const skyMat = trackDisp(
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    const skyMesh = new THREE.Mesh(trackDisp(new THREE.SphereGeometry(260, 24, 16)), skyMat);
    scene.add(skyMesh);

    // Glowing moon orb
    const moonMat = trackDisp(
      new THREE.MeshBasicMaterial({ color: '#dbeafe', fog: false })
    );
    const moon = new THREE.Mesh(trackDisp(new THREE.SphereGeometry(9, 20, 20)), moonMat);
    moon.position.set(-70, 56, -155);
    scene.add(moon);

    // Distant night floor / city street plane
    const groundMat = trackDisp(
      new THREE.MeshStandardMaterial({ color: '#050914', roughness: 0.9, metalness: 0.1 })
    );
    const ground = new THREE.Mesh(
      trackDisp(new THREE.PlaneGeometry(360, trackLength + 240)),
      groundMat
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -8, trackCenterZ);
    scene.add(ground);

    // Elevated viaduct deck
    const deckMat = trackDisp(
      new THREE.MeshStandardMaterial({ color: '#11192c', roughness: 0.65, metalness: 0.35 })
    );
    const deck = new THREE.Mesh(
      trackDisp(new THREE.BoxGeometry(5.6, 0.9, trackLength)),
      deckMat
    );
    deck.position.set(0, -0.45, trackCenterZ);
    scene.add(deck);

    // Glowing cyan & blue edge rails
    const cyanNeonMat = trackDisp(
      new THREE.MeshBasicMaterial({ color: '#36E0D0' })
    );
    const blueNeonMat = trackDisp(
      new THREE.MeshBasicMaterial({ color: '#4DA3FF' })
    );
    const railGeo = trackDisp(new THREE.BoxGeometry(0.16, 0.14, trackLength));
    const railL = new THREE.Mesh(railGeo, cyanNeonMat);
    railL.position.set(-1.1, 0.08, trackCenterZ);
    scene.add(railL);
    const railR = new THREE.Mesh(railGeo, blueNeonMat);
    railR.position.set(1.1, 0.08, trackCenterZ);
    scene.add(railR);

    // Glowing viaduct edge strips
    const stripGeo = trackDisp(new THREE.BoxGeometry(0.08, 0.12, trackLength));
    const stripL = new THREE.Mesh(stripGeo, blueNeonMat);
    stripL.position.set(-2.82, -0.1, trackCenterZ);
    scene.add(stripL);
    const stripR = new THREE.Mesh(stripGeo, cyanNeonMat);
    stripR.position.set(2.82, -0.1, trackCenterZ);
    scene.add(stripR);

    // Support pillars & overhead neon gantry arches
    const pillarMat = trackDisp(
      new THREE.MeshStandardMaterial({ color: '#162038', roughness: 0.7, metalness: 0.25 })
    );
    const pillarGeo = trackDisp(new THREE.BoxGeometry(1.1, 7.6, 1.3));
    const archSideGeo = trackDisp(new THREE.BoxGeometry(0.14, 5.2, 0.14));
    const archTopGeo = trackDisp(new THREE.BoxGeometry(5.74, 0.14, 0.14));
    const sleeperGeo = trackDisp(new THREE.BoxGeometry(2.8, 0.08, 0.35));
    const sleeperMat = trackDisp(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 }));

    for (let z = trackStartZ; z >= trackEndZ; z -= 18) {
      const pL = new THREE.Mesh(pillarGeo, pillarMat);
      pL.position.set(-1.5, -4.6, z);
      scene.add(pL);
      const pR = new THREE.Mesh(pillarGeo, pillarMat);
      pR.position.set(1.5, -4.6, z);
      scene.add(pR);

      // Overhead catenary arch with subtle neon top bar
      const aL = new THREE.Mesh(archSideGeo, pillarMat);
      aL.position.set(-2.8, 2.55, z);
      scene.add(aL);
      const aR = new THREE.Mesh(archSideGeo, pillarMat);
      aR.position.set(2.8, 2.55, z);
      scene.add(aR);
      const aT = new THREE.Mesh(
        archTopGeo,
        Math.abs(z) % 36 === 0 ? cyanNeonMat : blueNeonMat
      );
      aT.position.set(0, 5.15, z);
      scene.add(aT);
    }

    for (let z = trackStartZ; z >= trackEndZ; z -= 2.4) {
      const sl = new THREE.Mesh(sleeperGeo, sleeperMat);
      sl.position.set(0, 0.02, z);
      scene.add(sl);
    }

    // Procedural nighttime city skyline skyscrapers lining both sides
    const winTexA = trackDisp(makeWindowTexture(11, '#36E0D0', '#4DA3FF'));
    const winTexB = trackDisp(makeWindowTexture(29, '#60a5fa', '#a78bfa'));
    const winTexC = trackDisp(makeWindowTexture(47, '#55E6A5', '#38bdf8'));
    const bldgMats = [winTexA, winTexB, winTexC].map((tex) =>
      trackDisp(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#9ec5ff'),
          emissiveIntensity: 0.72,
          roughness: 0.45,
          metalness: 0.35,
        })
      )
    );
    const roofGlowMat = trackDisp(new THREE.MeshBasicMaterial({ color: '#36E0D0' }));
    const boxGeoUnit = trackDisp(new THREE.BoxGeometry(1, 1, 1));

    let seed = 12345;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let z = trackStartZ + 12; z >= trackEndZ - 24; z -= 11) {
      for (const side of [-1, 1]) {
        const layers = isSoftwareGl ? 1 : 2;
        for (let layer = 0; layer < layers; layer++) {
          const w = 5.5 + rand() * 8.5;
          const d = 6 + rand() * 8;
          const h = 14 + rand() * (layer === 0 ? 32 : 54);
          const x = side * (16 + layer * 16 + rand() * 11);
          const mat = bldgMats[Math.floor(rand() * bldgMats.length)];
          const b = new THREE.Mesh(boxGeoUnit, mat);
          b.scale.set(w, h, d);
          b.position.set(x, -8 + h / 2, z + (rand() - 0.5) * 4);
          scene.add(b);

          // Subtle roof neon cap on select towers
          if (rand() > 0.58) {
            const cap = new THREE.Mesh(boxGeoUnit, roofGlowMat);
            cap.scale.set(w * 0.7, 0.25, d * 0.7);
            cap.position.set(x, -8 + h + 0.15, b.position.z);
            scene.add(cap);
          }
        }
      }
    }

    // Company Station Platforms + Glowing Billboards
    const platformMat = trackDisp(
      new THREE.MeshStandardMaterial({ color: '#14223d', roughness: 0.45, metalness: 0.4 })
    );
    const canopyMat = trackDisp(
      new THREE.MeshStandardMaterial({
        color: '#0e1d36',
        emissive: '#0c2748',
        emissiveIntensity: 0.5,
        roughness: 0.3,
        metalness: 0.5,
      })
    );

    stationsRef.current.forEach((st) => {
      const grp = new THREE.Group();
      grp.position.set(0, 0, st.z);

      const accentMat = trackDisp(new THREE.MeshBasicMaterial({ color: st.accent }));

      // Platform deck right side
      const plat = new THREE.Mesh(trackDisp(new THREE.BoxGeometry(5.2, 0.65, 16)), platformMat);
      plat.position.set(-5.3, -0.1, 0);
      grp.add(plat);

      // Platform edge neon bar
      const edge = new THREE.Mesh(trackDisp(new THREE.BoxGeometry(0.14, 0.14, 16)), accentMat);
      edge.position.set(-2.72, 0.25, 0);
      grp.add(edge);

      // Canopy roof + columns
      const canopy = new THREE.Mesh(trackDisp(new THREE.BoxGeometry(4.8, 0.25, 13.5)), canopyMat);
      canopy.position.set(-5.4, 4.1, 0);
      grp.add(canopy);
      for (const cz of [-5, 0, 5]) {
        const col = new THREE.Mesh(trackDisp(new THREE.CylinderGeometry(0.12, 0.12, 4, 8)), pillarMat);
        col.position.set(-6.9, 2.05, cz);
        grp.add(col);
      }

      // Company billboard sign facing camera side (high-DPI canvas texture)
      const signTex = trackDisp(
        makeStationSignTexture(st.label, st.role, st.period, st.accent, st.isNext)
      );
      const signMat = trackDisp(
        new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
      );
      const sign = new THREE.Mesh(trackDisp(new THREE.PlaneGeometry(9.6, 3.6)), signMat);
      sign.position.set(-4.2, 6.2, 0);
      sign.rotation.y = Math.PI / 5;
      grp.add(sign);

      // Station beacon light
      if (!isSoftwareGl) {
        const pLight = new THREE.PointLight(st.accent, 28, 22, 1.5);
        pLight.position.set(-4.5, 4.5, 0);
        grp.add(pLight);
      }

      scene.add(grp);
    });

    // === Composite Multi-Part Neon Express Train ===
    const trainGroup = new THREE.Group();
    const hullMat = trackDisp(
      new THREE.MeshStandardMaterial({ color: '#101d35', roughness: 0.24, metalness: 0.72 })
    );
    const noseMat = trackDisp(
      new THREE.MeshStandardMaterial({ color: '#1d2f52', roughness: 0.2, metalness: 0.8 })
    );
    const glassMat = trackDisp(
      new THREE.MeshBasicMaterial({ color: '#7dd3fc' })
    );
    const warmWindowMat = trackDisp(
      new THREE.MeshBasicMaterial({ color: '#e0f2fe' })
    );
    const wheelMat = trackDisp(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.85 })
    );
    const headlampMat = trackDisp(
      new THREE.MeshBasicMaterial({ color: '#fef9c3' })
    );
    const beamMat = trackDisp(
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    );

    const wheels: THREE.Mesh[] = [];
    const wheelGeo = trackDisp(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 14));
    wheelGeo.rotateZ(Math.PI / 2);

    const addBogies = (parent: THREE.Group, zOffsets: number[]) => {
      zOffsets.forEach((bz) => {
        const bogieFrame = new THREE.Mesh(
          trackDisp(new THREE.BoxGeometry(2.2, 0.26, 1.9)),
          wheelMat
        );
        bogieFrame.position.set(0, 0.44, bz);
        parent.add(bogieFrame);
        for (const wz of [-0.62, 0.62]) {
          for (const wx of [-1.05, 1.05]) {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.position.set(wx, 0.36, bz + wz);
            parent.add(w);
            wheels.push(w);
          }
        }
      });
    };

    // Locomotive (facing -Z along the track)
    const loco = new THREE.Group();
    const locoBody = new THREE.Mesh(trackDisp(new THREE.BoxGeometry(2.6, 2.15, 7.6)), hullMat);
    locoBody.position.set(0, 1.72, 0);
    loco.add(locoBody);

    // Aerodynamic rounded nose facing -Z
    const nose = new THREE.Mesh(trackDisp(new THREE.ConeGeometry(1.65, 3.2, 8)), noseMat);
    nose.rotation.x = -Math.PI / 2;
    nose.scale.set(0.86, 1, 0.72);
    nose.position.set(0, 1.52, -5.2);
    loco.add(nose);

    // Windshield visor
    const windshield = new THREE.Mesh(trackDisp(new THREE.BoxGeometry(2.15, 0.68, 0.9)), glassMat);
    windshield.position.set(0, 2.26, -3.55);
    windshield.rotation.x = 0.42;
    loco.add(windshield);

    // Glowing cyan/blue side racing stripes
    const stripeGeo = trackDisp(new THREE.BoxGeometry(0.08, 0.16, 7.7));
    const sL = new THREE.Mesh(stripeGeo, cyanNeonMat);
    sL.position.set(-1.33, 1.32, 0);
    loco.add(sL);
    const sR = new THREE.Mesh(stripeGeo, blueNeonMat);
    sR.position.set(1.33, 1.32, 0);
    loco.add(sR);

    // Roof vent & glowing pantograph bar
    const roofPod = new THREE.Mesh(trackDisp(new THREE.BoxGeometry(1.5, 0.32, 3.4)), noseMat);
    roofPod.position.set(0, 2.95, 0.8);
    loco.add(roofPod);

    // Dual headlights + additive light cones
    for (const hx of [-0.72, 0.72]) {
      const lamp = new THREE.Mesh(trackDisp(new THREE.SphereGeometry(0.18, 12, 12)), headlampMat);
      lamp.position.set(hx, 1.15, -5.65);
      loco.add(lamp);

      const beam = new THREE.Mesh(trackDisp(new THREE.ConeGeometry(1.9, 14, 16, 1, true)), beamMat);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(hx, 1.0, -12.6);
      loco.add(beam);
    }

    if (!isSoftwareGl) {
      const headLight = new THREE.PointLight('#fef08a', 32, 26, 1.4);
      headLight.position.set(0, 1.8, -7.5);
      loco.add(headLight);
    }

    addBogies(loco, [-2.2, 2.2]);
    trainGroup.add(loco);

    // 3 Glowing Passenger Carriages trailing behind (+Z)
    for (let c = 1; c <= 3; c++) {
      const car = new THREE.Group();
      const cz = c * 8.6;
      const body = new THREE.Mesh(trackDisp(new THREE.BoxGeometry(2.55, 2.1, 7.6)), hullMat);
      body.position.set(0, 1.7, 0);
      car.add(body);

      // Glowing panoramic window bands on both sides
      const winBandGeo = trackDisp(new THREE.BoxGeometry(0.08, 0.62, 6.2));
      const wL = new THREE.Mesh(winBandGeo, warmWindowMat);
      wL.position.set(-1.3, 1.98, 0);
      car.add(wL);
      const wR = new THREE.Mesh(winBandGeo, warmWindowMat);
      wR.position.set(1.3, 1.98, 0);
      car.add(wR);

      // Neon lower trim
      const trimGeo = trackDisp(new THREE.BoxGeometry(0.08, 0.14, 7.5));
      const tL = new THREE.Mesh(trimGeo, c % 2 === 0 ? blueNeonMat : cyanNeonMat);
      tL.position.set(-1.3, 1.15, 0);
      car.add(tL);
      const tR = new THREE.Mesh(trimGeo, c % 2 === 0 ? cyanNeonMat : blueNeonMat);
      tR.position.set(1.3, 1.15, 0);
      car.add(tR);

      // Coupler connector
      const coupler = new THREE.Mesh(trackDisp(new THREE.BoxGeometry(1.1, 0.9, 1.1)), wheelMat);
      coupler.position.set(0, 1.3, -4.3);
      car.add(coupler);

      addBogies(car, [-2.2, 2.2]);
      car.position.z = cz;
      trainGroup.add(car);
    }

    // Start train slightly before first station
    let trainZ = 18;
    const minTrainZ = -(Math.max(0, stationsRef.current.length - 1) * 36 + 10);
    const maxTrainZ = 18;
    trainGroup.position.set(0, 0, trainZ);
    scene.add(trainGroup);

    // Handle resize cleanly
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop
    let rafId = 0;
    let lastTime = performance.now();
    let lastUiIdx = -1;
    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const { isPlaying: playing, speedMode: sp, cameraMode: camMode } = controlsRef.current;

      if (controlsRef.current.manualJump) {
        const diff = controlsRef.current.targetZ - trainZ;
        trainZ += diff * Math.min(1, dt * 4.2);
        if (Math.abs(diff) < 0.35) {
          controlsRef.current.manualJump = false;
        }
      } else if (playing) {
        trainZ -= dt * 7.8 * SPEED_FACTORS[sp];
        if (trainZ < minTrainZ) {
          trainZ = maxTrainZ;
        }
      }

      trainGroup.position.z = trainZ;
      trainGroup.position.y = Math.sin(now * 0.008) * 0.025;

      // Spin wheels when moving
      if (playing || controlsRef.current.manualJump) {
        const rotDelta = dt * 6.5 * SPEED_FACTORS[sp];
        for (const w of wheels) {
          w.rotation.x -= rotDelta;
        }
      }

      // Compute nearest station for active HUD highlight
      const stList = stationsRef.current;
      let nearestIdx = 0;
      let nearestDist = Infinity;
      stList.forEach((s, i) => {
        const d = Math.abs(s.z - trainZ);
        if (d < nearestDist) {
          nearestDist = d;
          nearestIdx = i;
        }
      });
      if (nearestIdx !== lastUiIdx) {
        lastUiIdx = nearestIdx;
        setActiveStationIdx(nearestIdx);
      }

      // Camera presets smoothly tracking train
      if (camMode === 'side') {
        desiredCamPos.set(16.5, 6.8, trainZ + 11.5);
        desiredLookAt.set(-1.5, 2.2, trainZ - 5);
      } else if (camMode === 'skyline') {
        desiredCamPos.set(27, 16.5, trainZ + 22);
        desiredLookAt.set(-3, 2.4, trainZ - 12);
      } else {
        desiredCamPos.set(5.5, 4.2, trainZ - 21);
        desiredLookAt.set(-1, 1.8, trainZ + 2);
      }

      camera.position.lerp(desiredCamPos, Math.min(1, dt * 3.8));
      camera.lookAt(desiredLookAt);

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [stations]);

  const activeStation = stations[activeStationIdx] ?? stations[0];

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-white/[0.1] bg-[#040714] ${heightClass}`}>
      {webglOk ? (
        <div ref={mountRef} className="h-full w-full" />
      ) : (
        <div className="flex h-full flex-col justify-center gap-4 bg-gradient-to-b from-[#060b1d] via-[#0b1530] to-[#050914] p-6">
          <p className="font-display text-lg font-bold text-white">Night Express Career Line</p>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {stations.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                onClick={() => handleJumpToStation(idx)}
                className={`min-w-[180px] rounded-xl border p-3.5 text-left transition-colors ${
                  idx === activeStationIdx
                    ? 'border-[#36E0D0] bg-[#36E0D0]/12'
                    : 'border-white/10 bg-[#0d162a]'
                }`}
              >
                <p className="font-display text-sm font-bold text-white">{st.label}</p>
                <p className="mt-0.5 text-xs text-slate-300">{st.role}</p>
                <p className="mt-1 font-mono text-[10px] text-slate-400">{st.period}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Top Overlay: Title + Playback & Camera Controls */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 bg-gradient-to-b from-[#040714]/85 via-[#040714]/40 to-transparent p-3.5 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/10 bg-[#070d1f]/80 px-3 py-1.5 backdrop-blur-md">
          <TrainFront className="h-4 w-4 text-[#36E0D0]" />
          <div className="leading-tight">
            <p className="font-display text-xs font-bold text-white">
              {portfolio.fullName || 'Career Express'} — Neon Rail 3D
            </p>
            <p className="text-[10px] text-slate-400">
              {Math.max(0, stations.length - 1)} company stations · night skyline
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-[#070d1f]/85 px-2.5 text-[11px] font-semibold text-white backdrop-blur-md hover:border-[#36E0D0]/50"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5 text-[#36E0D0]" /> : <Play className="h-3.5 w-3.5 text-[#55E6A5]" />}
            <span>{isPlaying ? 'Pause' : 'Run Train'}</span>
          </button>

          <div className="inline-flex items-center rounded-lg border border-white/12 bg-[#070d1f]/85 p-0.5 text-[10px] backdrop-blur-md">
            <Gauge className="mx-1.5 h-3 w-3 text-slate-400" />
            {(['slow', 'cruise', 'express'] as TrainSpeed[]).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeedMode(sp)}
                className={`rounded-md px-2 py-1 font-semibold capitalize transition-colors ${
                  speedMode === sp ? 'bg-[#36E0D0] text-[#040714]' : 'text-slate-300 hover:text-white'
                }`}
              >
                {sp}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-white/12 bg-[#070d1f]/85 p-0.5 text-[10px] backdrop-blur-md">
            <Camera className="mx-1.5 h-3 w-3 text-slate-400" />
            {([
              { id: 'side', label: 'Side' },
              { id: 'skyline', label: 'Skyline' },
              { id: 'front', label: 'Front' },
            ] as const).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraMode(cam.id)}
                className={`rounded-md px-2 py-1 font-semibold transition-colors ${
                  cameraMode === cam.id ? 'bg-[#4DA3FF] text-[#040714]' : 'text-slate-300 hover:text-white'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Overlay: Active Station Card + Station Jump Bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-[#040714]/92 via-[#040714]/65 to-transparent p-3.5 sm:p-4">
        {activeStation && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#070d1f]/85 px-3.5 py-2.5 backdrop-blur-md">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {activeStation.isNext ? (
                  <Sparkles className="h-3.5 w-3.5 text-[#55E6A5]" />
                ) : (
                  <MapPin className="h-3.5 w-3.5" style={{ color: activeStation.accent }} />
                )}
                <span className="truncate font-display text-sm font-bold text-white">
                  {activeStation.label}
                </span>
                <span className="font-mono text-[10px] text-slate-400">{activeStation.period}</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-300">
                {activeStation.role}
                {activeStation.location ? ` · ${activeStation.location}` : ''}
              </p>
            </div>

            {activeStation.skills.length > 0 && (
              <div className="hidden flex-wrap gap-1.5 sm:flex">
                {activeStation.skills.slice(0, 4).map((sk) => (
                  <span
                    key={sk}
                    className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-slate-200"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Station Jump Pills */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {stations.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => handleJumpToStation(idx)}
              className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                idx === activeStationIdx
                  ? 'border-[#36E0D0] bg-[#36E0D0]/20 text-white'
                  : 'border-white/10 bg-[#070d1f]/75 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {st.isNext ? 'Next Stop' : st.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
