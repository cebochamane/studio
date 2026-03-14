'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import MagneticButton from './MagneticButton';
import GlitchText from './GlitchText';
import LanguageSelector from './LanguageSelector';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';

gsap.registerPlugin(ScrollTrigger);

export default function Navigation() {
  const t = useTranslations('navigation');
  const router = useRouter();
  const navRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [activeLink, setActiveLink] = useState<number | null>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set(logoRef.current, {
        opacity: 0,
        x: -30,
        rotateY: -45,
      });
      gsap.set([...(linksRef.current?.children || [])], {
        opacity: 0,
        y: -30,
        rotateX: 45,
      });
      gsap.set(ctaRef.current, {
        opacity: 0,
        x: 30,
        rotateY: 45,
      });

      const tl = gsap.timeline({ delay: 0.2 });

      tl.to(logoRef.current, {
        opacity: 1,
        x: 0,
        rotateY: 0,
        duration: 0.8,
        ease: 'power3.out',
      })
        .to(
          linksRef.current?.children || [],
          {
            opacity: 1,
            y: 0,
            rotateX: 0,
            duration: 0.6,
            stagger: 0.08,
            ease: 'power3.out',
          },
          '-=0.5'
        )
        .to(
          ctaRef.current,
          {
            opacity: 1,
            x: 0,
            rotateY: 0,
            duration: 0.8,
            ease: 'power3.out',
          },
          '-=0.4'
        );

      ScrollTrigger.create({
        trigger: document.body,
        start: '100px top',
        onEnter: () => {
          setScrolled(true);
          gsap.to(navRef.current, {
            backdropFilter: 'blur(20px)',
            duration: 0.4,
          });
        },
        onLeaveBack: () => {
          setScrolled(false);
          gsap.to(navRef.current, {
            backdropFilter: 'blur(0px)',
            duration: 0.4,
          });
        },
      });

      let lastScrollY = 0;
      ScrollTrigger.create({
        trigger: document.body,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          const currentScrollY = self.scroll();
          if (currentScrollY > lastScrollY && currentScrollY > 200) {
            gsap.to(navRef.current, {
              y: -100,
              duration: 0.4,
              ease: 'power3.out',
            });
          } else {
            gsap.to(navRef.current, {
              y: 0,
              duration: 0.4,
              ease: 'power3.out',
            });
          }
          lastScrollY = currentScrollY;
        },
      });
    }, navRef);

    return () => ctx.revert();
  }, []);

  const handleLinkHover = (index: number, event: MouseEvent<HTMLAnchorElement>) => {
    setActiveLink(index);
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const navRect = navRef.current?.getBoundingClientRect();

    if (indicatorRef.current && navRect) {
      gsap.to(indicatorRef.current, {
        x: rect.left - navRect.left + rect.width / 2,
        width: rect.width,
        opacity: 1,
        duration: 0.3,
        ease: 'power3.out',
      });
    }
  };

  const handleLinksLeave = () => {
    setActiveLink(null);
    gsap.to(indicatorRef.current, {
      opacity: 0,
      duration: 0.3,
    });
  };

  const navLinks = ['Product', 'Pricing', 'Blog'];

  return (
    <nav
      ref={navRef}
      className={`fixed top-0 left-0 right-0 z-50 px-6 py-4 transition-all duration-500 ${
        scrolled ? 'bg-background/60 border-b border-border/50' : 'bg-transparent'
      }`}
      style={{ perspective: '1000px' }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div
          ref={logoRef}
          className="flex items-center gap-3 group cursor-pointer"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div className="relative w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center transition-all duration-300 group-hover:bg-primary/30 group-hover:scale-110 overflow-hidden">
            <span className="text-primary font-semibold text-lg relative z-10">U</span>
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
          </div>
          <GlitchText
            text="Uhambo"
            className="text-foreground font-semibold text-xl tracking-tight"
          />
        </div>

        <div
          ref={linksRef}
          className="hidden md:flex items-center gap-10 relative"
          onMouseLeave={handleLinksLeave}
          style={{ perspective: '500px' }}
        >
          <div
            ref={indicatorRef}
            className="absolute -bottom-2 h-0.5 bg-primary rounded-full opacity-0"
            style={{ transform: 'translateX(-50%)' }}
          />

          {navLinks.map((link, index) => (
            <a
              key={link}
              href={`#${link.toLowerCase()}`}
              className={`relative text-muted-foreground hover:text-foreground transition-colors text-sm font-medium py-2 ${
                activeLink === index ? 'text-foreground' : ''
              }`}
              onMouseEnter={(e) => handleLinkHover(index, e)}
              style={{ transformStyle: 'preserve-3d' }}
              data-cursor-text="Click"
            >
              <span className="relative z-10">{link}</span>
            </a>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <LanguageSelector />
          <div ref={ctaRef} style={{ transformStyle: 'preserve-3d' }}>
            <MagneticButton
              className="px-6 py-2.5 text-sm"
              strength={0.3}
              onClick={() => router.push('/dashboard')}
            >
              {t('dashboard')}
            </MagneticButton>
          </div>
        </div>
      </div>
    </nav>
  );
}
