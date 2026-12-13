import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtKwh, fmtNum, monthLabel, monthShort } from '../../lib/format';
import { axisTick, TableView, TooltipBox, type TipProps } from './ChartTooltip';

export interface ForecastRow {
  key: string; // YYYY-MM
  actual?: number;
  forecast?: number;
  band?: [number, number];
  /** Current month, actual to date (partial) – tooltip/table only, not plotted. */
  mtd?: number;
}

function Tip({ active, payload }: TipProps) {
  const row = payload?.[0]?.payload as ForecastRow | undefined;
  if (!active || !row) return null;
  const rows = [];
  if (row.actual !== undefined) rows.push({ label: 'Бодит хэрэглээ', value: fmtKwh(row.actual), swatch: 'var(--accent)' });
  if (row.forecast !== undefined && row.actual === undefined) {
    rows.push({ label: 'Таамаг', value: fmtKwh(row.forecast), swatch: 'var(--accent)', dashed: true });
    if (row.band) rows.push({ label: 'итгэлийн муж', value: `${fmtNum(row.band[0])} – ${fmtNum(row.band[1])} кВт·ц` });
  }
  if (row.mtd !== undefined) rows.push({ label: 'Өнөөдрийг хүртэл (бүтэн биш)', value: fmtKwh(row.mtd) });
  return <TooltipBox title={monthLabel(row.key)} rows={rows} />;
}

/** Hollow marker on forecast months only (not on the last actual month the dashed line starts from). */
function ForecastDot(props: { cx?: number; cy?: number; index?: number; payload?: ForecastRow }) {
  const { cx, cy, payload, index } = props;
  if (cx === undefined || cy === undefined || !payload || payload.actual !== undefined) return <g key={index} />;
  return <circle key={index} cx={cx} cy={cy} r={4} fill="var(--surface)" stroke="var(--accent)" strokeWidth={2} />;
}

/** Selective direct label: only at one index (the line's end), in a text color – never the series color. */
function endLabel(atIndex: number, prefix = '', anchor: 'middle' | 'end' = 'middle', below = false) {
  return function EndLabel(props: { x?: number | string; y?: number | string; index?: number; value?: unknown }) {
    if (props.index !== atIndex || props.value == null) return <g />;
    return (
      <text
        x={Number(props.x) + (anchor === 'end' ? 6 : 0)}
        y={Number(props.y) + (below ? 22 : -12)}
        textAnchor={anchor}
        fontSize={12}
        fontWeight={600}
        fill="var(--ink)"
        stroke="var(--surface)"
        strokeWidth={4}
        paintOrder="stroke"
      >
        {prefix}
        {fmtKwh(Number(props.value))}
      </text>
    );
  };
}

export function MonthlyForecastChart({ data }: { data: ForecastRow[] }) {
  const lastActual = data.reduce((i, r, idx) => (r.actual !== undefined ? idx : i), -1);
  const lastForecast = data.length - 1;

  return (
    <div>
      {/* Legend: line keys mirror the marks */}
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted" aria-label="Тайлбар">
        <li className="flex items-center gap-2">
          <span className="inline-block w-5 border-t-2 border-accent" aria-hidden="true" /> Бодит хэрэглээ
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block w-5 border-t-2 border-dashed border-accent" aria-hidden="true" /> Таамаг
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block h-3 w-5 rounded-sm bg-accent/15" aria-hidden="true" /> Итгэлийн муж (±MAPE)
        </li>
      </ul>

      <p className="mb-1 text-xs text-muted">кВт·ц</p>
      <div className="h-72 sm:h-80" role="img" aria-label="Сарын цахилгааны хэрэглээ (кВт·ц) ба дараагийн сарын таамаг">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 24, right: 24, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis
              dataKey="key"
              tickFormatter={monthShort}
              tick={axisTick}
              stroke="var(--axis)"
              tickLine={false}
              minTickGap={16}
            />
            <YAxis
              tickFormatter={(v: number) => fmtNum(v)}
              tick={axisTick}
              stroke="var(--axis)"
              axisLine={false}
              tickLine={false}
              width={56}
            />
            {/* Crosshair: hairline that snaps to the nearest month */}
            <Tooltip content={Tip} cursor={{ stroke: 'var(--axis)', strokeWidth: 1 }} isAnimationActive={false} />
            <Area dataKey="band" stroke="none" fill="var(--accent)" fillOpacity={0.1} isAnimationActive={false} connectNulls />
            <Line
              dataKey="actual"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              dot={false}
              activeDot={{ r: 5, fill: 'var(--accent)', stroke: 'var(--surface)', strokeWidth: 2 }}
              label={endLabel(lastActual)}
              isAnimationActive={false}
            />
            <Line
              dataKey="forecast"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={ForecastDot}
              activeDot={{ r: 5, fill: 'var(--surface)', stroke: 'var(--accent)', strokeWidth: 2 }}
              label={endLabel(lastForecast, '≈ ', 'end', true)}
              isAnimationActive={false}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <TableView>
        <table className="tabular w-full text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="py-1.5 pr-3 font-medium">Сар</th>
              <th className="py-1.5 pr-3 text-right font-medium">Бодит, кВт·ц</th>
              <th className="py-1.5 pr-3 text-right font-medium">Таамаг, кВт·ц</th>
              <th className="py-1.5 text-right font-medium">Итгэлийн муж</th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.key} className="border-t border-line">
                <td className="py-1.5 pr-3">{monthLabel(r.key)}</td>
                <td className="py-1.5 pr-3 text-right">
                  {r.actual !== undefined ? fmtNum(r.actual) : r.mtd !== undefined ? `${fmtNum(r.mtd)} (одоогоор)` : '—'}
                </td>
                <td className="py-1.5 pr-3 text-right">{r.actual === undefined && r.forecast !== undefined ? fmtNum(r.forecast) : '—'}</td>
                <td className="py-1.5 text-right">
                  {r.actual === undefined && r.band ? `${fmtNum(r.band[0])} – ${fmtNum(r.band[1])}` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableView>
    </div>
  );
}
