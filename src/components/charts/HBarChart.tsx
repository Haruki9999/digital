import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtCompact, fmtKwh } from '../../lib/format';
import { axisTick, TooltipBox, type TipProps } from './ChartTooltip';

export interface BarRow {
  label: string;
  kwh: number;
  /** Extra tooltip line, e.g. kWh per PC. */
  note?: string;
  highlight?: boolean;
}

function Tip({ active, payload }: TipProps) {
  const row = payload?.[0]?.payload as BarRow | undefined;
  if (!active || !row) return null;
  const rows = [{ label: 'Хэрэглээ', value: fmtKwh(row.kwh) }];
  if (row.note) rows.push({ label: 'Нэг компьютерт', value: row.note });
  return <TooltipBox title={row.label} rows={rows} />;
}

/** Horizontal bars, single hue (magnitude comparison). Value labels at bar end. */
export function HBarChart({ data, ariaLabel, labelWidth = 130 }: { data: BarRow[]; ariaLabel: string; labelWidth?: number }) {
  const height = Math.max(120, data.length * 40 + 30);
  return (
    <div style={{ height }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 72, left: 0, bottom: 0 }} barCategoryGap={8}>
          <CartesianGrid stroke="var(--grid)" horizontal={false} />
          <XAxis type="number" tickFormatter={fmtCompact} tick={axisTick} stroke="var(--axis)" />
          <YAxis type="category" dataKey="label" tick={axisTick} stroke="var(--axis)" width={labelWidth} />
          <Tooltip content={Tip} cursor={{ fill: 'var(--surface-2)' }} isAnimationActive={false} />
          <Bar
            dataKey="kwh"
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
            label={{ position: 'right', fill: 'var(--ink)', fontSize: 12, formatter: (v: unknown) => fmtCompact(Number(v)) }}
          >
            {data.map((d) => (
              <Cell key={d.label} fill="var(--accent)" fillOpacity={data.some((x) => x.highlight) && !d.highlight ? 0.45 : 1} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
