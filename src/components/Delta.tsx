import { fmtPct } from '../lib/format';
import { Icon } from './Icon';

/**
 * Change chip. For consumption, up = bad (red), down = good (green).
 * Always arrow + text, never color alone.
 */
export function Delta({ pct, suffix }: { pct: number | null; suffix?: string }) {
  if (pct === null || !Number.isFinite(pct)) return <span className="text-sm text-muted">—</span>;
  const up = pct > 0.05;
  const down = pct < -0.05;
  const cls = up ? 'bg-bad-soft text-bad-ink' : down ? 'bg-good-soft text-good-ink' : 'bg-surface-2 text-muted';
  const word = up ? 'өссөн' : down ? 'буурсан' : 'өөрчлөлтгүй';
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${cls}`}>
        {(up || down) && <Icon name={up ? 'up' : 'down'} size={14} />}
        <span className="tabular">{fmtPct(Math.abs(pct))}</span> {word}
      </span>
      {suffix && <span className="text-muted">{suffix}</span>}
    </span>
  );
}
