import type { ReactNode } from 'react';
import { IconTile, type IconName, type IconTone } from './Icon';

interface Props {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: IconName;
  tone?: IconTone;
  className?: string;
}

/** Compact stat tile: icon + label, big figure, optional footnote. */
export function KpiCard({ label, value, sub, icon, tone = 'accent', className = '' }: Props) {
  return (
    <div className={`card flex min-w-0 flex-col p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        {icon && <IconTile name={icon} tone={tone} size="sm" />}
      </div>
      <p className="figure mt-3 text-2xl leading-tight font-semibold break-words">{value}</p>
      {sub && <div className="mt-auto pt-2 text-sm text-muted">{sub}</div>}
    </div>
  );
}
