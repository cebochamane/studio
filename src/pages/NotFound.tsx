import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface Ember {
  x: number; y: number; vx: number; vy: number;
  size: number; alpha: number; decay: number; hue: number;
}

const NotFound = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let embers: Ember[] = [];
    let W = 0, H = 0;

    const resize = () => {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
    };

    const spawn = (): Ember => ({
      x: Math.random() * W,
      y: H + 10,
      vx: (Math.random() - 0.5) * 0.6,
      vy: -(Math.random() * 1.2 + 0.4),
      size: Math.random() * 2.2 + 0.4,
      alpha: Math.random() * 0.7 + 0.2,
      decay: Math.random() * 0.0015 + 0.0008,
      hue: Math.random() * 30 + 28,
    });

    const MAX = 180;
    for (let i = 0; i < MAX; i++) {
      const e = spawn();
      e.y = Math.random() * H;
      embers.push(e);
    }

    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      while (embers.length < MAX) embers.push(spawn());
      embers = embers.filter(e => e.alpha > 0.01 && e.y > -20);
      for (const e of embers) {
        e.x += e.vx;
        e.y += e.vy;
        e.alpha -= e.decay;
        e.vx += (Math.random() - 0.5) * 0.04;
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.size * 3);
        g.addColorStop(0, `hsla(${e.hue},100%,80%,${e.alpha})`);
        g.addColorStop(0.5, `hsla(${e.hue},90%,55%,${e.alpha * 0.5})`);
        g.addColorStop(1, `hsla(${e.hue},80%,40%,0)`);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * 3, 0, Math.PI * 2);
        ctx.fillStyle = g;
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
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'radial-gradient(ellipse at 50% 60%, #130c04 0%, #07060a 55%, #050508 100%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    }}>
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />

      {/* vignette */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.75) 100%)',
      }} />

      {/* 404 */}
      <div style={{
        position: 'relative', zIndex: 1,
        fontFamily: '"Playfair Display", Georgia, serif',
        fontSize: 'clamp(110px, 21vw, 300px)',
        fontWeight: 900,
        lineHeight: 0.9,
        letterSpacing: '-0.04em',
        userSelect: 'none',
        background: 'linear-gradient(160deg, #fef3c7 0%, #fbbf24 35%, #d97706 65%, #92400e 100%)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        filter: 'drop-shadow(0 0 40px rgba(251,191,36,0.45)) drop-shadow(0 0 100px rgba(217,119,6,0.25))',
      }}>
        404
      </div>

      {/* copy */}
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '2rem', gap: '1.25rem' }}>
        <p style={{
          fontFamily: 'system-ui, sans-serif',
          fontSize: 'clamp(10px, 1.1vw, 13px)',
          letterSpacing: '0.22em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.38)',
          margin: 0,
        }}>
          You've wandered off the path
        </p>

        <Link to="/" style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
          fontFamily: 'system-ui, sans-serif',
          fontSize: '0.75rem',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: '#fbbf24',
          textDecoration: 'none',
          padding: '0.65rem 1.5rem',
          borderRadius: '9999px',
          border: '1px solid rgba(251,191,36,0.35)',
          background: 'rgba(251,191,36,0.08)',
        }}>
          Return to your journey
          <ArrowRight style={{ width: 12, height: 12 }} />
        </Link>
      </div>

      {/* watermark */}
      <span style={{
        position: 'absolute', bottom: '1.5rem', right: '1.75rem',
        fontFamily: 'Georgia, serif',
        fontWeight: 700, fontSize: '0.75rem',
        letterSpacing: '0.18em', textTransform: 'uppercase',
        color: 'rgba(255,255,255,0.08)',
        userSelect: 'none', pointerEvents: 'none',
      }}>
        Uhambo
      </span>
    </div>
  );
};

export default NotFound;
