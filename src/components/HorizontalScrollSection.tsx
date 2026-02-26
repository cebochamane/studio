'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  BookOpen,
  Brain,
  Globe,
  Shield,
  Zap,
  Users,
  BarChart3,
  MessageCircle,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const features = [
  {
    icon: BookOpen,
    title: 'Curriculum Aligned',
    description:
      'Every lesson mapped to CAPS, Cambridge, IEB, and national syllabi across Africa.',
    stat: '12+',
    statLabel: 'Curricula',
    color: 'primary',
  },
  {
    icon: Brain,
    title: 'Adaptive Learning',
    description:
      'AI that learns how you learn, adjusting difficulty and pace in real-time.',
    stat: '3x',
    statLabel: 'Faster mastery',
    color: 'accent',
  },
  {
    icon: Globe,
    title: 'Multilingual',
    description:
      'Learn in your mother tongue. English, isiZulu, Afrikaans, Swahili, and more.',
    stat: '11',
    statLabel: 'Languages',
    color: 'primary',
  },
  {
    icon: Shield,
    title: 'Safe & Private',
    description: 'POPIA compliant. Your data stays in Africa, protected and private.',
    stat: '100%',
    statLabel: 'Compliant',
    color: 'accent',
  },
  {
    icon: Zap,
    title: 'Instant Feedback',
    description: 'Know where you went wrong immediately. No waiting for marks.',
    stat: '<1s',
    statLabel: 'Response time',
    color: 'primary',
  },
  {
    icon: Users,
    title: 'Study Groups',
    description: 'Connect with classmates, form study groups, and learn together.',
    stat: '50k+',
    statLabel: 'Students',
    color: 'accent',
  },
  {
    icon: BarChart3,
    title: 'Progress Tracking',
    description: 'Visual dashboards for students, parents, and teachers.',
    stat: '360°',
    statLabel: 'Insights',
    color: 'primary',
  },
  {
    icon: MessageCircle,
    title: '24/7 Support',
    description: 'Stuck at 2am? Our AI tutor never sleeps, never judges.',
    stat: '24/7',
    statLabel: 'Available',
    color: 'accent',
  },
];

