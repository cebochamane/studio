'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

interface GlitchTextProps {
  text: string;
  className?: string;
  triggerOnHover?: boolean;
}

export default function GlitchText({
  text,
  className = '',
  triggerOnHover = true,
}: GlitchTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isGlitching, setIsGlitching] = useState(false);

  const glitch = () => {
    const container = containerRef.current;
    if (!container || isGlitching) return;

    setIsGlitching(true);

    const original = container.querySelector('.glitch-original');
    const clone1 = container.querySelector('.glitch-clone-1');
    const clone2 = container.querySelector('.glitch-clone-2');

    const tl = gsap.timeline({
      onComplete: () => setIsGlitching(false),
    });

    tl.to(clone1, {
      x: -3,
      opacity: 0.8,
      duration: 0.05,
      ease: 'power1.inOut',
    })
      .to(
        clone2,
        {
          x: 3,
          opacity: 0.8,
          duration: 0.05,
          ease: 'power1.inOut',
        },
        '<'
      )
      .to(original, {
        skewX: 3,
        duration: 0.05,
      })
      .to(clone1, {
        x: 2,
        duration: 0.05,
      })
      .to(
        clone2,
        {
          x: -2,
          duration: 0.05,
        },
        '<'
      )
      .to(original, {
        skewX: -2,
        duration: 0.05,
      })
      .to([clone1, clone2], {
        x: 0,
        opacity: 0,
        duration: 0.1,
      })
      .to(original, {
        skewX: 0,
        duration: 0.1,
      });
  };

  useEffect(() => {
    if (!triggerOnHover) {
      const interval = setInterval(glitch, 5000);
      return () => clearInterval(interval);
    }
  }, [triggerOnHover]);

  return (
    <div
      ref={containerRef}
      className={`relative inline-block ${className}`}
      onMouseEnter={triggerOnHover ? glitch : undefined}
    >
      <span className="glitch-original relative z-10">{text}</span>
      <span
        className="glitch-clone-1 absolute inset-0 text-primary opacity-0 z-0"
        aria-hidden="true"
        style={{ clipPath: 'polygon(0 0, 100% 0, 100% 45%, 0 45%)' }}
      >
        {text}
      </span>
      <span
        className="glitch-clone-2 absolute inset-0 text-accent opacity-0 z-0"
        aria-hidden="true"
        style={{ clipPath: 'polygon(0 55%, 100% 55%, 100% 100%, 0 100%)' }}
      >
        {text}
      </span>
    </div>
  );
}
