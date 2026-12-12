import type { ReactNode } from 'react';

/** Shared tooltip box for Recharts custom tooltips. */
export function TooltipBox({ title, rows }: { title: ReactNode; rows: { label: string; value: ReactNode; swatch?: string; dashed?: boolean }[] }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-md">
      <p className="mb-1 font-semibold">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2">
          {r.swatch && (
            <span
              className="inline-block h-0.5 w-4"
              style={{ borderTop: `2px ${r.dashed ? 'dashed' : 'solid'} ${r.swatch}` }}
              aria-hidden="true"
            />
          )}
          <span className="text-muted">{r.label}:</span>
          <span className="tabular font-medium">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

export const axisTick = { fill: 'var(--muted)', fontSize: 12 };

/** Minimal subset of the props Recharts passes to a custom tooltip. */
export interface TipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
}
