import { useEffect, useRef } from 'react';

interface ConfettiProps {
  activeKey: number | string | null;
  grand?: boolean;
}

const COLORS = ['#f0cb72', '#d6a23e', '#4bc986', '#f6efe2', '#e2584b', '#69c8f2'];

export function Confetti({ activeKey, grand = false }: ConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!activeKey) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);

    const count = grand ? 150 : 90;
    const particles = Array.from({ length: count }, () => ({
      x: w * 0.5 + (Math.random() - 0.5) * w * 0.4,
      y: h * 0.25 + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * (grand ? 13 : 9),
      vy: -Math.random() * 8 - 4,
      size: Math.random() * 8 + 4,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.22,
      life: 1,
    }));

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.24;
        p.vx *= 0.99;
        p.rot += p.vrot;
        p.life -= 0.008;
        if (p.life > 0 && p.y < h + 40) {
          alive++;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
          ctx.restore();
        }
      }
      if (alive > 0) rafId = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeKey, grand]);

  return <canvas ref={canvasRef} className="confetti-canvas" aria-hidden="true" />;
}
