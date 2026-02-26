'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function ElephantBackground() {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const path = pathRef.current;
    if (!svg || !path) return;

    const ctx = gsap.context(() => {
      const pathLength = path.getTotalLength();
      gsap.set(path, {
        strokeDasharray: pathLength,
        strokeDashoffset: pathLength,
        fill: 'transparent',
        stroke: 'currentColor',
        strokeWidth: 1,
      });

      gsap.to(path, {
        strokeDashoffset: 0,
        duration: 3,
        delay: 1,
        ease: 'power2.inOut',
        onComplete: () => {
          gsap.to(path, {
            fill: 'currentColor',
            stroke: 'transparent',
            duration: 1,
            ease: 'power2.out',
          });
        },
      });

      gsap.to(svg, {
        yPercent: 30,
        ease: 'none',
        scrollTrigger: {
          trigger: svg,
          start: 'top top',
          end: 'bottom top',
          scrub: 1.5,
        },
      });

      gsap.to(svg, {
        rotation: 5,
        ease: 'none',
        scrollTrigger: {
          trigger: svg,
          start: 'top top',
          end: 'bottom top',
          scrub: 2,
        },
      });
    }, svg);

    return () => ctx.revert();
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 800 600"
      className="absolute inset-0 w-full h-full opacity-[0.03] pointer-events-none"
      fill="currentColor"
    >
      <path
        ref={pathRef}
        d="M400 150 
           C 450 150, 520 180, 550 250
           C 580 320, 560 400, 520 450
           L 540 550
           L 500 550
           L 490 470
           C 470 490, 430 500, 400 500
           C 370 500, 330 490, 310 470
           L 300 550
           L 260 550
           L 280 450
           C 240 400, 220 320, 250 250
           C 280 180, 350 150, 400 150
           Z
           M 300 200
           C 270 200, 240 230, 220 270
           C 200 310, 180 360, 160 400
           L 130 380
           C 150 340, 170 280, 200 230
           C 230 180, 280 160, 300 200
           Z
           M 340 280
           C 350 270, 370 270, 380 280
           C 390 290, 390 310, 380 320
           C 370 330, 350 330, 340 320
           C 330 310, 330 290, 340 280
           Z"
        className="text-foreground"
      />
    </svg>
  );
}
