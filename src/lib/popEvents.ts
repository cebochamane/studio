export interface PopNotificationData {
  id?: string;
  emoji: string;
  headline: string;
  message: string;
  color?: string;
  duration?: number;
}

type Handler = (data: PopNotificationData) => void;
let _handler: Handler | null = null;

export const popEvents = {
  subscribe: (fn: Handler): (() => void) => {
    _handler = fn;
    return () => { if (_handler === fn) _handler = null; };
  },
  emit: (data: PopNotificationData) => {
    _handler?.(data);
  },
};
