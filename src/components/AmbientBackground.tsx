import { useEffect, useRef } from 'react';

interface AmbientBackgroundProps {
  reducedMotion: boolean;
}

export function AmbientBackground({ reducedMotion }: AmbientBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    interface Star {
      x: number;
      y: number;
      r: number;
      vx: number;
      vy: number;
      alpha: number;
      hue: string;
    }

    const palette = ['77,163,255', '54,224,208', '85,230,165', '146,117,255'];
    let particles: Star[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(44, Math.max(18, Math.floor((width * height) / 38000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.4 + 0.5,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -Math.random() * 0.14 - 0.04,
        alpha: Math.random() * 0.3 + 0.08,
        hue: palette[Math.floor(Math.random() * palette.length)],
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -10) {
            p.y = height + 10;
            p.x = Math.random() * width;
          }
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue}, ${p.alpha})`;
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    resize();
    draw();
    window.addEventListener('resize', resize);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Soft radial atmosphere */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 45% at 18% 12%, rgba(77,163,255,0.10) 0%, transparent 70%), radial-gradient(50% 40% at 86% 18%, rgba(146,117,255,0.09) 0%, transparent 68%), radial-gradient(45% 45% at 62% 92%, rgba(54,224,208,0.06) 0%, transparent 72%)',
        }}
      />
      {/* Drifting subtle hairline grid */}
      <div className="subtle-grid-drift absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_80%)]" />
      {/* Subtle particle canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 opacity-80" />
    </div>
  );
}