export default function HorizontalScrollSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const section = sectionRef.current;
    const progress = progressRef.current;
    const header = headerRef.current;

    if (!container || !section || !progress || !header) return;

    const ctx = gsap.context(() => {
      const scrollWidth = container.scrollWidth - window.innerWidth;

      gsap.set(header.children, { opacity: 0, y: 30 });

      ScrollTrigger.create({
        trigger: header,
        start: 'top 85%',
        onEnter: () => {
          gsap.to(header.children, {
            opacity: 1,
            y: 0,
            duration: 0.8,
            stagger: 0.1,
            ease: 'power3.out',
          });
        },
        once: true,
      });

      const scrollTween = gsap.to(container, {
        x: -scrollWidth,
        ease: 'none',
        scrollTrigger: {
          trigger: triggerRef.current,
          start: 'top top',
          end: () => `+=${scrollWidth}`,
          scrub: 1,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            gsap.set(progress, {
              scaleX: self.progress,
            });
          },
        },
      });

      const cards = container.querySelectorAll('.scroll-card');
      cards.forEach((card, index) => {
        const icon = card.querySelector('.card-icon');
        const stat = card.querySelector('.card-stat');

        gsap.fromTo(
          card,
          {
            opacity: 0.3,
            scale: 0.9,
            rotateY: index % 2 === 0 ? -5 : 5,
          },
          {
            opacity: 1,
            scale: 1,
            rotateY: 0,
            scrollTrigger: {
              trigger: card,
              containerAnimation: scrollTween,
              start: 'left 80%',
              end: 'left 30%',
              scrub: true,
            },
          }
        );

        ScrollTrigger.create({
          trigger: card,
          containerAnimation: scrollTween,
          start: 'left center',
          onEnter: () => {
            gsap.fromTo(
              icon,
              { scale: 1, rotate: 0 },
              {
                scale: 1.2,
                rotate: 10,
                duration: 0.3,
                ease: 'power2.out',
                yoyo: true,
                repeat: 1,
              }
            );
            gsap.fromTo(
              stat,
              { scale: 1 },
              {
                scale: 1.1,
                duration: 0.4,
                ease: 'elastic.out(1, 0.5)',
                yoyo: true,
                repeat: 1,
              }
            );
          },
          once: true,
        });
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="relative bg-background">
      <div ref={headerRef} className="py-20 px-6 text-center">
        <span className="inline-block text-sm font-medium text-primary tracking-widest uppercase mb-4">
          Platform Features
        </span>
        <h2 className="text-4xl md:text-5xl lg:text-6xl font-semibold text-foreground mb-6">
          Everything you need
        </h2>
        <p className="text-lg md:text-xl text-muted-foreground max-w-xl mx-auto">
          Scroll to explore the complete learning ecosystem
        </p>
      </div>

      <div className="sticky top-0 z-50 h-1 bg-muted/30">
        <div
          ref={progressRef}
          className="h-full bg-gradient-to-r from-primary to-accent origin-left"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      <div ref={triggerRef} className="relative overflow-hidden">
        <div
          ref={containerRef}
          className="flex gap-8 px-[10vw] py-16"
          style={{ width: 'fit-content' }}
        >
          {features.map((feature, index) => {
            const Icon = feature.icon;
            const isAccent = feature.color === 'accent';

            return (
              <div
                key={index}
                className="scroll-card group relative flex-shrink-0 w-[400px] h-[500px] rounded-3xl bg-card border border-border/50 p-8 flex flex-col justify-between overflow-hidden transition-all duration-500 hover:border-primary/40"
                style={{ perspective: '1000px' }}
              >
                <div
                  className={`absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700 ${
                    isAccent
                      ? 'bg-gradient-to-br from-accent/10 via-transparent to-primary/5'
                      : 'bg-gradient-to-br from-primary/10 via-transparent to-accent/5'
                  }`}
                />

                <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div
                      key={i}
                      className={`absolute w-1 h-1 rounded-full ${
                        isAccent ? 'bg-accent/40' : 'bg-primary/40'
                      } animate-float`}
                      style={{
                        left: `${20 + i * 30}%`,
                        top: `${30 + i * 20}%`,
                        animationDelay: `${i * 0.5}s`,
                      }}
                    />
                  ))}
                </div>

                <div className="relative z-10">
                  <div
                    className={`card-icon w-16 h-16 rounded-2xl flex items-center justify-center mb-6 transition-all duration-300 group-hover:scale-110 ${
                      isAccent
                        ? 'bg-accent/10 group-hover:bg-accent/20'
                        : 'bg-primary/10 group-hover:bg-primary/20'
                    }`}
                  >
                    <Icon className={`w-8 h-8 ${isAccent ? 'text-accent' : 'text-primary'}`} />
                  </div>

                  <h3 className="text-2xl font-semibold text-foreground mb-4">
                    {feature.title}
                  </h3>

                  <p className="text-muted-foreground leading-relaxed text-lg">
                    {feature.description}
                  </p>
                </div>

                <div className="relative z-10 flex items-end justify-between pt-8 border-t border-border/30">
                  <div>
                    <div
                      className={`card-stat text-4xl font-bold ${
                        isAccent ? 'text-accent' : 'text-primary'
                      }`}
                    >
                      {feature.stat}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">{feature.statLabel}</div>
                  </div>

                  <div className="text-6xl font-bold text-muted/20">
                    {String(index + 1).padStart(2, '0')}
                  </div>
                </div>

                <div
                  className={`absolute -bottom-20 -right-20 w-40 h-40 rounded-full blur-3xl opacity-0 group-hover:opacity-30 transition-opacity duration-700 ${
                    isAccent ? 'bg-accent' : 'bg-primary'
                  }`}
                />
              </div>
            );
          })}

          <div className="scroll-card flex-shrink-0 w-[400px] h-[500px] rounded-3xl bg-gradient-to-br from-primary/20 to-accent/10 border border-primary/30 p-8 flex flex-col items-center justify-center text-center">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center mb-6">
              <Zap className="w-10 h-10 text-primary" />
            </div>
            <h3 className="text-2xl font-semibold text-foreground mb-4">Ready to start?</h3>
            <p className="text-muted-foreground mb-8">
              Join thousands of African students already learning smarter.
            </p>
            <button className="px-8 py-4 rounded-full bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-all duration-300 glow-primary">
              Get started free
            </button>
          </div>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2 text-muted-foreground text-sm animate-pulse">
        <span>Scroll to explore</span>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M17 8l4 4m0 0l-4 4m4-4H3"
          />
        </svg>
      </div>
    </section>
  );
}
