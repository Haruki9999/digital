import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtCompact, fmtKwh, monthLabel, monthShort } from '../../lib/format';
import { axisTick, TooltipBox, type TipProps } from './ChartTooltip';

export interface ForecastRow {
  key: string; // YYYY-MM
  actual?: number;
  forecast?: number;
  band?: [number, number];
  /** Current month, actual to date (partial). */
  mtd?: number;
}

function Tip({ active, payload }: TipProps) {
  const row = payload?.[0]?.payload as ForecastRow | undefined;
  if (!active || !row) return null;
  const rows = [];
  if (row.actual !== undefined) rows.push({ label: 'Бодит', value: fmtKwh(row.actual), swatch: 'var(--accent)' });
  if (row.mtd !== undefined) rows.push({ label: 'Өнөөдрийг хүртэл', value: fmtKwh(row.mtd) });
  if (row.forecast !== undefined && row.actual === undefined) {
    rows.push({ label: 'Таамаг', value: fmtKwh(row.forecast), swatch: 'var(--accent)', dashed: true });
    if (row.band) rows.push({ label: 'Итгэлийн муж', value: `${fmtCompact(row.band[0])} – ${fmtCompact(row.band[1])}` });
  }
  return <TooltipBox title={monthLabel(row.key)} rows={rows} />;
}

/** Hollow marker on forecast months only (not on the last actual month the dashed line starts from). */
function ForecastDot(props: { cx?: number; cy?: number; index?: number; payload?: ForecastRow }) {
  const { cx, cy, payload, index } = props;
  if (cx === undefined || cy === undefined || !payload || payload.actual !== undefined) return <g key={index} />;
  return <circle key={index} cx={cx} cy={cy} r={4} fill="var(--surface)" stroke="var(--accent)" strokeWidth={2} />;
}

export function MonthlyForecastChart({ data }: { data: ForecastRow[] }) {
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted" aria-label="Тайлбар">
        <li className="flex items-center gap-1.5">
          <span className="inline-block w-5 border-t-2 border-accent" aria-hidden="true" /> Бодит хэрэглээ
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block w-5 border-t-2 border-dashed border-accent" aria-hidden="true" /> Таамаг
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-5 rounded-sm bg-accent opacity-20" aria-hidden="true" /> Итгэлийн муж (±MAPE)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-accent" aria-hidden="true" /> Энэ сар (өнөөдрийг хүртэл)
        </li>
      </ul>
      <div className="h-72 sm:h-80" role="img" aria-label="Сарын цахилгааны хэрэглээ ба дараагийн сарын таамаг">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis dataKey="key" tickFormatter={monthShort} tick={axisTick} stroke="var(--axis)" minTickGap={16} />
            <YAxis tickFormatter={fmtCompact} tick={axisTick} stroke="var(--axis)" width={56} />
            <Tooltip content={Tip} cursor={{ stroke: 'var(--axis)' }} isAnimationActive={false} />
            <Area dataKey="band" stroke="none" fill="var(--accent)" fillOpacity={0.15} isAnimationActive={false} connectNulls />
            <Line
              dataKey="actual"
              stroke="var(--accent)"
              strokeWidth={2}
              dot={{ r: 3, fill: 'var(--accent)', strokeWidth: 0 }}
              activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <Line
              dataKey="forecast"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={ForecastDot}
              isAnimationActive={false}
              connectNulls
            />
            <Line
              dataKey="mtd"
              stroke="none"
              dot={{ r: 5, fill: 'var(--surface)', stroke: 'var(--accent)', strokeWidth: 2 }}
              activeDot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
