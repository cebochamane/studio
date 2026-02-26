'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface NumberCounterProps {
  end: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
}

export default function NumberCounter({
  end,
  suffix = '',
  prefix = '',
  duration = 2,
  className = '',
}: NumberCounterProps) {
  const [count, setCount] = useState(0);
  const containerRef = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: container,
        start: 'top 85%',
        onEnter: () => {
          if (hasAnimated.current) return;
          hasAnimated.current = true;

          gsap.to(
            {},
            {
              duration: duration,
              ease: 'power2.out',
              onUpdate: function () {
                const progress = this.progress();
                setCount(Math.round(progress * end));
              },
            }
          );

          gsap.fromTo(
            container,
            { scale: 0.5, opacity: 0 },
            {
              scale: 1,
              opacity: 1,
              duration: 0.6,
              ease: 'elastic.out(1, 0.5)',
            }
          );
        },
      });
    }, container);

    return () => ctx.revert();
  }, [end, duration]);

  return (
    <span ref={containerRef} className={className}>
      {prefix}
      {count.toLocaleString()}
      {suffix}
    </span>
  );
}
