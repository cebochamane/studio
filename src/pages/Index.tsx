import { Link } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { motion } from 'framer-motion';
import { ArrowRight, Timer, Target, TrendingUp, Flame } from 'lucide-react';
import { useEffect, useRef, useCallback } from 'react';
import gsap from 'gsap';

const phrases = ['your journey', 'your future', 'the next chapter', 'great things', 'you'];

const useTypewriter = (ref: React.RefObject<HTMLSpanElement | null>) => {
  const cursorRef = useRef<HTMLSpanElement | null>(null);

  const animate = useCallback(async () => {
    const el = ref.current;
    if (!el) return;

    let phraseIndex = 0;
    const typePhrase = async () => {
      const phrase = phrases[phraseIndex];
      // Type in
      for (let i = 0; i <= phrase.length; i++) {
        if (!el) return;
        el.textContent = phrase.slice(0, i);
        await new Promise(r => setTimeout(r, 60));
      }
      // Hold
      await new Promise(r => setTimeout(r, 1500));
      // Delete
      for (let i = phrase.length; i >= 0; i--) {
        if (!el) return;
        el.textContent = phrase.slice(0, i);
        await new Promise(r => setTimeout(r, 35));
      }
      await new Promise(r => setTimeout(r, 300));
      phraseIndex = (phraseIndex + 1) % phrases.length;
      typePhrase();
    };
    typePhrase();
  }, [ref]);

  return { animate, cursorRef };
};

