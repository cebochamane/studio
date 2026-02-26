'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Bot,
  Send,
  Sparkles,
  User,
  Lightbulb,
  BookOpen,
  Calculator,
  Globe,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

gsap.registerPlugin(ScrollTrigger);

export default function AIChatbotFeature() {
  const sectionRef = useRef<HTMLElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const messages = [
    { role: 'user', content: 'Can you explain photosynthesis?' },
    {
      role: 'ai',
      content: 'Photosynthesis is the process by which plants convert sunlight, water, and CO₂ into glucose and oxygen. It occurs in chloroplasts and has two stages: light-dependent reactions and the Calvin cycle. 🌱',
    },
    { role: 'user', content: "What's the chemical equation?" },
    {
      role: 'ai',
      content: 'The overall equation is:\n\n6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂\n\nThis shows how carbon dioxide and water are converted to glucose and oxygen using light energy! ✨',
    },
  ];

  useEffect(() => {
    const ctx = gsap.context(() => {
      const chatMessages = sectionRef.current?.querySelectorAll('.chat-message');
      if (chatMessages && chatMessages.length > 0) {
        gsap.fromTo(
          chatMessages,
          { opacity: 0, y: 30, scale: 0.95 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            stagger: 0.15,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 70%',
            },
          }
        );
      }

      const sidebarItems = sectionRef.current?.querySelectorAll('.chat-sidebar');
      if (sidebarItems && sidebarItems.length > 0) {
        gsap.fromTo(
          sidebarItems,
          { opacity: 0, x: 50 },
          {
            opacity: 1,
            x: 0,
            duration: 0.8,
            stagger: 0.1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 70%',
            },
          }
        );
      }

      const aiAvatar = sectionRef.current?.querySelector('.ai-avatar');
      if (aiAvatar) {
        gsap.to(aiAvatar, {
          y: -5,
          duration: 2,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: -1,
        });
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!isTyping) return;

    const dots = sectionRef.current?.querySelectorAll('.typing-dot');
    if (!dots || dots.length === 0) return;

    const tween = gsap.to(dots, {
      y: -5,
      duration: 0.4,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      stagger: 0.1,
    });

    return () => {
      tween.kill();
    };
  }, [isTyping]);

  const simulateTyping = () => {
    setIsTyping(true);
    setTimeout(() => setIsTyping(false), 2000);
  };

  const quickPrompts = [
    { icon: Calculator, text: 'Help with math' },
    { icon: BookOpen, text: 'Explain a concept' },
    { icon: Globe, text: 'Learn a language' },
    { icon: Lightbulb, text: 'Study tips' },
  ];

  return (
    <section
      ref={sectionRef}
      className="min-h-screen py-32 px-6 bg-gradient-to-b from-background via-primary/5 to-background relative overflow-hidden"
    >
      <div className="absolute inset-0 pointer-events-none">
        {Array.from({ length: 30 }).map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-primary/30 rounded-full"
            style={{
              left: `${(i * 23) % 100}%`,
              top: `${(i * 37) % 100}%`,
              animation: `float ${3 + (i % 4)}s ease-in-out infinite`,
              animationDelay: `${(i % 7) * 0.3}s`,
            }}
          />
        ))}
      </div>

      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
            <Bot className="w-4 h-4 text-primary" />
            <span className="text-sm text-primary font-medium">AI Tutor</span>
          </div>

          <h2 className="text-5xl md:text-7xl font-bold mb-6">
            Your Personal{' '}
            <span className="relative inline-block">
              <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent bg-[size:200%] animate-[gradient_3s_ease_infinite]">
                AI Tutor
              </span>
            </span>
          </h2>

          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Get instant answers, personalized explanations, and step-by-step
            guidance on any subject, 24/7.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div
            ref={chatRef}
            className="lg:col-span-2 rounded-3xl bg-card/80 backdrop-blur-xl border border-border/50 shadow-2xl overflow-hidden"
          >
            <div className="p-4 border-b border-border/50 flex items-center gap-3">
              <div className="ai-avatar w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-semibold">Uhambo AI</h3>
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-xs text-muted-foreground">
                    Online • Ready to help
                  </span>
                </div>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary animate-pulse" />
                <span className="text-xs text-primary font-medium">GPT-4 Powered</span>
              </div>
            </div>

            <div className="p-6 space-y-4 h-[400px] overflow-y-auto">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`chat-message flex gap-3 ${
                    msg.role === 'user' ? 'flex-row-reverse' : ''
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      msg.role === 'user'
                        ? 'bg-secondary'
                        : 'bg-gradient-to-br from-primary to-accent'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <User className="w-4 h-4" />
                    ) : (
                      <Bot className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div
                    className={`max-w-[80%] p-4 rounded-2xl ${
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-tr-none'
                        : 'bg-secondary rounded-tl-none'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-line">{msg.content}</p>
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div className="bg-secondary rounded-2xl rounded-tl-none p-4 flex items-center gap-1">
                    <span className="typing-dot w-2 h-2 bg-muted-foreground rounded-full" />
                    <span className="typing-dot w-2 h-2 bg-muted-foreground rounded-full" />
                    <span className="typing-dot w-2 h-2 bg-muted-foreground rounded-full" />
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-border/50">
              <div className="flex gap-2">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ask me anything..."
                  className="flex-1 h-12 rounded-xl bg-secondary border-0"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && inputValue) {
                      simulateTyping();
                      setInputValue('');
                    }
                  }}
                />
                <Button
                  size="icon"
                  className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary to-accent"
                  onClick={() => {
                    if (inputValue) {
                      simulateTyping();
                      setInputValue('');
                    }
                  }}
                >
                  <Send className="w-5 h-5 text-white" />
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="chat-sidebar p-6 rounded-2xl bg-card/50 backdrop-blur-sm border border-border/50">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                Quick Prompts
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {quickPrompts.map((prompt, i) => (
                  <button
                    key={i}
                    className="p-3 rounded-xl bg-secondary hover:bg-secondary/80 transition-all duration-300 text-left group"
                    onClick={() => setInputValue(prompt.text)}
                  >
                    <prompt.icon className="w-5 h-5 text-primary mb-2 group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-medium">{prompt.text}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="chat-sidebar p-6 rounded-2xl bg-card/50 backdrop-blur-sm border border-border/50">
              <h3 className="font-semibold mb-4">What I can do</h3>
              <ul className="space-y-3 text-sm text-muted-foreground">
                {[
                  'Answer questions on any subject',
                  'Explain complex concepts simply',
                  'Help with homework step-by-step',
                  'Generate practice problems',
                  'Summarize study materials',
                  'Translate between languages',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="chat-sidebar p-6 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/20">
              <div className="text-center">
                <p className="text-3xl font-bold text-primary">2.5M+</p>
                <p className="text-sm text-muted-foreground">Questions answered</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes gradient {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(180deg); }
        }
      `}</style>
    </section>
  );
}
