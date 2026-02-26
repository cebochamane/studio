'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import MorphingText from './MorphingText';

gsap.registerPlugin(ScrollTrigger);

export default function SplitTextSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.to(leftRef.current, {
        yPercent: -20,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1.5,
        },
      });

      gsap.to(rightRef.current, {
        yPercent: 20,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1.5,
        },
      });

      gsap.fromTo(
        lineRef.current,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            end: 'bottom 20%',
            scrub: 1,
          },
        }
      );

      const leftText = leftRef.current?.querySelectorAll('.reveal-text');
      const rightText = rightRef.current?.querySelectorAll('.reveal-text');

      if (leftText) {
        gsap.fromTo(
          leftText,
          { opacity: 0, x: -50 },
          {
            opacity: 1,
            x: 0,
            stagger: 0.1,
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 60%',
              end: 'center center',
              scrub: 1,
            },
          }
        );
      }

      if (rightText) {
        gsap.fromTo(
          rightText,
          { opacity: 0, x: 50 },
          {
            opacity: 1,
            x: 0,
            stagger: 0.1,
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 60%',
              end: 'center center',
              scrub: 1,
            },
          }
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="relative min-h-screen py-32 px-6 overflow-hidden">
      <div className="max-w-7xl mx-auto relative">
        <div
          ref={lineRef}
          className="absolute left-1/2 top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-primary to-transparent origin-top hidden md:block"
        />

        <div className="grid md:grid-cols-2 gap-16 md:gap-32">
          <div ref={leftRef} className="space-y-12">
            <div className="reveal-text">
              <span className="text-sm text-primary uppercase tracking-widest">The Problem</span>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-semibold text-foreground mt-4 leading-tight">
                Education systems weren't built for{' '}
                <MorphingText
                  words={['Africa', 'Students', 'You', 'Tomorrow']}
                  className="text-primary"
                />
              </h2>
            </div>

            <p className="reveal-text text-lg text-muted-foreground leading-relaxed">
              Traditional education fails millions of African students every year.
              Overcrowded classrooms, outdated materials, and one-size-fits-all
              approaches leave learners behind.
            </p>

            <div className="reveal-text grid grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-card border border-border/50">
                <div className="text-3xl font-bold text-destructive mb-2">43%</div>
                <div className="text-sm text-muted-foreground">
                  of African youth lack basic reading skills
                </div>
              </div>
              <div className="p-6 rounded-2xl bg-card border border-border/50">
                <div className="text-3xl font-bold text-destructive mb-2">1:100</div>
                <div className="text-sm text-muted-foreground">
                  Teacher to student ratio in some areas
                </div>
              </div>
            </div>
          </div>

          <div ref={rightRef} className="space-y-12 md:pt-32">
            <div className="reveal-text">
              <span className="text-sm text-accent uppercase tracking-widest">The Solution</span>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-semibold text-foreground mt-4 leading-tight">
                AI that adapts to every learner
              </h2>
            </div>

            <p className="reveal-text text-lg text-muted-foreground leading-relaxed">
              Uhambo uses advanced AI to create personalized learning paths,
              understand each student's strengths and weaknesses, and provide
              support in local languages.
            </p>

            <div className="reveal-text space-y-4">
              {[
                'Personalized to your pace and style',
                'Works offline for remote areas',
                'Available in 11+ African languages',
                'Aligned to national curricula',
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                  </div>
                  <span className="text-foreground">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
