import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtKwh, fmtNum, fmtPct } from '../../lib/format';
import { axisTick, TooltipBox, type TipProps } from './ChartTooltip';

export interface BarRow {
  label: string;
  kwh: number;
  /** Extra tooltip line, e.g. kWh per PC. */
  note?: string;
  highlight?: boolean;
}

/** Bar thickness cap and row pitch (dataviz spec: bars ≤ 24px, the rest of the band is air). */
const BAR = 22;
const ROW = 40;

function makeTip(total: number) {
  return function Tip({ active, payload }: TipProps) {
    const row = payload?.[0]?.payload as BarRow | undefined;
    if (!active || !row) return null;
    const rows: { label: string; value: string; swatch?: string }[] = [
      { label: 'хэрэглээ', value: fmtKwh(row.kwh), swatch: 'var(--accent)' },
    ];
    if (total > 0) rows.push({ label: 'нийтийн', value: fmtPct((row.kwh / total) * 100) });
    if (row.note) rows.push({ label: 'нэг компьютерт', value: row.note });
    return <TooltipBox title={row.label} rows={rows} />;
  };
}

/**
 * Horizontal bars, one hue (magnitude comparison between named categories).
 * Value at the bar tip; a highlighted bar keeps full color while the others recede.
 */
export function HBarChart({ data, ariaLabel, labelWidth = 110 }: { data: BarRow[]; ariaLabel: string; labelWidth?: number }) {
  const height = Math.max(100, data.length * ROW + 28);
  const total = data.reduce((s, d) => s + d.kwh, 0);
  const anyHighlight = data.some((x) => x.highlight);
  return (
    <div>
      <div style={{ height }} role="img" aria-label={`${ariaLabel} (кВт·ц)`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 64, left: 0, bottom: 0 }}>
          {/* Every bar is labelled at its tip, so the value axis is hidden */}
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            tick={{ ...axisTick, fill: 'var(--ink)' }}
            stroke="var(--axis)"
            tickLine={false}
            width={labelWidth}
          />
          <Tooltip content={makeTip(total)} cursor={{ fill: 'var(--surface-2)' }} isAnimationActive={false} />
          <Bar
            dataKey="kwh"
            barSize={BAR}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
            label={{
              position: 'right',
              fill: 'var(--ink)',
              fontSize: 12,
              fontWeight: 600,
              // Full number at the bar tip; the unit is in the axis title below
              formatter: (v: unknown) => fmtNum(Number(v)),
            }}
          >
            {data.map((d) => (
              <Cell key={d.label} fill="var(--accent)" fillOpacity={anyHighlight && !d.highlight ? 0.35 : 1} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      </div>
      <p className="mt-1 text-right text-xs text-muted">кВт·ц</p>
    </div>
  );
}
