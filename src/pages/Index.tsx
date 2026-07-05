import { Link } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { motion } from 'framer-motion';
import {
  ArrowRight, Timer, Target, TrendingUp, Flame,
  Brain, BookOpen, Mic, Zap,
} from 'lucide-react';
import { useEffect, useRef, useCallback } from 'react';

// ─── Typewriter ────────────────────────────────────────────────────────────────

const phrases = ['your journey', 'your future', 'great things', 'you'];

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

function useTypewriter(ref: React.RefObject<HTMLSpanElement | null>) {
  return useCallback(async () => {
    const el = ref.current;
    if (!el) return;
    let idx = 0;
    const loop = async () => {
      const phrase = phrases[idx];
      for (let i = 0; i <= phrase.length; i++) {
        if (!ref.current) return;
        ref.current.textContent = phrase.slice(0, i);
        await sleep(110);
      }
      await sleep(2800);
      for (let i = phrase.length; i >= 0; i--) {
        if (!ref.current) return;
        ref.current.textContent = phrase.slice(0, i);
        await sleep(65);
      }
      await sleep(500);
      idx = (idx + 1) % phrases.length;
      loop();
    };
    loop();
  }, [ref]);
}

// ─── Data ──────────────────────────────────────────────────────────────────────

const stats = [
  { num: '3×',   label: 'better retention vs passive reading' },
  { num: 'Beta', label: 'early access — join now'            },
  { num: '50+',  label: 'subjects supported'                 },
  { num: 'Free', label: 'to get started, always'             },
];

const features = [
  { num: '01', Icon: Timer,    title: 'Focus Timer',      desc: 'Pomodoro sessions to keep you in flow. Earn XP for every completed block and build an unbreakable study habit.' },
  { num: '02', Icon: Target,   title: 'Daily Quests',     desc: 'Small daily goals that compound into big results. Complete them for bonus XP and streak protection.' },
  { num: '03', Icon: Brain,    title: 'AI Study Chat',    desc: 'Ask questions grounded in your own uploaded notes and sources. Your tutor that knows your exact material.' },
  { num: '04', Icon: BookOpen, title: 'Mock Tests',       desc: 'AI generates MCQ, short answer, and essay questions from your notes. Practice under exam conditions until you\'re confident.' },
  { num: '05', Icon: TrendingUp, title: 'XP & Leveling', desc: 'Earn experience points, level up, and unlock titles. Your progress is visible, measurable, and rewarding.' },
  { num: '06', Icon: Mic,      title: 'Podcast Studio',   desc: 'Turn your lecture notes into spoken recaps. Listen while commuting — revision happens everywhere.' },
];

const tickerItems = [
  'Focus Timer', 'AI Study Chat', 'Mock Tests', 'Podcast Studio',
  'Flashcards', 'Study Streaks', 'Leagues', 'APS Tracker', 'Grade Intelligence', 'Daily Quests',
];

const steps = [
  { step: '01', title: 'Create your account',  desc: 'Sign up in seconds. Tell us your level, subject, and biggest study challenge.' },
  { step: '02', title: 'Start a focus session', desc: 'Open the Pomodoro timer and lock in. 25 minutes earns you XP and progresses your streak.' },
  { step: '03', title: 'Build your streak',     desc: 'Come back every day. Complete quests, level up, and watch your academic confidence grow.' },
];

// ─── Animation helpers ─────────────────────────────────────────────────────────

const fadeUp = {
  hidden:  { opacity: 0, y: 28 },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] },
  }),
};

// ─── Component ────────────────────────────────────────────────────────────────

