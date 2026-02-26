'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  animation?: 'fadeUp' | 'fadeIn' | 'slideLeft' | 'slideRight' | 'scale' | 'blur';
  delay?: number;
  duration?: number;
  stagger?: number;
  threshold?: number;
}

export default function ScrollReveal({
  children,
  className = '',
  animation = 'fadeUp',
  delay = 0,
  duration = 1,
  stagger = 0,
  threshold = 0.2,
}: ScrollRevealProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const getAnimationProps = () => {
      switch (animation) {
        case 'fadeUp':
          return { from: { y: 60, opacity: 0 }, to: { y: 0, opacity: 1 } };
        case 'fadeIn':
          return { from: { opacity: 0 }, to: { opacity: 1 } };
        case 'slideLeft':
          return { from: { x: 100, opacity: 0 }, to: { x: 0, opacity: 1 } };
        case 'slideRight':
          return { from: { x: -100, opacity: 0 }, to: { x: 0, opacity: 1 } };
        case 'scale':
          return { from: { scale: 0.8, opacity: 0 }, to: { scale: 1, opacity: 1 } };
        case 'blur':
          return {
            from: { filter: 'blur(10px)', opacity: 0, y: 30 },
            to: { filter: 'blur(0px)', opacity: 1, y: 0 },
          };
        default:
          return { from: { y: 60, opacity: 0 }, to: { y: 0, opacity: 1 } };
      }
    };

    const { from, to } = getAnimationProps();
    const elements: any = stagger > 0 ? container.children : [container];

    gsap.set(elements, from);

    ScrollTrigger.create({
      trigger: container,
      start: `top ${100 - threshold * 100}%`,
      onEnter: () => {
        gsap.to(elements, {
          ...to,
          duration,
          delay,
          stagger: stagger > 0 ? stagger : 0,
          ease: 'power3.out',
        });
      },
      once: true,
    });

    return () => {
      ScrollTrigger.getAll().forEach((trigger) => {
        if (trigger.trigger === container) trigger.kill();
      });
    };
  }, [animation, delay, duration, stagger, threshold]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
}
