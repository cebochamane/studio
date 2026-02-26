'use client';

import { Bot, Sparkles } from 'lucide-react';

export default function AITutorCard() {
  return (
    <>
      <div className="flex items-center gap-2 mb-3">
        <Bot className="w-4 h-4 text-primary" />
        <span className="text-xs text-muted-foreground">AI Tutor</span>
        <Sparkles className="w-3 h-3 text-accent ml-auto" />
      </div>

      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
            <span className="text-xs">🧑‍🎓</span>
          </div>
          <div className="bg-secondary rounded-lg rounded-tl-none px-3 py-2">
            <p className="text-xs text-foreground">
              How do I solve x² - 5x + 6 = 0?
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
            <Bot className="w-3.5 h-3.5 text-primary" />
          </div>
          <div className="bg-primary/10 border border-primary/20 rounded-lg rounded-tl-none px-3 py-2">
            <p className="text-xs text-foreground">
              Factor as (x-2)(x-3) = 0, so x = 2 or x = 3 ✓
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
