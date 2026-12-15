import React, { useEffect, useRef } from 'react';
import { Skull } from 'lucide-react';
import type { Team } from '@shared/types';

export interface ActiveEffect {
  id: number;
  type: 'confetti' | 'assassin';
  winner?: Team;
}

interface GameEffectsOverlayProps {
  effect: ActiveEffect | null;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  opacity: number;
}

export const GameEffectsOverlay: React.FC<GameEffectsOverlayProps> = ({ effect }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!effect || effect.type !== 'confetti') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const palette =
      effect.winner === 'red'
        ? ['#ff2e54', '#fb7185', '#facc15', '#ffffff', '#f43f5e']
        : ['#00b4ff', '#38bdf8', '#facc15', '#ffffff', '#6366f1'];

    const count = 110;
    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const fromLeft = i % 2 === 0;
      const startX = fromLeft
        ? window.innerWidth * (0.1 + Math.random() * 0.25)
        : window.innerWidth * (0.65 + Math.random() * 0.25);
      return {
        x: startX,
        y: window.innerHeight * (0.25 + Math.random() * 0.2),
        vx: (fromLeft ? 1 : -1) * (2.5 + Math.random() * 6.5) + (Math.random() - 0.5) * 4,
        vy: -(5 + Math.random() * 8),
        size: 6 + Math.random() * 6,
        color: palette[Math.floor(Math.random() * palette.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        opacity: 1,
      };
    });

    let rafId = 0;
    const start = performance.now();
    const duration = 3400;

    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      const fade = elapsed > 2300 ? Math.max(0, 1 - (elapsed - 2300) / (duration - 2300)) : 1;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22; // gravity
        p.vx *= 0.99;
        p.rotation += p.vRot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.opacity * fade;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }

      if (elapsed < duration) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [effect]);

  if (!effect) return null;

  if (effect.type === 'confetti') {
    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 w-full h-full"
      />
    );
  }

  return (
    <div
      key={effect.id}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center animate-assassin-flash"
      style={{
        background:
          'radial-gradient(circle at center, rgba(168,85,247,0.38) 0%, rgba(127,29,29,0.55) 55%, rgba(6,8,17,0.88) 100%)',
      }}
    >
      <div className="flex flex-col items-center gap-2 animate-cardPop">
        <div className="w-24 h-24 rounded-full bg-purple-950/90 border-2 border-purple-400 shadow-[0_0_50px_rgba(168,85,247,0.8)] flex items-center justify-center">
          <Skull className="w-12 h-12 text-purple-200" />
        </div>
        <span className="font-display font-bold text-2xl sm:text-3xl tracking-widest uppercase text-purple-100 drop-shadow-[0_2px_12px_rgba(168,85,247,0.9)]">
          УБИВЦЯ!
        </span>
      </div>
    </div>
  );
};
