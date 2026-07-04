import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { popEvents, PopNotificationData } from '@/lib/popEvents';

type Queued = PopNotificationData & { id: string };

export default function PopNotification() {
  const [queue, setQueue] = useState<Queued[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return popEvents.subscribe((data) => {
      const id = data.id ?? `${Date.now()}-${Math.random()}`;
      setQueue(prev => [...prev, { ...data, id }]);
    });
  }, []);

  const current = queue[0] ?? null;
  const duration = current?.duration ?? 3800;

  useEffect(() => {
    if (!current) return;
    timerRef.current = setTimeout(() => {
      setQueue(prev => prev.slice(1));
    }, duration);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  const dismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setQueue(prev => prev.slice(1));
  };

  return (
    <div className="fixed bottom-24 lg:bottom-8 left-0 right-0 flex justify-center z-[9999] pointer-events-none px-4">
      <AnimatePresence mode="wait">
        {current && (
          <motion.div
            key={current.id}
            initial={{ y: 72, opacity: 0, scale: 0.92 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 32, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', damping: 22, stiffness: 320 }}
            onClick={dismiss}
            className="pointer-events-auto cursor-pointer bg-card border border-border rounded-2xl shadow-2xl px-6 py-4 max-w-[320px] w-full flex flex-col items-center text-center gap-1 select-none overflow-hidden"
          >
            <span style={{ fontSize: '40px', lineHeight: 1.1 }}>{current.emoji}</span>
            <p className="font-bold text-foreground mt-1" style={{ fontSize: '18px', lineHeight: 1.2 }}>
              {current.headline}
            </p>
            <p className="text-muted-foreground" style={{ fontSize: '13px', lineHeight: 1.5 }}>
              {current.message}
            </p>

            {/* Countdown bar */}
            <div className="w-full mt-3 h-[3px] bg-border rounded-full overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: current.color ?? 'hsl(var(--primary))' }}
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: duration / 1000, ease: 'linear' }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
