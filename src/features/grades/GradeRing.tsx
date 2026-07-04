export default function GradeRing({ current, projected, target, size = 220 }: {
  current: number | null;
  projected: number | null;
  target: number;
  size?: number;
}) {
  const TRACK = size < 180 ? 10 : 14;
  const R = (size - TRACK) / 2;
  const CIRC = 2 * Math.PI * R;

  const pct = Math.min(current ?? 0, 100);
  const projPct = Math.min(projected ?? pct, 100);

  const color = pct >= 75 ? '#22c55e'
    : pct >= 65           ? '#84cc16'
    : pct >= 50           ? '#f59e0b'
    :                       '#ef4444';

  const tier = current == null ? 'No marks yet'
    : pct >= 75            ? 'Distinction'
    : pct >= 65            ? 'Merit'
    : pct >= 50            ? 'Pass'
    :                        'Fail';

  const targetAngle = (target / 100) * 2 * Math.PI - Math.PI / 2;
  const tx = size / 2 + R * Math.cos(targetAngle);
  const ty = size / 2 + R * Math.sin(targetAngle);

  const numSize = size < 180 ? '32px' : '46px';
  const tierSize = size < 180 ? '10px' : '11px';

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          {/* Track */}
          <circle cx={size / 2} cy={size / 2} r={R} fill="none"
            stroke="hsl(var(--border))" strokeWidth={TRACK} />

          {/* Projected arc (faint) */}
          {projected != null && projPct > pct && (
            <circle cx={size / 2} cy={size / 2} r={R} fill="none"
              stroke={color} strokeWidth={TRACK} strokeOpacity={0.2}
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC - (projPct / 100) * CIRC}
              strokeLinecap="round"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(.4,0,.2,1)' }}
            />
          )}

          {/* Current arc */}
          <circle cx={size / 2} cy={size / 2} r={R} fill="none"
            stroke={pct > 0 ? color : 'transparent'}
            strokeWidth={TRACK}
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC - (pct / 100) * CIRC}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(.4,0,.2,1), stroke 0.4s ease' }}
          />

          {/* Target dot */}
          <circle cx={tx} cy={ty} r={size < 180 ? 4 : 5}
            fill="hsl(var(--background))" stroke="hsl(var(--foreground))" strokeWidth={2} />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span style={{ fontFamily: "'Geist', sans-serif", fontSize: numSize, fontWeight: 600, lineHeight: 1, color: current != null ? color : 'hsl(var(--muted-foreground))' }}>
            {current != null ? current.toFixed(1) : '—'}
          </span>
          {current != null && (
            <span className="text-muted-foreground" style={{ fontSize: size < 180 ? '12px' : '15px' }}>%</span>
          )}
          <span className="text-muted-foreground mt-1" style={{ fontSize: tierSize, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 500 }}>
            {tier}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="block w-3 h-[3px] rounded-full" style={{ backgroundColor: color }} />
          Current
        </span>
        {projected != null && projPct > pct && (
          <span className="flex items-center gap-1.5">
            <span className="block w-3 h-[3px] rounded-full opacity-40" style={{ backgroundColor: color }} />
            Projected
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="block w-2 h-2 rounded-full border border-foreground bg-background" />
          Target ({target}%)
        </span>
      </div>
    </div>
  );
}
