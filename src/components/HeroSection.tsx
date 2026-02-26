'use client';

import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import LanguageCard from './LanguageCard';
import AITutorCard from './AITutorCard';
import WellbeingCard from './WellbeingCard';
import CurriculumCard from './CurriculumCard';
import ElephantBackground from './ElephantBackground';
import MagneticButton from './MagneticButton';
import ParallaxCard from './ParallaxCard';

gsap.registerPlugin(ScrollTrigger);

export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const subheadlineRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const cardsLeftRef = useRef<HTMLDivElement>(null);
  const cardsRightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set([headlineRef.current, subheadlineRef.current, ctaRef.current], {
        opacity: 0,
        y: 60,
      });

      const leftCards = cardsLeftRef.current?.children;
      const rightCards = cardsRightRef.current?.children;

      if (leftCards) {
        gsap.set(leftCards, { opacity: 0, x: -100, rotate: -10 });
      }
      if (rightCards) {
        gsap.set(rightCards, { opacity: 0, x: 100, rotate: 10 });
      }

      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        delay: 0.3,
      });

      tl.to(headlineRef.current, {
        opacity: 1,
        y: 0,
        duration: 1.2,
      })
        .to(
          subheadlineRef.current,
          {
            opacity: 1,
            y: 0,
            duration: 1,
          },
          '-=0.8'
        )
        .to(
          ctaRef.current,
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
          },
          '-=0.6'
        );

      if (leftCards?.length) {
        tl.to(
          leftCards,
          {
            opacity: 0.8,
            x: 0,
            rotate: (i) => (i % 2 === 0 ? -6 : 3),
            duration: 1.2,
            stagger: 0.15,
            ease: 'elastic.out(1, 0.5)',
          },
          '-=0.8'
        );
      }

      if (rightCards?.length) {
        tl.to(
          rightCards,
          {
            opacity: 0.8,
            x: 0,
            rotate: (i) => (i % 2 === 0 ? 6 : -3),
            duration: 1.2,
            stagger: 0.15,
            ease: 'elastic.out(1, 0.5)',
          },
          '-=1.0'
        );
      }

      gsap.to(sectionRef.current, {
        backgroundPositionY: '30%',
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top top',
        end: '50% top',
        scrub: true,
        onUpdate: (self) => {
          const progress = self.progress;
          gsap.set([headlineRef.current, subheadlineRef.current, ctaRef.current], {
            opacity: 1 - progress * 1.5,
            y: progress * 100,
          });
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative min-h-screen flex items-center justify-center overflow-hidden dot-grid"
    >
      <ElephantBackground />

      <div className="absolute inset-0 bg-gradient-to-b from-background via-transparent to-background pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-transparent to-background pointer-events-none opacity-50" />

      <div
        ref={cardsLeftRef}
        className="absolute left-0 top-0 bottom-0 w-1/4 pointer-events-none hidden lg:block"
      >
        <div className="absolute left-[20%] top-[25%] pointer-events-auto">
          <ParallaxCard speed={0.2} className="w-56">
            <LanguageCard />
          </ParallaxCard>
        </div>
        <div className="absolute left-[15%] bottom-[20%] pointer-events-auto">
          <ParallaxCard speed={0.4} rotateOnScroll className="w-56">
            <WellbeingCard />
          </ParallaxCard>
        </div>
      </div>

      <div
        ref={cardsRightRef}
        className="absolute right-0 top-0 bottom-0 w-1/4 pointer-events-none hidden lg:block"
      >
        <div className="absolute right-[20%] top-[20%] pointer-events-auto">
          <ParallaxCard speed={0.3} className="w-64">
            <AITutorCard />
          </ParallaxCard>
        </div>
        <div className="absolute right-[15%] bottom-[25%] pointer-events-auto">
          <ParallaxCard speed={0.5} rotateOnScroll className="w-56">
            <CurriculumCard />
          </ParallaxCard>
        </div>
      </div>

      <div className="relative z-10 text-center px-6 max-w-4xl mx-auto pt-20">
        <h1
          ref={headlineRef}
          className="text-5xl md:text-7xl lg:text-8xl font-semibold tracking-tight text-foreground mb-6"
        >
          Learning, built for{' '}
          <span
            className="inline-block"
            style={{
              background:
                'linear-gradient(135deg, hsl(42 65% 55%) 0%, hsl(145 25% 50%) 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}
          >
            Africa.
          </span>
        </h1>

        <p
          ref={subheadlineRef}
          className="text-lg md:text-xl lg:text-2xl text-muted-foreground max-w-2xl mx-auto mb-12 leading-relaxed"
        >
          An AI learning platform aligned to real curricula, real exams, and real
          students.
        </p>

        <div ref={ctaRef} className="flex flex-col sm:flex-row items-center justify-center gap-6">
          <MagneticButton className="min-w-[200px] text-lg">
            Get started
            <ArrowRight className="w-5 h-5" />
          </MagneticButton>

          <button className="group relative text-muted-foreground hover:text-foreground transition-colors text-lg font-medium">
            <span>See how it works</span>
            <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all duration-300 group-hover:w-full" />
          </button>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 opacity-50">
        <span className="text-xs text-muted-foreground uppercase tracking-widest">Scroll</span>
        <div className="w-5 h-8 rounded-full border border-muted-foreground/30 flex justify-center pt-2">
          <div className="w-1 h-2 bg-muted-foreground/50 rounded-full animate-bounce" />
        </div>
      </div>
    </section>
  );
}
