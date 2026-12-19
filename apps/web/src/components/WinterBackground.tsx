import React, { useEffect, useMemo, useRef, useState } from 'react';

export type BackgroundVariant = 'home' | 'plan' | 'radar' | 'recovery' | 'results';

interface Props {
  variant: BackgroundVariant;
}

function CrystalSnowflake({
  className,
  size = 420,
  opacity = 0.14,
  style,
}: {
  className?: string;
  size?: number;
  opacity?: number;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      className={className}
      style={{ opacity, ...style }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`iceFlake-${size}`} x1="0" y1="0" x2="200" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CFE8FF" />
          <stop offset="50%" stopColor="#5EEAD4" />
          <stop offset="100%" stopColor="#9DA8FF" />
        </linearGradient>
      </defs>
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <g key={deg} transform={`rotate(${deg} 100 100)`}>
          <path
            d="M100 14 L108 42 L100 66 L92 42 Z"
            fill={`url(#iceFlake-${size})`}
            fillOpacity="0.35"
            stroke="#CFE8FF"
            strokeWidth="1.2"
          />
          <line x1="100" y1="16" x2="100" y2="100" stroke="#E0F2FF" strokeWidth="2" />
          <path d="M100 34 L76 22 M100 34 L124 22" stroke="#9CEEFF" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M100 50 L68 42 M100 50 L132 42" stroke="#5EEAD4" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M100 68 L79 59 M100 68 L121 59" stroke="#9DA8FF" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M84 26 L88 38 L100 42 L112 38 L116 26" stroke="#CFE8FF" strokeOpacity="0.6" strokeWidth="1" fill="none" />
        </g>
      ))}
      <polygon
        points="100,72 124,86 124,114 100,128 76,114 76,86"
        fill={`url(#iceFlake-${size})`}
        fillOpacity="0.25"
        stroke="#CFE8FF"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function FourPointSparkle({ x, y, size = 16, delay = 0 }: { x: string; y: string; size?: number; delay?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="absolute pointer-events-none"
      style={{
        left: x,
        top: y,
        animation: `twinkle 4.8s ease-in-out ${delay}s infinite`,
      }}
      aria-hidden="true"
    >
      <path d="M12 0 L14.2 9.8 L24 12 L14.2 14.2 L12 24 L9.8 14.2 L0 12 L9.8 9.8 Z" fill="#E6F7FF" />
    </svg>
  );
}

