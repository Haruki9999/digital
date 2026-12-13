import { useState } from 'react';
import { WEEKDAYS_MN, WEEKDAYS_MN_SHORT, fmtHour, fmtKwh, fmtNum } from '../../lib/format';

/**
 * Single-hue orange ramp (--heat-1 … --heat-8 in index.css): light → dark = low → high
 * consumption. Orange is this dashboard's "consumption / waste" color, so night-time
 * base load reads as energy still being used. Dark mode has its own steps.
 */
const STEPS = 8;
const stepColor = (i: number) => `var(--heat-${i + 1})`;

/**
 * Hour-of-day × weekday heatmap (CSS grid – no extra chart library).
 * Sequential single-hue ramp; exact values in the hover line and in the table view.
 */
export function Heatmap({ matrix }: { matrix: number[][] }) {
  const [hover, setHover] = useState<{ w: number; h: number } | null>(null);
  const flat = matrix.flat();
  const max = Math.max(...flat, 0);
  // Scale starts at 0 (not at the minimum) so night-time base load is clearly
  // coloured – it is not zero. Only a true 0 gets the lightest step.
  const step = (v: number) =>
    v <= 0 || max === 0 ? 0 : Math.max(1, Math.min(STEPS - 1, Math.ceil((v / max) * (STEPS - 1))));

  return (
    <div>
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[560px] gap-[2px] text-xs"
          style={{ gridTemplateColumns: '3rem repeat(24, minmax(0, 1fr))' }}
          role="img"
          aria-label="Долоо хоногийн өдөр ба цагаар дундаж хэрэглээ"
          onMouseLeave={() => setHover(null)}
        >
          {/* Night/day band above the hours */}
          <div />
          {Array.from({ length: 24 }, (_, h) => {
            const night = h < 7 || h >= 21;
            return (
              <div
                key={`band${h}`}
                className={`h-1.5 rounded-sm ${night ? 'bg-muted/50' : 'bg-transparent'}`}
                aria-hidden="true"
              />
            );
          })}
          <div className="text-muted">цаг →</div>
          {Array.from({ length: 24 }, (_, h) => (
            <div key={`h${h}`} className="tabular text-center text-muted">
              {h % 3 === 0 ? h : ''}
            </div>
          ))}
          {matrix.map((row, w) => (
            <Row key={w} w={w} row={row} step={step} onHover={setHover} hover={hover} />
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="min-h-5 tabular" aria-live="polite">
          {hover ? (
            <>
              <strong>{WEEKDAYS_MN[hover.w]}</strong> {fmtHour(hover.h)}–{fmtHour(hover.h + 1)}: дундаж{' '}
              <strong>{fmtKwh(matrix[hover.w][hover.h], 1)}</strong> / цаг
            </>
          ) : (
            <span className="text-muted">Нүдэн дээр хулганаа аваачиж утгыг харна уу.</span>
          )}
        </p>
        <div className="flex items-center gap-2 text-muted">
          <span className="flex items-center gap-1">
            <span className="inline-block h-1.5 w-4 rounded-sm bg-muted/50" aria-hidden="true" /> шөнө
          </span>
          <span className="tabular">0</span>
          <span className="flex overflow-hidden rounded-sm ring-1 ring-line" aria-hidden="true">
            {Array.from({ length: STEPS }, (_, i) => (
              <span key={i} className="h-3 w-4" style={{ background: stepColor(i) }} />
            ))}
          </span>
          <span className="tabular">{fmtNum(max, 1)} кВт·ц/цаг</span>
        </div>
      </div>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">Хүснэгтээр харах</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="tabular w-full text-right text-xs">
            <thead>
              <tr>
                <th className="text-left">Цаг</th>
                {WEEKDAYS_MN_SHORT.map((d) => (
                  <th key={d} className="px-1">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 24 }, (_, h) => (
                <tr key={h} className="border-t border-line">
                  <td className="text-left">{fmtHour(h)}</td>
                  {matrix.map((row, w) => (
                    <td key={w} className="px-1">
                      {fmtNum(row[h], 1)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function Row({
  w,
  row,
  step,
  onHover,
  hover,
}: {
  w: number;
  row: number[];
  step: (v: number) => number;
  onHover: (x: { w: number; h: number }) => void;
  hover: { w: number; h: number } | null;
}) {
  return (
    <>
      <div className={`flex items-center pr-1 ${w >= 5 ? 'font-semibold' : 'text-muted'}`}>{WEEKDAYS_MN_SHORT[w]}</div>
      {row.map((v, h) => {
        const active = hover?.w === w && hover?.h === h;
        return (
          <div
            key={h}
            onMouseEnter={() => onHover({ w, h })}
            className={`h-7 rounded-[3px] ${active ? 'ring-2 ring-ink' : 'ring-1 ring-line ring-inset'}`}
            style={{ background: stepColor(step(v)) }}
            title={`${WEEKDAYS_MN[w]} ${fmtHour(h)}: ${fmtNum(v, 1)} кВт·ц`}
          />
        );
      })}
    </>
  );
}
