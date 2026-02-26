'use client';

import { Globe } from 'lucide-react';
import { useState } from 'react';

export default function LanguageCard() {
  const [selected, setSelected] = useState('English');
  const languages = ['English', 'isiZulu', 'Afrikaans'];

  return (
    <>
      <div className="flex items-center gap-2 mb-3">
        <Globe className="w-4 h-4 text-primary" />
        <span className="text-xs text-muted-foreground">Language</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {languages.map((lang) => (
          <button
            key={lang}
            onClick={() => setSelected(lang)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ${
              selected === lang
                ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                : 'bg-secondary text-secondary-foreground hover:bg-secondary/80 hover:scale-105'
            }`}
          >
            {lang}
          </button>
        ))}
      </div>
    </>
  );
}
