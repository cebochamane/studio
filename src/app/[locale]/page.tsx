'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Navigation from '@/components/Navigation';
import HeroSection from '@/components/HeroSection';
import FeaturesSection from '@/components/FeaturesSection';
import HorizontalScrollSection from '@/components/HorizontalScrollSection';
import StatsSection from '@/components/StatsSection';
import SplitTextSection from '@/components/SplitTextSection';
import SmoothCursor from '@/components/SmoothCursor';
import PageLoader from '@/components/PageLoader';
import PomodoroFeature from '@/components/features/PomodoroFeature';
import AIPodcastFeature from '@/components/features/AIPodcastFeature';
import MockExamsFeature from '@/components/features/MockExamsFeature';
import AIChatbotFeature from '@/components/features/AIChatbotFeature';

gsap.registerPlugin(ScrollTrigger);

export default function HomePage() {
  const footerRef = useRef<HTMLElement>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (isLoading) return;

    document.documentElement.style.scrollBehavior = 'smooth';

    const ctx = gsap.context(() => {
      gsap.set(footerRef.current?.children || [], {
        opacity: 0,
        y: 30,
      });

      ScrollTrigger.create({
        trigger: footerRef.current,
        start: 'top 90%',
        onEnter: () => {
          gsap.to(footerRef.current?.children || [], {
            opacity: 1,
            y: 0,
            duration: 0.8,
            stagger: 0.1,
            ease: 'power3.out',
          });
        },
        once: true,
      });
    });

    return () => {
      ctx.revert();
      document.documentElement.style.scrollBehavior = '';
    };
  }, [isLoading]);

  return (
    <>
      {isLoading && <PageLoader onComplete={() => setIsLoading(false)} />}
      
      <main className={`min-h-screen bg-background overflow-x-hidden ${isLoading ? 'opacity-0' : 'opacity-100'}`}>
        <SmoothCursor />
        <Navigation />
        <HeroSection />
        <FeaturesSection />
        <PomodoroFeature />
        <AIPodcastFeature />
        <MockExamsFeature />
        <AIChatbotFeature />
        <SplitTextSection />
        <HorizontalScrollSection />
        <StatsSection />
        
        <footer ref={footerRef} className="py-16 px-6 border-t border-border/50">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3 group cursor-pointer">
              <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center transition-all duration-300 group-hover:bg-primary/30 group-hover:scale-110">
                <span className="text-primary font-semibold text-sm">U</span>
              </div>
              <span className="text-muted-foreground text-sm">© 2024 Uhambo</span>
            </div>
            <div className="flex items-center gap-8 text-sm">
              {['Privacy', 'Terms', 'Contact'].map((link) => (
                <a key={link} href="#" className="relative text-muted-foreground hover:text-foreground transition-colors group">
                  <span>{link}</span>
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all duration-300 group-hover:w-full" />
                </a>
              ))}
            </div>
          </div>
        </footer>
      </main>
    </>
  );
}
