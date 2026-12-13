import type { ReactNode } from 'react';

/**
 * Shared tooltip box for Recharts custom tooltips.
 * Values lead (strong), labels follow (muted); series are keyed with a short line, not a box.
 */
export function TooltipBox({
  title,
  rows,
}: {
  title: ReactNode;
  rows: { label: string; value: ReactNode; swatch?: string; dashed?: boolean }[];
}) {
  return (
    <div className="min-w-44 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm shadow-lg">
      <p className="mb-1.5 text-xs text-muted">{title}</p>
      <div className="space-y-1">
        {rows.map((r) => (
          <p key={r.label} className="flex items-center gap-2">
            <span
              className="inline-block w-3.5 shrink-0"
              style={r.swatch ? { borderTop: `2px ${r.dashed ? 'dashed' : 'solid'} ${r.swatch}` } : undefined}
              aria-hidden="true"
            />
            <span className="tabular font-semibold">{r.value}</span>
            <span className="text-muted">{r.label}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

/** Collapsible table twin of a chart – every value reachable without hovering. */
export function TableView({ children }: { children: ReactNode }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-muted hover:text-ink">Хүснэгтээр харах</summary>
      <div className="mt-2 max-h-80 overflow-auto">{children}</div>
    </details>
  );
}

export const axisTick = { fill: 'var(--muted)', fontSize: 12 };

/** Minimal subset of the props Recharts passes to a custom tooltip. */
export interface TipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
}
