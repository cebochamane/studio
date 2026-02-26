'use client';

import { BookOpen, CheckCircle } from 'lucide-react';

export default function CurriculumCard() {
  const items = [
    { label: 'Grade 12', active: true },
    { label: 'Mathematics', active: true },
    { label: 'Past Papers', active: false },
  ];

  return (
    <>
      <div className="flex items-center gap-2 mb-3">
        <BookOpen className="w-4 h-4 text-primary" />
        <span className="text-xs text-muted-foreground">Curriculum</span>
      </div>

      <div className="space-y-2">
        {items.map((item, index) => (
          <div
            key={index}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-300 ${
              item.active
                ? 'bg-primary/10 border border-primary/20'
                : 'bg-secondary hover:bg-secondary/80'
            }`}
          >
            <CheckCircle
              className={`w-3.5 h-3.5 transition-colors ${
                item.active ? 'text-primary' : 'text-muted-foreground'
              }`}
            />
            <span
              className={`text-xs font-medium ${
                item.active ? 'text-foreground' : 'text-muted-foreground'
              }`}
            >
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
