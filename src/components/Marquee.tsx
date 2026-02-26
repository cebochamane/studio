'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface MarqueeProps {
  children: React.ReactNode;
  speed?: number;
  direction?: 'left' | 'right';
  pauseOnHover?: boolean;
  className?: string;
}

export default function Marquee({
  children,
  speed = 50,
  direction = 'left',
  pauseOnHover = true,
  className = '',
}: MarqueeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const inner = innerRef.current;
    if (!container || !inner) return;

    const contentWidth = inner.offsetWidth / 2;
    const duration = contentWidth / speed;

    gsap.set(inner, { x: direction === 'left' ? 0 : -contentWidth });

    tweenRef.current = gsap.to(inner, {
      x: direction === 'left' ? -contentWidth : 0,
      duration: duration,
      ease: 'none',
      repeat: -1,
    });

    if (pauseOnHover) {
      const handleMouseEnter = () => {
        gsap.to(tweenRef.current, { timeScale: 0, duration: 0.5 });
      };
      const handleMouseLeave = () => {
        gsap.to(tweenRef.current, { timeScale: 1, duration: 0.5 });
      };

      container.addEventListener('mouseenter', handleMouseEnter);
      container.addEventListener('mouseleave', handleMouseLeave);

      return () => {
        container.removeEventListener('mouseenter', handleMouseEnter);
        container.removeEventListener('mouseleave', handleMouseLeave);
        tweenRef.current?.kill();
      };
    }

    return () => {
      tweenRef.current?.kill();
    };
  }, [speed, direction, pauseOnHover]);

  return (
    <div ref={containerRef} className={`overflow-hidden whitespace-nowrap ${className}`}>
      <div ref={innerRef} className="inline-flex">
        {children}
        {children}
      </div>
    </div>
  );
}
