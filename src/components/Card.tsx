import type { ReactNode } from 'react';
import { IconTile, type IconName, type IconTone } from './Icon';

interface Props {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Optional icon tile shown before the title. */
  icon?: IconName;
  iconTone?: IconTone;
  children: ReactNode;
  className?: string;
}

export function Card({ title, subtitle, actions, icon, iconTone = 'accent', children, className = '' }: Props) {
  return (
    <section className={`card min-w-0 p-5 sm:p-6 ${className}`}>
      {(title || actions) && (
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {icon && <IconTile name={icon} tone={iconTone} />}
            <div className="min-w-0">
              {title && <h2 className="text-[15px] leading-tight font-semibold">{title}</h2>}
              {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
            </div>
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}
