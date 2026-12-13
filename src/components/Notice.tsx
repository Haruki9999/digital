import type { ReactNode } from 'react';
import { Icon } from './Icon';

/** Quiet inline notice (e.g. placeholder settings). */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-sm text-muted">
      <span className="mt-0.5 text-warn-ink">
        <Icon name="alert" size={16} />
      </span>
      <span>{children}</span>
    </p>
  );
}
