'use client';

import { useEffect, useRef } from 'react';
import { Sparkles, Heart, Wifi } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function FeaturesSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);

  const features = [
    {
      icon: <Sparkles className="w-7 h-7 text-primary" />,
      title: 'Personal AI tutor',
      description:
        'Get instant help aligned to your national curriculum. From CAPS to Cambridge, our AI understands your syllabus.',
    },
    {
      icon: <Heart className="w-7 h-7 text-accent" />,
      title: 'Wellbeing support',
      description:
        '24/7 mental health and emotional support. Check in daily and access resources designed for African students.',
    },
    {
      icon: <Wifi className="w-7 h-7 text-primary" />,
      title: 'Works everywhere',
      description:
        "Offline and low-data access for remote areas. Learning doesn't stop when the connection does.",
    },
  ];

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set(headingRef.current?.children || [], {
        opacity: 0,
        y: 40,
      });

      ScrollTrigger.create({
        trigger: headingRef.current,
        start: 'top 80%',
        onEnter: () => {
          gsap.to(headingRef.current?.children || [], {
            opacity: 1,
            y: 0,
            duration: 0.8,
            stagger: 0.15,
            ease: 'power3.out',
          });
        },
        once: true,
      });

      const cards = cardsRef.current?.children;
      if (cards) {
        gsap.set(cards, {
          opacity: 0,
          y: 80,
          rotateX: -15,
          transformPerspective: 1000,
        });

        ScrollTrigger.create({
          trigger: cardsRef.current,
          start: 'top 75%',
          onEnter: () => {
            gsap.to(cards, {
              opacity: 1,
              y: 0,
              rotateX: 0,
              duration: 1,
              stagger: 0.2,
              ease: 'power3.out',
            });
          },
          once: true,
        });
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="relative py-32 px-6 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent pointer-events-none" />

      <div className="max-w-6xl mx-auto relative">
        <div ref={headingRef} className="text-center mb-20">
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-semibold text-foreground mb-6">
            Built different
          </h2>
          <p className="text-lg md:text-xl text-muted-foreground max-w-xl mx-auto">
            Every feature designed with African learners in mind
          </p>
        </div>

        <div ref={cardsRef} className="grid md:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <div
              key={index}
              className="group relative p-8 rounded-3xl bg-card border border-border/50 hover:border-primary/30 transition-all duration-500 hover:shadow-2xl hover:shadow-primary/10"
            >
              <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

              <div className="relative z-10">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-semibold text-foreground mb-3">{feature.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{feature.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
