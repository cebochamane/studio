'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Play, Pause, SkipForward, Volume2, Headphones } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

export default function AIPodcastFeature() {
  const sectionRef = useRef<HTMLElement>(null);
  const waveformRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentEpisode, setCurrentEpisode] = useState(0);
  const [progress, setProgress] = useState(0);

  const episodes = [
    {
      title: "Introduction to Machine Learning",
      duration: "12:34",
      description: "Learn the basics of ML and its applications in modern technology."
    },
    {
      title: "Advanced Study Techniques",
      duration: "8:45",
      description: "Discover proven methods to enhance your learning efficiency."
    },
    {
      title: "The Science of Memory",
      duration: "15:20",
      description: "Understanding how memory works and how to improve retention."
    }
  ];

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo('.podcast-player',
        { scale: 0.9, opacity: 0 },
        { scale: 1, opacity: 1, duration: 1, ease: 'power3.out' }
      );

      gsap.fromTo('.podcast-episode',
        { x: -30, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.6, stagger: 0.1, ease: 'power2.out' }
      );

      // Animate waveform bars
      if (waveformRef.current) {
        const bars = waveformRef.current.querySelectorAll('.waveform-bar');
        gsap.fromTo(bars,
          { scaleY: 0.3 },
          { 
            scaleY: 1, 
            duration: 0.5, 
            stagger: 0.05, 
            ease: 'power2.out',
            repeat: -1,
            yoyo: true,
            repeatDelay: 0.2
          }
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 100) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 1;
        });
      }, 100);
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  const handleNext = () => {
    setCurrentEpisode((prev) => (prev + 1) % episodes.length);
    setProgress(0);
    setIsPlaying(false);
  };

  return (
    <section ref={sectionRef} className="py-20 px-6 bg-gradient-to-br from-secondary/5 to-primary/5">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-secondary to-primary bg-clip-text text-transparent">
            AI Podcast Generator
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Transform your study notes into engaging AI-generated podcasts. Listen and learn on the go.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="podcast-player bg-card rounded-2xl p-8 border shadow-xl">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 bg-gradient-to-br from-primary to-secondary rounded-xl flex items-center justify-center">
                <Headphones className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-semibold">Now Playing</h3>
                <p className="text-sm text-muted-foreground">AI Generated Podcast</p>
              </div>
            </div>

            <div className="mb-6">
              <h4 className="text-lg font-medium mb-2">{episodes[currentEpisode].title}</h4>
              <p className="text-sm text-muted-foreground">{episodes[currentEpisode].description}</p>
            </div>

            <div className="mb-6">
              <div className="flex items-center justify-between text-sm text-muted-foreground mb-2">
                <span>{Math.floor(progress * 0.12)}:{(Math.floor(progress * 0.12 * 100) % 60).toString().padStart(2, '0')}</span>
                <span>{episodes[currentEpisode].duration}</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-primary to-secondary h-2 rounded-full transition-all duration-100"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 mb-6">
              <button
                onClick={handlePlayPause}
                className="w-14 h-14 bg-primary text-primary-foreground rounded-full flex items-center justify-center hover:bg-primary/90 transition-colors shadow-lg"
              >
                {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-1" />}
              </button>
              <button
                onClick={handleNext}
                className="w-12 h-12 bg-secondary text-secondary-foreground rounded-full flex items-center justify-center hover:bg-secondary/90 transition-colors"
              >
                <SkipForward className="w-5 h-5" />
              </button>
              <button className="w-12 h-12 bg-muted text-muted-foreground rounded-full flex items-center justify-center hover:bg-muted/90 transition-colors">
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <div ref={waveformRef} className="flex items-center justify-center gap-1 h-16">
              {[...Array(20)].map((_, i) => (
                <div
                  key={i}
                  className="waveform-bar w-1 bg-gradient-to-t from-primary to-secondary rounded-full"
                  style={{ height: `${Math.random() * 40 + 20}%` }}
                ></div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-2xl font-semibold mb-4">Recent Episodes</h3>
            {episodes.map((episode, index) => (
              <div
                key={index}
                className={`podcast-episode bg-card rounded-xl p-4 border cursor-pointer transition-all hover:shadow-md ${
                  index === currentEpisode ? 'border-primary bg-primary/5' : ''
                }`}
                onClick={() => {
                  setCurrentEpisode(index);
                  setProgress(0);
                  setIsPlaying(false);
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium mb-1">{episode.title}</h4>
                    <p className="text-sm text-muted-foreground">{episode.description}</p>
                  </div>
                  <div className="text-sm text-muted-foreground ml-4">
                    {episode.duration}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
