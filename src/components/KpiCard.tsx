import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  className?: string;
}

/** Compact stat tile: label, big figure, optional footnote. */
export function KpiCard({ label, value, sub, className = '' }: Props) {
  return (
    <div className={`flex min-w-0 flex-col rounded-xl border border-line bg-surface p-5 ${className}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="figure mt-2 text-2xl leading-tight font-semibold break-words">{value}</p>
      {sub && <div className="mt-auto pt-2 text-sm text-muted">{sub}</div>}
    </div>
  );
}