const Index = () => {
  const typedRef = useRef<HTMLSpanElement>(null);
  const startTypewriter = useTypewriter(typedRef);

  useEffect(() => {
    startTypewriter();
  }, [startTypewriter]);

  return (
    <div className="min-h-screen bg-background grain">
      <Navbar />

      {/* Crawler-readable brand name — hidden visually, indexed by Google */}
      <h1 className="sr-only">Uhambo</h1>

      {/* ── HERO ──────────────────────────────────────────────────── */}
      <section className="relative flex flex-col justify-center py-12 sm:py-0 sm:min-h-[calc(100svh-58px)] px-4 sm:px-6 md:px-10 lg:px-14 border-b border-border overflow-hidden">
        {/* Top meta row */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="flex items-center justify-between mb-5 sm:mb-10 md:mb-14"
        >
          <span className="text-micro uppercase tracking-[0.14em] text-muted-foreground font-sans">
            Academic companion · For South African students
          </span>
          <span className="hidden sm:flex items-center gap-1.5 border border-border rounded-full px-3 py-1 bg-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-foreground/50 animate-pulse" />
            <span className="text-micro text-muted-foreground">Early access</span>
          </span>
        </motion.div>

        {/* Main headline */}
        <div className="mb-6 sm:mb-10 md:mb-14">
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="font-sans font-light text-muted-foreground text-body sm:text-body-lg mb-1"
          >
            Built for
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="font-serif text-hero text-foreground leading-none"
          >
            <span ref={typedRef} />
            <span
              className="inline-block bg-foreground animate-pulse ml-1"
              style={{ width: '0.06em', height: '0.82em', verticalAlign: 'text-bottom' }}
            />
          </motion.h1>
        </div>

        {/* Bottom row — description + CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 sm:gap-8"
        >
          <p className="font-sans font-light text-muted-foreground text-body sm:text-body-lg leading-relaxed max-w-md text-balance">
            The academic companion that guides you from high school to university — with smart study tools, progress tracking, and an AI tutor that never sleeps.
          </p>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 flex-wrap">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-5 py-2.5 sm:px-6 sm:py-3 rounded-full text-body-sm sm:text-body font-medium hover:opacity-80 transition-opacity"
            >
              Begin your journey
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center gap-2 border border-border text-muted-foreground px-5 py-2.5 sm:px-6 sm:py-3 rounded-full text-body-sm sm:text-body hover:bg-secondary hover:text-foreground transition-colors"
            >
              Explore
            </a>
          </div>
        </motion.div>

        {/* Scroll nudge — desktop only */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.4, duration: 0.5 }}
          className="hidden sm:flex absolute bottom-8 left-1/2 -translate-x-1/2 flex-col items-center gap-2 pointer-events-none"
        >
          <span className="text-micro text-muted-foreground/40 uppercase tracking-widest">scroll</span>
          <div className="w-px h-10 bg-gradient-to-b from-border to-transparent" />
        </motion.div>
      </section>

      {/* ── TICKER ────────────────────────────────────────────────── */}
      <div className="border-b border-border py-3.5 overflow-hidden select-none fade-edges">
        <div className="marquee-track">
          {[...tickerItems, ...tickerItems, ...tickerItems].map((item, i) => (
            <span key={i} className="inline-flex items-center gap-5 px-5">
              <span className="text-body-sm font-sans font-light text-muted-foreground whitespace-nowrap">{item}</span>
              <Zap className="w-3 h-3 text-border shrink-0" />
            </span>
          ))}
        </div>
      </div>

      {/* ── STATS ─────────────────────────────────────────────────── */}
      <section className="border-b border-border">
        <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-border">
          {stats.map((s, i) => (
            <motion.div
              key={s.num}
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={i}
              className="px-4 py-6 sm:px-8 sm:py-10 md:px-10 md:py-12"
            >
              <div className="font-serif text-display text-foreground mb-1 sm:mb-2">{s.num}</div>
              <div className="text-body-sm text-muted-foreground leading-snug">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── FEATURES ──────────────────────────────────────────────── */}
      <section className="px-4 sm:px-6 md:px-10 lg:px-14 py-10 sm:py-16 md:py-24" id="features">
        {/* Section header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-10 pb-6 sm:pb-8 border-b border-border">
          <div>
            <p className="text-label uppercase tracking-[0.12em] text-muted-foreground mb-2 sm:mb-4">Features</p>
            <h2 className="font-serif text-heading text-foreground text-balance">
              Everything your<br className="hidden sm:block" /> study session needs
            </h2>
          </div>
          <Link
            to="/signup"
            className="hidden md:inline-flex items-center gap-1.5 text-body-sm text-muted-foreground hover:text-foreground transition-colors link-underline pb-px shrink-0"
          >
            Get started free <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Feature grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border rounded-2xl overflow-hidden">
          {features.map((f, i) => (
            <motion.div
              key={f.num}
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: '-40px' }}
              custom={i * 0.6}
              className="group bg-background p-5 sm:p-8 hover:bg-secondary/40 transition-colors duration-200"
            >
              <div className="flex items-start justify-between mb-4 sm:mb-8">
                <span className="text-label text-muted-foreground/30 font-sans font-medium">{f.num}</span>
                <div className="w-8 h-8 border border-border rounded-lg flex items-center justify-center group-hover:border-foreground/20 transition-colors">
                  <f.Icon className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
                </div>
              </div>
              <p className="font-serif text-title text-foreground mb-2">{f.title}</p>
              <p className="text-body-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────────── */}
      <section className="px-4 sm:px-6 md:px-10 lg:px-14 pb-12 sm:pb-20 md:pb-28" id="how">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-12 pb-6 sm:pb-8 border-b border-border">
          <div>
            <p className="text-label uppercase tracking-[0.12em] text-muted-foreground mb-2 sm:mb-4">Getting started</p>
            <h2 className="font-serif text-heading text-foreground text-balance">
              Up and studying<br className="hidden sm:block" /> in minutes
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6">
          {steps.map((s, i) => (
            <motion.div
              key={s.step}
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={i}
            >
              <div className="font-serif text-display text-muted-foreground/12 leading-none mb-3 sm:mb-6 select-none">
                {s.step}
              </div>
              <p className="font-serif text-title text-foreground mb-2">{s.title}</p>
              <p className="text-body-sm text-muted-foreground leading-relaxed">{s.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── CTA BANNER (inverted) ──────────────────────────────────── */}
      <motion.section
        variants={fadeUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        className="mx-4 sm:mx-6 md:mx-10 lg:mx-14 mb-10 sm:mb-16 rounded-2xl sm:rounded-3xl bg-foreground text-background overflow-hidden"
      >
        <div className="px-6 sm:px-10 md:px-16 py-10 sm:py-16 md:py-24 flex flex-col md:flex-row md:items-center justify-between gap-6 sm:gap-10">
          <div>
            <p className="text-label uppercase tracking-[0.12em] text-background/40 mb-3 sm:mb-5">Ready?</p>
            <h2 className="font-serif text-heading text-background leading-tight text-balance">
              Your journey<br />starts here.
            </h2>
          </div>
          <div className="flex flex-col gap-2 shrink-0">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 bg-background text-foreground px-6 py-3 sm:px-7 sm:py-3.5 rounded-full text-body-sm sm:text-body font-medium hover:opacity-90 transition-opacity"
            >
              Get started free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="text-micro text-background/35 text-center">No credit card required</p>
          </div>
        </div>
      </motion.section>

      {/* ── FOOTER ────────────────────────────────────────────────── */}
      <footer className="border-t border-border px-4 sm:px-6 md:px-10 lg:px-14 py-6 sm:py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="font-serif text-body text-foreground mb-0.5">Uhambo</p>
          <p className="text-micro text-muted-foreground">© 2026 · Made in South Africa</p>
        </div>
        <div className="flex gap-6">
          {['Privacy', 'Terms', 'Contact'].map(l => (
            <Link
              key={l}
              to={`/${l.toLowerCase()}`}
              className="text-body-sm text-muted-foreground hover:text-foreground transition-colors link-underline pb-px"
            >
              {l}
            </Link>
          ))}
        </div>
      </footer>
    </div>
  );
};

export default Index;
