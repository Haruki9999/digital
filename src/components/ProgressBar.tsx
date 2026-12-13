import { fmtPct } from '../lib/format';

/**
 * Progress of an actual reduction toward a target reduction.
 * Green when moving the right way, red when consumption increased. Text label always present.
 */
export function ReductionProgress({ actualPct, targetPct }: { actualPct: number; targetPct: number }) {
  const scaleMax = Math.max(targetPct * 1.25, actualPct, 1);
  const width = Math.max(0, Math.min(100, (actualPct / scaleMax) * 100));
  const targetPos = (targetPct / scaleMax) * 100;
  const reached = actualPct >= targetPct;
  const increased = actualPct < 0;
  return (
    <div>
      <div className={`relative h-3 rounded-full ${increased ? 'bg-bad-soft' : 'bg-good-soft'}`} role="progressbar" aria-valuemin={0} aria-valuemax={targetPct} aria-valuenow={Math.max(0, actualPct)} aria-valuetext={`${fmtPct(actualPct)} / ${fmtPct(targetPct)}`}>
        <div className={`h-full rounded-full ${increased ? '' : 'bg-good'}`} style={{ width: `${width}%` }} />
        <div className="absolute -inset-y-1.5 w-0.5 rounded bg-ink" style={{ left: `${targetPos}%` }} aria-hidden="true" />
        <span
          className="absolute -top-6 -translate-x-1/2 text-xs whitespace-nowrap text-muted"
          style={{ left: `${targetPos}%` }}
        >
          зорилт {fmtPct(targetPct, 0)}
        </span>
      </div>
      <p className="mt-4 text-sm">
        {increased ? (
          <span className="text-bad-ink">Хэрэглээ {fmtPct(-actualPct)} өссөн байна. Зорилтоос хол байна.</span>
        ) : reached ? (
          <span className="text-good-ink">Зорилт биелсэн: {fmtPct(actualPct)} бууруулсан.</span>
        ) : (
          <span className="text-muted">Зорилтод хүрэхэд {fmtPct(targetPct - actualPct)} дутуу байна.</span>
        )}
      </p>
    </div>
  );
}