const Index = () => {
  const heroRef = useRef<HTMLDivElement>(null);
  const typedRef = useRef<HTMLSpanElement>(null);
  const { animate } = useTypewriter(typedRef);

  useEffect(() => {
    // GSAP entrance
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.8 } });
      tl.from('.hero-static', { opacity: 0, y: 20 })
        .from('.hero-typed-line', { opacity: 0, y: 20 }, '-=0.5')
        .from('.hero-desc', { opacity: 0, y: 15 }, '-=0.4')
        .from('.hero-cta', { opacity: 0, y: 15 }, '-=0.3');
    }, heroRef);

    animate();

    return () => ctx.revert();
  }, [animate]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section ref={heroRef} className="max-w-3xl mx-auto px-6 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 border border-border rounded-full px-4 py-1.5 mb-8 bg-secondary">
          <span className="w-1.5 h-1.5 rounded-full bg-foreground" />
          <span className="text-muted-foreground" style={{ fontSize: '13px' }}>Now in early access · Built for students</span>
        </div>

        <h1 style={{ fontFamily: "'Lora', serif", fontSize: 'clamp(40px, 6vw, 68px)', fontWeight: 500, lineHeight: 1.1, letterSpacing: '-0.03em' }} className="mb-6">
          <span className="hero-static text-foreground block">Built for</span>
          <span className="hero-typed-line block text-muted-foreground" style={{ minHeight: '1.1em' }}>
            <span ref={typedRef}></span>
            <span className="inline-block w-[3px] ml-1 bg-muted-foreground animate-pulse" style={{ height: '0.85em', verticalAlign: 'text-bottom' }} />
          </span>
        </h1>

        <p className="hero-desc text-muted-foreground max-w-lg mx-auto mb-10" style={{ fontSize: '18px', fontWeight: 300, lineHeight: 1.65 }}>
          Uhambo is the academic companion that guides you from high school to university — with smart study tools, progress tracking, and an AI tutor that never sleeps.
        </p>

        <div className="hero-cta flex items-center justify-center gap-3 flex-wrap">
          <Link
            to="/signup"
            className="bg-primary text-primary-foreground px-7 py-3.5 rounded-full inline-flex items-center gap-2 hover:opacity-80 transition-opacity"
            style={{ fontSize: '15px', fontWeight: 500 }}
          >
            Begin your journey
            <ArrowRight className="w-4 h-4" />
          </Link>
          <a
            href="#how"
            className="border border-border text-muted-foreground px-7 py-3.5 rounded-full hover:bg-secondary hover:text-foreground transition-colors"
            style={{ fontSize: '15px' }}
          >
            See how it works
          </a>
        </div>
      </section>

      {/* Stats */}
      <div className="flex justify-center gap-12 py-16 border-y border-border mx-6 flex-wrap">
        {[
          { num: '3×', label: 'better retention vs passive reading' },
          { num: '12k+', label: 'students on the waitlist' },
          { num: '50+', label: 'subjects supported' },
          { num: 'Free', label: 'to get started, always' },
        ].map(s => (
          <div key={s.num} className="text-center">
            <div className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '36px', fontWeight: 500, lineHeight: 1 }}>{s.num}</div>
            <div className="text-muted-foreground mt-1" style={{ fontSize: '13px' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Features */}
      <section className="max-w-4xl mx-auto px-6 py-24" id="features">
        <div className="text-muted-foreground mb-4" style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Core features</div>
        <h2 className="text-foreground mb-12" style={{ fontFamily: "'Lora', serif", fontSize: 'clamp(28px, 4vw, 40px)', fontWeight: 500, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
          Everything your study session needs
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { icon: Timer, title: 'Focus timer', desc: 'Pomodoro sessions to keep you in flow. Earn XP for every completed session.' },
            { icon: Target, title: 'Daily quests', desc: 'Small daily goals that build consistency. Complete them all for bonus XP.' },
            { icon: TrendingUp, title: 'XP & leveling', desc: 'Earn experience points, level up, and unlock new titles as you progress.' },
            { icon: Flame, title: 'Study streaks', desc: 'Track consecutive study days. The longer your streak, the stronger your habit.' },
          ].map(f => (
            <motion.div
              key={f.title}
              whileHover={{ y: -2 }}
              className="bg-secondary/50 border border-border rounded-2xl p-7 transition-colors hover:bg-secondary"
            >
              <div className="w-10 h-10 bg-secondary border border-border rounded-xl flex items-center justify-center mb-4">
                <f.icon className="w-5 h-5 text-foreground" />
              </div>
              <div className="text-foreground mb-2" style={{ fontSize: '16px', fontWeight: 500 }}>{f.title}</div>
              <div className="text-muted-foreground" style={{ fontSize: '14px', lineHeight: 1.6 }}>{f.desc}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-4xl mx-auto px-6 pb-24" id="how">
        <div className="text-muted-foreground mb-4" style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Getting started</div>
        <h2 className="text-foreground mb-12" style={{ fontFamily: "'Lora', serif", fontSize: 'clamp(28px, 4vw, 40px)', fontWeight: 500, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
          Up and studying in minutes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            { step: '01', title: 'Create your account', desc: 'Sign up in seconds. Tell us what you\'re studying and your biggest challenge.' },
            { step: '02', title: 'Start a focus session', desc: 'Open the Pomodoro timer and lock in. 25 minutes of deep focus earns you XP.' },
            { step: '03', title: 'Build your streak', desc: 'Come back every day. Complete quests, maintain your streak, and level up.' },
          ].map(s => (
            <div key={s.step}>
              <div className="text-muted-foreground/30 mb-3" style={{ fontFamily: "'Lora', serif", fontSize: '13px' }}>{s.step}</div>
              <div className="text-foreground mb-2" style={{ fontSize: '17px', fontWeight: 500 }}>{s.title}</div>
              <div className="text-muted-foreground" style={{ fontSize: '14px', lineHeight: 1.6 }}>{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <div className="max-w-2xl mx-auto px-6 pb-24">
        <div className="bg-secondary border border-border rounded-3xl p-16 text-center">
          <h2 className="text-foreground mb-4" style={{ fontFamily: "'Lora', serif", fontSize: 'clamp(26px, 4vw, 38px)', fontWeight: 500, lineHeight: 1.15, letterSpacing: '-0.02em' }}>
            Your journey starts here.
          </h2>
          <p className="text-muted-foreground mb-8" style={{ fontSize: '16px', fontWeight: 300 }}>
            Join thousands of students building better study habits with Uhambo.
          </p>
          <Link
            to="/signup"
            className="bg-primary text-primary-foreground px-8 py-3.5 rounded-full inline-flex items-center gap-2 hover:opacity-80 transition-opacity"
            style={{ fontSize: '15px', fontWeight: 500 }}
          >
            Get started free
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border px-6 py-8 flex items-center justify-between flex-wrap gap-4">
        <span className="text-muted-foreground" style={{ fontSize: '13px' }}>© 2026 Uhambo. Made in South Africa.</span>
        <div className="flex gap-6">
          <Link to="/privacy" className="text-muted-foreground hover:text-foreground transition-colors" style={{ fontSize: '13px' }}>Privacy</Link>
          <Link to="/terms" className="text-muted-foreground hover:text-foreground transition-colors" style={{ fontSize: '13px' }}>Terms</Link>
          <Link to="/contact" className="text-muted-foreground hover:text-foreground transition-colors" style={{ fontSize: '13px' }}>Contact</Link>
        </div>
      </footer>
    </div>
  );
};

export default Index;
