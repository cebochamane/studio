'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

export default function SmoothCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);
  const cursorDotRef = useRef<HTMLDivElement>(null);
  const cursorTextRef = useRef<HTMLDivElement>(null);
  const [isHovering, setIsHovering] = useState(false);
  const [isHidden, setIsHidden] = useState(true);
  const [cursorText, setCursorText] = useState('');

  useEffect(() => {
    const cursor = cursorRef.current;
    const cursorDot = cursorDotRef.current;
    const cursorTextEl = cursorTextRef.current;
    if (!cursor || !cursorDot || !cursorTextEl) return;

    let mouseX = 0;
    let mouseY = 0;
    let cursorX = 0;
    let cursorY = 0;

    const onMouseMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      setIsHidden(false);

      gsap.to(cursorDot, {
        x: e.clientX,
        y: e.clientY,
        duration: 0.1,
        ease: 'power2.out',
      });
    };

    const updateCursor = () => {
      const dx = mouseX - cursorX;
      const dy = mouseY - cursorY;

      cursorX += dx * 0.15;
      cursorY += dy * 0.15;

      gsap.set(cursor, {
        x: cursorX,
        y: cursorY,
      });

      requestAnimationFrame(updateCursor);
    };

    updateCursor();

    const onMouseEnterInteractive = (e: Event) => {
      setIsHovering(true);
      const target = e.target as HTMLElement;
      const text = target.dataset.cursorText;
      if (text) {
        setCursorText(text);
        gsap.to(cursorTextEl, {
          opacity: 1,
          scale: 1,
          duration: 0.3,
        });
      }
    };

    const onMouseLeaveInteractive = () => {
      setIsHovering(false);
      setCursorText('');
      gsap.to(cursorTextEl, {
        opacity: 0,
        scale: 0.5,
        duration: 0.3,
      });
    };

    const onMouseLeave = () => setIsHidden(true);
    const onMouseEnter = () => setIsHidden(false);

    const onMouseDown = () => {
      gsap.to(cursor, {
        scale: 0.8,
        duration: 0.1,
      });
      gsap.to(cursorDot, {
        scale: 2,
        duration: 0.1,
      });
    };

    const onMouseUp = () => {
      gsap.to(cursor, {
        scale: 1,
        duration: 0.3,
        ease: 'elastic.out(1, 0.3)',
      });
      gsap.to(cursorDot, {
        scale: 1,
        duration: 0.3,
        ease: 'elastic.out(1, 0.3)',
      });
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('mouseenter', onMouseEnter);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mouseup', onMouseUp);

    const interactiveElements = document.querySelectorAll(
      'a, button, [data-cursor-hover], [data-cursor-text]'
    );
    interactiveElements.forEach((el) => {
      el.addEventListener('mouseenter', onMouseEnterInteractive);
      el.addEventListener('mouseleave', onMouseLeaveInteractive);
    });

    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('mouseenter', onMouseEnter);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mouseup', onMouseUp);
      interactiveElements.forEach((el) => {
        el.removeEventListener('mouseenter', onMouseEnterInteractive);
        el.removeEventListener('mouseleave', onMouseLeaveInteractive);
      });
    };
  }, []);

  return (
    <>
      <div
        ref={cursorRef}
        className={`fixed top-0 left-0 pointer-events-none z-[9999] mix-blend-difference transition-opacity duration-300 hidden lg:flex items-center justify-center ${
          isHidden ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          transform: 'translate(-50%, -50%)',
        }}
      >
        <div
          className={`rounded-full border-2 transition-all duration-300 flex items-center justify-center ${
            isHovering
              ? 'w-20 h-20 bg-foreground/10 border-foreground'
              : 'w-10 h-10 border-foreground/50'
          }`}
        >
          <span
            ref={cursorTextRef}
            className="text-xs font-medium text-foreground opacity-0 scale-50"
          >
            {cursorText}
          </span>
        </div>

        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full border border-foreground/20"
            style={{
              width: `${30 + i * 15}px`,
              height: `${30 + i * 15}px`,
              opacity: 0.3 - i * 0.1,
              animation: `pulse ${1.5 + i * 0.3}s ease-out infinite`,
            }}
          />
        ))}
      </div>

      <div
        ref={cursorDotRef}
        className={`fixed top-0 left-0 pointer-events-none z-[9999] mix-blend-difference transition-opacity duration-300 hidden lg:block ${
          isHidden ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          transform: 'translate(-50%, -50%)',
        }}
      >
        <div
          className={`rounded-full bg-foreground transition-all duration-150 ${
            isHovering ? 'w-1 h-1' : 'w-2 h-2'
          }`}
        />
      </div>
    </>
  );
}
