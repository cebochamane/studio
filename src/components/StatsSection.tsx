'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import NumberCounter from './NumberCounter';
import Marquee from './Marquee';

gsap.registerPlugin(ScrollTrigger);

const stats = [
  { value: 50000, suffix: '+', label: 'Active Students' },
  { value: 12, suffix: '', label: 'Countries' },
  { value: 95, suffix: '%', label: 'Pass Rate Improvement' },
  { value: 1000000, suffix: '+', label: 'Questions Answered' },
];

const partners = [
  'University of Cape Town',
  'Stellenbosch University',
  'WITS',
  'University of Pretoria',
  'Rhodes University',
  'UKZN',
  'UFS',
  'Nelson Mandela University',
];

export default function StatsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        dividerRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1.5,
          ease: 'power3.inOut',
          scrollTrigger: {
            trigger: dividerRef.current,
            start: 'top 85%',
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="relative py-32 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-background via-primary/5 to-background" />

      <div className="relative max-w-6xl mx-auto px-6 mb-20">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((stat, index) => (
            <div key={index} className="text-center group">
              <div className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-2">
                <NumberCounter
                  end={stat.value}
                  suffix={stat.suffix}
                  duration={2 + index * 0.3}
                  className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent"
                />
              </div>
              <div className="text-sm md:text-base text-muted-foreground">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div
        ref={dividerRef}
        className="h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent max-w-4xl mx-auto mb-20 origin-center"
      />

      <div className="relative">
        <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-background to-transparent z-10" />
        <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-background to-transparent z-10" />

        <Marquee speed={40} className="py-8">
          <div className="flex items-center gap-16 px-8">
            {partners.map((partner, i) => (
              <div
                key={i}
                className="text-lg md:text-xl text-muted-foreground/50 hover:text-muted-foreground transition-colors whitespace-nowrap font-medium"
              >
                {partner}
              </div>
            ))}
          </div>
        </Marquee>

        <Marquee speed={30} direction="right" className="py-8">
          <div className="flex items-center gap-16 px-8">
            {[...partners].reverse().map((partner, i) => (
              <div
                key={i}
                className="text-lg md:text-xl text-muted-foreground/30 hover:text-muted-foreground/60 transition-colors whitespace-nowrap"
              >
                {partner}
              </div>
            ))}
          </div>
        </Marquee>
      </div>
    </section>
  );
}
