import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export interface TabDef<T extends string> {
  id: T;
  label: string;
  icon: IconName;
  /** Small status shown next to the label (e.g. a count or "Удахгүй"). */
  badge?: ReactNode;
}

/** Underlined tab bar (WAI-ARIA tablist). Panels use id `panel-<tab id>`. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: TabDef<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={active}
            aria-controls={`panel-${t.id}`}
            onClick={() => onChange(t.id)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm whitespace-nowrap transition-colors ${
              active ? 'border-accent font-medium text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <Icon name={t.icon} size={16} />
            {t.label}
            {t.badge}
          </button>
        );
      })}
    </div>
  );
}
