import { fmtPct } from '../lib/format';

/**
 * Change indicator. For consumption, up = bad (red ▲), down = good (green ▼).
 * Always shows arrow + text, never color alone.
 */
export function Delta({ pct, suffix }: { pct: number | null; suffix?: string }) {
  if (pct === null || !Number.isFinite(pct)) return <span className="text-muted">—</span>;
  const up = pct > 0.05;
  const down = pct < -0.05;
  const cls = up ? 'text-bad-ink' : down ? 'text-good-ink' : 'text-muted';
  const arrow = up ? '▲' : down ? '▼' : '■';
  const word = up ? 'өссөн' : down ? 'буурсан' : 'өөрчлөлтгүй';
  return (
    <span className={`font-medium ${cls}`}>
      <span aria-hidden="true">{arrow}</span> {fmtPct(Math.abs(pct))} {word}
      {suffix && <span className="font-normal text-muted"> {suffix}</span>}
    </span>
  );
}
