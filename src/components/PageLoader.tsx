'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

interface PageLoaderProps {
  onComplete: () => void;
}

export default function PageLoader({ onComplete }: PageLoaderProps) {
  const loaderRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [counter, setCounter] = useState(0);

  useEffect(() => {
    const loader = loaderRef.current;
    const logo = logoRef.current;
    const progress = progressRef.current;
    const text = textRef.current;

    if (!loader || !logo || !progress || !text) return;

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.to(loader, {
          yPercent: -100,
          duration: 1,
          ease: 'power4.inOut',
          onComplete,
        });
      },
    });

    const logoPath = logo.querySelector('path');
    if (logoPath) {
      const pathLength = 1000;
      gsap.set(logoPath, {
        strokeDasharray: pathLength,
        strokeDashoffset: pathLength,
        fill: 'transparent',
      });

      tl.to(logoPath, {
        strokeDashoffset: 0,
        duration: 1.5,
        ease: 'power2.inOut',
      }).to(
        logoPath,
        {
          opacity: 1,
          stroke: 'transparent',
          duration: 0.5,
          onStart: () => {
            (logoPath as SVGPathElement).style.fill = 'hsl(var(--primary))';
          },
        },
        '-=0.3'
      );
    }

    tl.to(
      {},
      {
        duration: 1.5,
        onUpdate: function () {
          const p = Math.round(this.progress() * 100);
          setCounter(p);
        },
      },
      0
    );

    tl.to(
      progress,
      {
        scaleX: 1,
        duration: 1.8,
        ease: 'power2.inOut',
      },
      0
    );

    const chars = text.querySelectorAll('.char');
    tl.fromTo(
      chars,
      { opacity: 0, y: 20, rotateX: -90 },
      {
        opacity: 1,
        y: 0,
        rotateX: 0,
        duration: 0.6,
        stagger: 0.05,
        ease: 'power3.out',
      },
      0.5
    );

    tl.to(logo, {
      scale: 1.1,
      duration: 0.3,
      ease: 'power2.out',
      yoyo: true,
      repeat: 1,
    });

    return () => {
      tl.kill();
    };
  }, [onComplete]);

  const brandName = 'Uhambo'.split('');

  return (
    <div
      ref={loaderRef}
      className="fixed inset-0 z-[9999] bg-background flex flex-col items-center justify-center"
    >
      <div className="absolute inset-0 overflow-hidden">
        {Array.from({ length: 20 }).map((_, i) => (
          <div
            key={i}
            className="absolute w-px h-full bg-gradient-to-b from-transparent via-primary/10 to-transparent"
            style={{
              left: `${5 + i * 5}%`,
              animation: `pulse ${2 + (i % 5) * 0.4}s ease-in-out infinite`,
              animationDelay: `${(i % 7) * 0.2}s`,
            }}
          />
        ))}
      </div>

      <div ref={logoRef} className="relative mb-8">
        <svg
          viewBox="0 0 100 100"
          className="w-24 h-24"
          stroke="hsl(var(--primary))"
          strokeWidth="2"
          fill="none"
        >
          <path d="M50 10 L80 30 L80 70 L50 90 L20 70 L20 30 Z M35 40 L50 50 L65 40 M50 50 L50 75" />
        </svg>
      </div>

      <div
        ref={textRef}
        className="text-4xl font-semibold text-foreground mb-8 flex"
        style={{ perspective: '500px' }}
      >
        {brandName.map((char, i) => (
          <span
            key={i}
            className="char inline-block"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {char}
          </span>
        ))}
      </div>

      <div className="w-48 h-0.5 bg-muted/30 rounded-full overflow-hidden mb-4">
        <div
          ref={progressRef}
          className="h-full bg-gradient-to-r from-primary to-accent origin-left"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      <span className="text-sm text-muted-foreground font-mono">{counter}%</span>
    </div>
  );
}