export const WinterBackground: React.FC<Props> = ({ variant }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  // Deterministic ~78 stars
  const stars = useMemo(() => {
    let s = 20261219;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 0xffffffff;
    };
    return Array.from({ length: 78 }, (_, idx) => ({
      id: idx,
      x: `${(rand() * 100).toFixed(2)}%`,
      y: `${(rand() * 88).toFixed(2)}%`,
      size: 1 + rand() * 2.1,
      delay: (rand() * 5).toFixed(2),
      dur: (3.2 + rand() * 3.8).toFixed(2),
      color: rand() > 0.72 ? '#CFE8FF' : rand() > 0.5 ? '#5EEAD4' : '#FFFFFF',
    }));
  }, []);

  // Gentle mouse parallax (max 12px) for corner crystals
  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 12;
      const ny = (e.clientY / window.innerHeight - 0.5) * 12;
      setParallax({ x: nx, y: ny });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [reducedMotion]);

  // Falling snow canvas (60 desktop, 30 mobile, pauses when hidden)
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    const count = width < 768 ? 30 : 60;

    let seed = 42026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    const flakes = Array.from({ length: count }, () => ({
      x: rand() * width,
      y: rand() * height,
      r: 0.9 + rand() * 2.4,
      speedY: 0.25 + rand() * 0.72,
      swayAmp: 0.35 + rand() * 0.9,
      swayPhase: rand() * Math.PI * 2,
      alpha: 0.22 + rand() * 0.52,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    let lastTime = performance.now();
    const render = (now: number) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }
      const dt = Math.min(48, now - lastTime) / 16.67;
      lastTime = now;
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.speedY * dt;
        f.swayPhase += 0.012 * dt;
        f.x += Math.sin(f.swayPhase) * f.swayAmp * 0.5 * dt;
        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x > width + 8) f.x = -8;
        if (f.x < -8) f.x = width + 8;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(218, 238, 255, ${f.alpha})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [reducedMotion]);

  // Per-page aurora tint configurations
  const tints: Record<BackgroundVariant, { a1: string; a2: string; a3: string }> = {
    home: {
      a1: 'radial-gradient(circle at 22% 72%, rgba(18,184,166,0.36) 0%, rgba(18,184,166,0) 60%)',
      a2: 'radial-gradient(circle at 78% 24%, rgba(124,92,255,0.32) 0%, rgba(43,31,107,0) 58%)',
      a3: 'radial-gradient(circle at 55% 42%, rgba(245,163,209,0.14) 0%, rgba(245,163,209,0) 52%)',
    },
    plan: {
      a1: 'radial-gradient(circle at 18% 22%, rgba(124,92,255,0.32) 0%, rgba(43,31,107,0) 60%)',
      a2: 'radial-gradient(circle at 80% 62%, rgba(18,184,166,0.28) 0%, rgba(18,184,166,0) 58%)',
      a3: 'radial-gradient(circle at 52% 14%, rgba(157,168,255,0.18) 0%, rgba(157,168,255,0) 50%)',
    },
    radar: {
      a1: 'radial-gradient(circle at 50% 42%, rgba(207,232,255,0.24) 0%, rgba(18,184,166,0.08) 38%, rgba(5,10,28,0) 68%)',
      a2: 'radial-gradient(circle at 18% 25%, rgba(43,31,107,0.38) 0%, rgba(5,10,28,0) 60%)',
      a3: 'radial-gradient(circle at 82% 72%, rgba(255,107,124,0.14) 0%, rgba(5,10,28,0) 55%)',
    },
    recovery: {
      a1: 'radial-gradient(circle at 26% 24%, rgba(18,184,166,0.30) 0%, rgba(18,184,166,0) 58%)',
      a2: 'radial-gradient(circle at 76% 70%, rgba(124,92,255,0.28) 0%, rgba(43,31,107,0) 58%)',
      a3: 'radial-gradient(circle at 68% 18%, rgba(94,234,212,0.16) 0%, rgba(94,234,212,0) 50%)',
    },
    results: {
      a1: 'radial-gradient(circle at 18% 32%, rgba(255,107,124,0.22) 0%, rgba(255,107,124,0) 58%)',
      a2: 'radial-gradient(circle at 82% 28%, rgba(18,184,166,0.30) 0%, rgba(18,184,166,0) 58%)',
      a3: 'radial-gradient(circle at 52% 78%, rgba(157,168,255,0.18) 0%, rgba(5,10,28,0) 56%)',
    },
  };

  const t = tints[variant];

  return (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none" aria-hidden="true">
      {/* 1. Base vertical gradient */}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(180deg, #050A1C 0%, #091234 52%, #0B1437 100%)' }}
      />

      {/* 2 & 3. Aurora layers + per-page tint */}
      <div
        className="absolute -inset-24 animate-aurora-1"
        style={{ background: t.a1, filter: 'blur(72px)', opacity: 0.9 }}
      />
      <div
        className="absolute -inset-24 animate-aurora-2"
        style={{ background: t.a2, filter: 'blur(78px)', opacity: 0.85 }}
      />
      <div
        className="absolute inset-0"
        style={{ background: t.a3, filter: 'blur(64px)', opacity: 0.85 }}
      />

      {/* 10. Dotted grid (Radar only, 24px, 6%) */}
      {variant === 'radar' && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(rgba(207, 232, 255, 0.22) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            opacity: 0.28,
          }}
        />
      )}

      {/* 5. Giant ice-crystal snowflakes in corners with slow rotation & parallax */}
      <div
        className="absolute -top-24 -right-24 transition-transform duration-500 ease-out"
        style={{ transform: `translate(${parallax.x * 0.8}px, ${parallax.y * 0.8}px)` }}
      >
        <CrystalSnowflake size={460} opacity={0.14} className="animate-flake-1" />
      </div>
      <div
        className="absolute -bottom-28 -left-24 transition-transform duration-500 ease-out"
        style={{ transform: `translate(${-parallax.x * 0.9}px, ${-parallax.y * 0.9}px)` }}
      >
        <CrystalSnowflake size={520} opacity={0.11} className="animate-flake-2" />
      </div>
      <div
        className="hidden md:block absolute top-14 left-[41%] transition-transform duration-700 ease-out"
        style={{ transform: `translate(${parallax.x * 0.5}px, ${parallax.y * 0.5}px)` }}
      >
        <CrystalSnowflake size={300} opacity={variant === 'radar' ? 0.14 : 0.08} className="animate-flake-2" />
      </div>

      {/* 6. Twinkling stars + 4-point sparkles */}
      <div className="absolute inset-0">
        {stars.map((s) => (
          <span
            key={s.id}
            className="absolute rounded-full"
            style={{
              left: s.x,
              top: s.y,
              width: `${s.size}px`,
              height: `${s.size}px`,
              backgroundColor: s.color,
              animation: reducedMotion ? undefined : `twinkle ${s.dur}s ease-in-out ${s.delay}s infinite`,
            }}
          />
        ))}
        <FourPointSparkle x="52%" y="16%" size={16} delay={0.3} />
        <FourPointSparkle x="39%" y="61%" size={14} delay={1.7} />
        <FourPointSparkle x="96%" y="37%" size={13} delay={2.4} />
        <FourPointSparkle x="66%" y="14%" size={15} delay={0.9} />
        <FourPointSparkle x="12%" y="44%" size={12} delay={3.1} />
        <FourPointSparkle x="84%" y="56%" size={13} delay={2.0} />
      </div>

      {/* 9. Soft floating orbs */}
      {variant === 'home' && (
        <>
          <div
            className="hidden lg:block absolute right-14 top-20 w-24 h-24 rounded-full animate-orb"
            style={{
              background: 'radial-gradient(circle at 35% 30%, #FFFFFF 0%, #C4A3FF 42%, rgba(92,69,204,0.2) 82%)',
              boxShadow: '0 0 42px rgba(196,163,255,0.45)',
              opacity: 0.85,
            }}
          />
          <div
            className="hidden lg:block absolute right-[41%] bottom-[22%] w-12 h-12 rounded-full animate-orb"
            style={{
              background: 'radial-gradient(circle at 30% 30%, #D9FFF7 0%, #5EEAD4 50%, rgba(18,184,166,0.2) 100%)',
              boxShadow: '0 0 28px rgba(94,234,212,0.4)',
              animationDelay: '-3s',
              opacity: 0.82,
            }}
          />
        </>
      )}

      {/* 4. Two slow drifting fog bands near bottom (stronger on Radar) */}
      <div
        className="absolute bottom-8 left-[-10%] right-[-10%] h-44 animate-fog-band"
        style={{
          background: `radial-gradient(ellipse at 50% 60%, rgba(207,232,255,${variant === 'radar' ? 0.22 : 0.12}) 0%, rgba(157,168,255,0.04) 48%, transparent 74%)`,
          filter: 'blur(34px)',
        }}
      />
      <div
        className="absolute bottom-20 left-[-15%] right-[-15%] h-36 animate-fog-band"
        style={{
          background: `radial-gradient(ellipse at 42% 55%, rgba(94,234,212,${variant === 'radar' ? 0.14 : 0.08}) 0%, transparent 70%)`,
          filter: 'blur(40px)',
          animationDirection: 'reverse',
        }}
      />

      {/* 8. Two bottom mountain ridgelines with faint mint rim light */}
      <svg
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-full h-36 opacity-90"
      >
        <path
          d="M0 120 L130 62 L270 105 L440 48 L610 112 L790 54 L960 96 L1140 38 L1310 88 L1440 50 L1440 160 L0 160 Z"
          fill="#0A1236"
          stroke="rgba(94,234,212,0.16)"
          strokeWidth="1"
        />
        <path
          d="M0 132 L180 86 L350 124 L520 74 L710 128 L890 82 L1090 126 L1270 72 L1440 112 L1440 160 L0 160 Z"
          fill="#101A4A"
          stroke="rgba(157,168,255,0.15)"
          strokeWidth="1"
        />
      </svg>

      {/* 7. Falling snow canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* 11. Vignette + subtle grain */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(circle at 50% 45%, transparent 55%, rgba(3, 6, 18, 0.58) 100%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'repeating-radial-gradient(circle at 0 0, rgba(255,255,255,0.6) 0, rgba(255,255,255,0.6) 1px, transparent 1px, transparent 4px)',
          backgroundSize: '6px 6px',
        }}
      />
    </div>
  );
};
