import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  hue: number;
}

function useParallax() {
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const sx = useSpring(mx, { stiffness: 60, damping: 20 });
  const sy = useSpring(my, { stiffness: 60, damping: 20 });
  const rotateX = useTransform(sy, [0, 1], [6, -6]);
  const rotateY = useTransform(sx, [0, 1], [-6, 6]);
  const tx      = useTransform(sx, [0, 1], [-12, 12]);
  const ty      = useTransform(sy, [0, 1], [-8, 8]);

  useEffect(() => {
    const move = (e: MouseEvent) => {
      mx.set(e.clientX / window.innerWidth);
      my.set(e.clientY / window.innerHeight);
    };
    window.addEventListener('mousemove', move);
    return () => window.removeEventListener('mousemove', move);
  }, [mx, my]);

  return { rotateX, rotateY, tx, ty };
}

const NotFound = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef    = useRef<number>(0);
  const { rotateX, rotateY, tx, ty } = useParallax();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let embers: Ember[] = [];
    let W = 0, H = 0;

    const resize = () => {
      W = canvas.width  = window.innerWidth;
      H = canvas.height = window.innerHeight;
    };

    const spawn = (): Ember => ({
      x:     Math.random() * W,
      y:     H + 10,
      vx:    (Math.random() - 0.5) * 0.6,
      vy:    -(Math.random() * 1.2 + 0.4),
      size:  Math.random() * 2.2 + 0.4,
      alpha: Math.random() * 0.7 + 0.2,
      decay: Math.random() * 0.0015 + 0.0008,
      hue:   Math.random() * 30 + 28,      // gold → amber
    });

    const MAX = 180;
    for (let i = 0; i < MAX; i++) {
      const e = spawn();
      e.y = Math.random() * H;             // seed spread across screen
      embers.push(e);
    }

    const tick = () => {
      ctx.clearRect(0, 0, W, H);

      while (embers.length < MAX) embers.push(spawn());

      embers = embers.filter(e => e.alpha > 0.01 && e.y > -20);

      for (const e of embers) {
        e.x     += e.vx;
        e.y     += e.vy;
        e.alpha -= e.decay;
        e.vx    += (Math.random() - 0.5) * 0.04;

        const grd = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.size * 3);
        grd.addColorStop(0,   `hsla(${e.hue}, 100%, 80%, ${e.alpha})`);
        grd.addColorStop(0.5, `hsla(${e.hue}, 90%,  55%, ${e.alpha * 0.5})`);
        grd.addColorStop(1,   `hsla(${e.hue}, 80%,  40%, 0)`);

        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * 3, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize);
    resize();
    tick();
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div
      className="relative w-full h-screen overflow-hidden flex flex-col items-center justify-center"
      style={{ background: 'radial-gradient(ellipse at 50% 60%, #130c04 0%, #07060a 55%, #050508 100%)' }}
    >
      {/* Ember canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.75) 100%)' }}
      />

      {/* 3-D tilting 404 — entrance wrapper separate from parallax */}
      <motion.div
        initial={{ opacity: 0, scale: 0.82, y: 24 }}
        animate={{ opacity: 1, scale: 1,    y: 0  }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        style={{ zIndex: 10 }}
      >
      <motion.div
        style={{
          rotateX,
          rotateY,
          x: tx,
          y: ty,
          transformStyle: 'preserve-3d',
          perspective: 900,
        }}
      >
        <div
          style={{
            fontFamily: '"Playfair Display", Georgia, "Times New Roman", serif',
            fontSize: 'clamp(110px, 21vw, 300px)',
            fontWeight: 900,
            lineHeight: 0.9,
            color: 'transparent',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            backgroundImage: 'linear-gradient(160deg, #fef3c7 0%, #fbbf24 35%, #d97706 65%, #92400e 100%)',
            textShadow: 'none',
            letterSpacing: '-0.04em',
            filter: 'drop-shadow(0 0 40px rgba(251,191,36,0.45)) drop-shadow(0 0 100px rgba(217,119,6,0.25))',
            userSelect: 'none',
          }}
        >
          404
        </div>
      </motion.div>
      </motion.div>

      {/* Copy block */}
      <motion.div
        className="relative z-10 flex flex-col items-center mt-8 gap-5"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0  }}
        transition={{ duration: 0.8, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <p style={{
          fontFamily: '"Inter", "Helvetica Neue", sans-serif',
          fontSize: 'clamp(10px, 1.15vw, 13px)',
          letterSpacing: '0.22em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.38)',
          fontWeight: 400,
        }}>
          You've wandered off the path
        </p>

        <Link
          to="/"
          className="group flex items-center gap-2.5 transition-all duration-200"
          style={{
            fontFamily: '"Inter", "Helvetica Neue", sans-serif',
            fontSize: 'clamp(10px, 1.05vw, 12px)',
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: '#fbbf24',
            textDecoration: 'none',
            padding: '0.65rem 1.6rem',
            borderRadius: '9999px',
            border: '1px solid rgba(251,191,36,0.3)',
            background: 'rgba(251,191,36,0.07)',
            backdropFilter: 'blur(6px)',
          }}
          onMouseEnter={e => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'rgba(251,191,36,0.15)';
            el.style.borderColor = 'rgba(251,191,36,0.6)';
          }}
          onMouseLeave={e => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'rgba(251,191,36,0.07)';
            el.style.borderColor = 'rgba(251,191,36,0.3)';
          }}
        >
          Return to your journey
          <ArrowRight style={{ width: 12, height: 12 }} />
        </Link>
      </motion.div>

      {/* Wordmark bottom-right */}
      <motion.span
        className="absolute bottom-6 right-7 select-none pointer-events-none"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2, duration: 0.8 }}
        style={{
          fontFamily: '"Playfair Display", Georgia, serif',
          fontWeight: 700,
          fontSize: '0.78rem',
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.1)',
        }}
      >
        Uhambo
      </motion.span>
    </div>
  );
};

export default NotFound;
