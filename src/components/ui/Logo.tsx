import { useMemo, useState } from 'react';

import logoPngUrl from '@/assets/uhambo-logo.png';
import logoSvgUrl from '@/assets/uhambo-logo.svg';

type LogoSize = 'sm' | 'md' | 'lg';

const sizeClasses: Record<LogoSize, string> = {
  sm: 'h-7',
  md: 'h-10',
  lg: 'h-16',
};

export function Logo(props: {
  size?: LogoSize;
  alt?: string;
  className?: string;
  /** If false, always use raster fallback. */
  preferSvg?: boolean;
}) {
  const { size = 'md', alt = 'Uhambo', className = '', preferSvg = true } = props;
  const [svgFailed, setSvgFailed] = useState(false);

  const classes = useMemo(() => `${sizeClasses[size]} w-auto object-contain ${className}`.trim(), [size, className]);

  const src = useMemo(() => {
    if (!preferSvg) return logoPngUrl;
    return svgFailed ? logoPngUrl : logoSvgUrl;
  }, [preferSvg, svgFailed]);

  return (
    <img
      src={src}
      alt={alt}
      className={classes}
      draggable={false}
      loading="eager"
      decoding="async"
      onError={() => {
        if (preferSvg) setSvgFailed(true);
      }}
    />
  );
}
