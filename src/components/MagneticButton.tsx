'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { cn } from '@/lib/utils';

interface MagneticButtonProps {
  children: ReactNode;
  className?: string;
  strength?: number;
  onClick?: () => void;
}

export default function MagneticButton({
  children,
  className,
  strength = 0.4,
  onClick,
}: MagneticButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const rippleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const button = buttonRef.current;
    const text = textRef.current;
    const glow = glowRef.current;
    if (!button || !text || !glow) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = button.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const distanceX = e.clientX - centerX;
      const distanceY = e.clientY - centerY;

      gsap.to(button, {
        x: distanceX * strength,
        y: distanceY * strength,
        rotateX: -distanceY * 0.1,
        rotateY: distanceX * 0.1,
        duration: 0.4,
        ease: 'power2.out',
      });

      gsap.to(text, {
        x: distanceX * (strength * 0.5),
        y: distanceY * (strength * 0.5),
        duration: 0.4,
        ease: 'power2.out',
      });

      gsap.to(glow, {
        x: distanceX * 0.5,
        y: distanceY * 0.5,
        duration: 0.4,
        ease: 'power2.out',
      });
    };

    const handleMouseLeave = () => {
      gsap.to(button, {
        x: 0,
        y: 0,
        rotateX: 0,
        rotateY: 0,
        duration: 0.7,
        ease: 'elastic.out(1, 0.3)',
      });

      gsap.to(text, {
        x: 0,
        y: 0,
        duration: 0.7,
        ease: 'elastic.out(1, 0.3)',
      });

      gsap.to(glow, {
        x: 0,
        y: 0,
        opacity: 0,
        duration: 0.4,
      });
    };

    const handleMouseEnter = () => {
      gsap.to(button, {
        scale: 1.05,
        duration: 0.3,
        ease: 'power2.out',
      });

      gsap.to(glow, {
        opacity: 1,
        duration: 0.3,
      });
    };

    const handleMouseLeaveScale = () => {
      gsap.to(button, {
        scale: 1,
        duration: 0.3,
        ease: 'power2.out',
      });
    };

    button.addEventListener('mousemove', handleMouseMove);
    button.addEventListener('mouseleave', handleMouseLeave);
    button.addEventListener('mouseenter', handleMouseEnter);
    button.addEventListener('mouseleave', handleMouseLeaveScale);

    return () => {
      button.removeEventListener('mousemove', handleMouseMove);
      button.removeEventListener('mouseleave', handleMouseLeave);
      button.removeEventListener('mouseenter', handleMouseEnter);
      button.removeEventListener('mouseleave', handleMouseLeaveScale);
    };
  }, [strength]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const ripple = rippleRef.current;
    const button = buttonRef.current;
    if (!ripple || !button) return;

    const rect = button.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    gsap.set(ripple, {
      x: x,
      y: y,
      scale: 0,
      opacity: 1,
    });

    gsap.to(ripple, {
      scale: 4,
      opacity: 0,
      duration: 0.6,
      ease: 'power2.out',
    });

    onClick?.();
  };

  return (
    <button
      ref={buttonRef}
      onClick={handleClick}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-primary text-primary-foreground font-medium transition-colors overflow-hidden',
        className
      )}
      style={{ transformStyle: 'preserve-3d', perspective: '500px' }}
    >
      <div
        ref={glowRef}
        className="absolute inset-0 rounded-full opacity-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, hsl(var(--primary-glow) / 0.6) 0%, transparent 70%)',
          filter: 'blur(20px)',
        }}
      />

      <div
        ref={rippleRef}
        className="absolute w-8 h-8 rounded-full bg-white/30 pointer-events-none"
        style={{ transform: 'translate(-50%, -50%)' }}
      />

      <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
        <div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full hover:translate-x-full transition-transform duration-700"
          style={{ transform: 'skewX(-20deg)' }}
        />
      </div>

      <span ref={textRef} className="relative z-10 flex items-center gap-2">
        {children}
      </span>

      <div className="absolute inset-0 rounded-full glow-primary pointer-events-none" />
    </button>
  );
}
