import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'neutral' | 'good' | 'bad';
}

export function KpiCard({ label, value, sub, tone = 'neutral' }: Props) {
  const bar = tone === 'good' ? 'bg-good' : tone === 'bad' ? 'bg-bad' : 'bg-accent';
  return (
    <div className="relative min-w-0 overflow-hidden rounded-xl border border-line bg-surface p-3 sm:p-4">
      <span className={`absolute inset-y-0 left-0 w-1 ${bar}`} aria-hidden="true" />
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-xl leading-tight font-semibold break-words sm:text-2xl">{value}</p>
      {sub && <p className="mt-1 text-sm">{sub}</p>}
    </div>
  );
}
