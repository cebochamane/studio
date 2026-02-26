'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

interface MorphingTextProps {
  words: string[];
  className?: string;
  interval?: number;
}

export default function MorphingText({
  words,
  className = '',
  interval = 3000,
}: MorphingTextProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const cycleWords = () => {
      const chars = container.querySelectorAll('.morph-char');

      gsap.to(chars, {
        opacity: 0,
        y: -20,
        rotateX: 90,
        scale: 0.8,
        duration: 0.4,
        stagger: 0.02,
        ease: 'power2.in',
        onComplete: () => {
          setCurrentIndex((prev) => (prev + 1) % words.length);
        },
      });
    };

    const timer = setInterval(cycleWords, interval);
    return () => clearInterval(timer);
  }, [words.length, interval]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chars = container.querySelectorAll('.morph-char');

    gsap.fromTo(
      chars,
      { opacity: 0, y: 20, rotateX: -90, scale: 0.8 },
      {
        opacity: 1,
        y: 0,
        rotateX: 0,
        scale: 1,
        duration: 0.5,
        stagger: 0.03,
        ease: 'power3.out',
      }
    );
  }, [currentIndex]);

  const currentWord = words[currentIndex];

  return (
    <span
      ref={containerRef}
      className={`inline-flex ${className}`}
      style={{ perspective: '500px' }}
    >
      {currentWord.split('').map((char, i) => (
        <span
          key={`${currentIndex}-${i}`}
          className="morph-char inline-block"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {char === ' ' ? '\u00A0' : char}
        </span>
      ))}
    </span>
  );
}
