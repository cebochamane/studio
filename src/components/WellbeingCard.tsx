'use client';

import { Heart } from 'lucide-react';
import { useState } from 'react';

export default function WellbeingCard() {
  const [selected, setSelected] = useState<number | null>(null);
  const moods = ['😊', '😐', '😔', '😰'];

  return (
    <div className="w-full">
      <div className="flex items-center gap-2 mb-3">
        <Heart className="w-4 h-4 text-accent" />
        <span className="text-xs text-muted-foreground">Daily Check-in</span>
      </div>

      <p className="text-sm text-foreground mb-4">How are you feeling today?</p>

      <div className="flex items-center justify-between gap-2">
        {moods.map((mood, index) => (
          <button
            key={index}
            onClick={() => setSelected(index)}
            className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg transition-all duration-300 ${
              selected === index
                ? 'bg-accent/20 scale-110 shadow-lg shadow-accent/20'
                : 'bg-secondary hover:bg-secondary/80 hover:scale-110'
            }`}
          >
            {mood}
          </button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground mt-3 text-center">
        Your wellbeing matters to us
      </p>
    </div>
  );
}
